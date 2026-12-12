import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Eye, FlaskConical, Plus, Send, TestTube, Trash2 } from 'lucide-react'
import { labReportsApi } from '../../api'
import { useApi } from '../../hooks/useApi'
import { Button, DataView, EmptyState, Field, Modal, PageHeader, StatusBadge, Tabs, Badge } from '../../components/ui'
import { LabReportView } from '../../components/clinical'
import type { LabReport, LabResult, ResultFlag } from '../../types'
import { formatDate, patientName } from '../../utils/format'
import { toast } from '../../utils/toast'

type TabKey = 'ordered' | 'sample-collected' | 'completed'

export default function LabQueue() {
  const [tab, setTab] = useState<TabKey>('ordered')
  const [entering, setEntering] = useState<LabReport | null>(null)
  const [viewing, setViewing] = useState<LabReport | null>(null)
  const state = useApi(() => labReportsApi.list({ _expand: ['patient', 'doctor'], _sort: 'orderedDate', _order: 'desc' }))
  const count = (s: TabKey) => state.data?.filter((r) => r.status === s).length
  const list = (state.data ?? []).filter((r) => r.status === tab)

  const collect = async (r: LabReport) => {
    try {
      await labReportsApi.collect(r.id)
      toast.success('Sample marked as collected')
      state.reload()
    } catch (e) {
      toast.error(e)
    }
  }

  return (
    <div className="stack">
      <PageHeader title="Laboratory" subtitle="Collect samples and publish results to patients." />
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'ordered', label: 'Awaiting sample', count: count('ordered') },
          { value: 'sample-collected', label: 'Processing', count: count('sample-collected') },
          { value: 'completed', label: 'Completed', count: count('completed') },
        ]}
      />
      <DataView {...state}>
        {() =>
          list.length ? (
            <div className="table-wrap card">
              <table className="table">
                <thead>
                  <tr>
                    <th>Test</th>
                    <th>Patient</th>
                    <th>Ordered</th>
                    <th>Referred by</th>
                    <th>Status</th>
                    <th className="text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <strong>{r.testName}</strong>
                        <div className="muted small">
                          {r.testCode} {r.homeCollection && <Badge tone="violet">Home collection</Badge>}
                        </div>
                      </td>
                      <td>
                        <Link to={`/staff/patients/${r.patientId}`}>{patientName(r.patient)}</Link>
                      </td>
                      <td>{formatDate(r.orderedDate)}</td>
                      <td>{r.doctor?.name ?? <span className="muted">Self</span>}</td>
                      <td>
                        <StatusBadge status={r.status} />
                      </td>
                      <td className="text-right">
                        {r.status === 'ordered' && (
                          <Button size="sm" variant="secondary" icon={TestTube} onClick={() => collect(r)}>
                            Collect sample
                          </Button>
                        )}
                        {r.status === 'sample-collected' && (
                          <Button size="sm" icon={Send} onClick={() => setEntering(r)}>
                            Enter results
                          </Button>
                        )}
                        {r.status === 'completed' && (
                          <Button size="sm" variant="ghost" icon={Eye} onClick={() => setViewing(r)}>
                            View
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState icon={FlaskConical} title="Queue is empty" />
          )
        }
      </DataView>
      {entering && <ResultsModal report={entering} onClose={() => setEntering(null)} onDone={state.reload} />}
      {viewing && (
        <Modal open size="lg" title={viewing.testName} onClose={() => setViewing(null)}>
          <LabReportView report={viewing} />
        </Modal>
      )}
    </div>
  )
}

const EMPTY: LabResult = { parameter: '', value: '', unit: '', range: '', flag: 'normal' }

function ResultsModal({ report, onClose, onDone }: { report: LabReport; onClose: () => void; onDone: () => void }) {
  const [rows, setRows] = useState<LabResult[]>([{ ...EMPTY }])
  const [remarks, setRemarks] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (i: number, patch: Partial<LabResult>) => setRows((r) => r.map((x, j) => (j === i ? { ...x, ...patch } : x)))

  const submit = async () => {
    setBusy(true)
    try {
      await labReportsApi.publish(report.id, rows, remarks)
      toast.success('Results published — patient notified')
      onDone()
      onClose()
    } catch (e) {
      toast.error(e)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open
      size="lg"
      title={`Results · ${report.testName}`}
      onClose={onClose}
      footer={
        <Button icon={Send} loading={busy} disabled={!rows.some((r) => r.parameter.trim())} onClick={submit}>
          Publish results
        </Button>
      }
    >
      <p className="muted small">Patient: {patientName(report.patient)}</p>
      <div className="med-rows">
        {rows.map((r, i) => (
          <div key={i} className="med-row med-row--lab">
            <input placeholder="Parameter" value={r.parameter} onChange={(e) => set(i, { parameter: e.target.value })} />
            <input placeholder="Value" value={r.value} onChange={(e) => set(i, { value: e.target.value })} />
            <input placeholder="Unit" value={r.unit} onChange={(e) => set(i, { unit: e.target.value })} />
            <input placeholder="Reference range" value={r.range} onChange={(e) => set(i, { range: e.target.value })} />
            <select value={r.flag} onChange={(e) => set(i, { flag: e.target.value as ResultFlag })}>
              <option value="normal">Normal</option>
              <option value="high">High</option>
              <option value="low">Low</option>
              <option value="critical">Critical</option>
            </select>
            <button type="button" className="icon-btn" aria-label="Remove row" onClick={() => setRows((x) => (x.length > 1 ? x.filter((_, j) => j !== i) : [{ ...EMPTY }]))}>
              <Trash2 size={16} />
            </button>
          </div>
        ))}
        <Button size="sm" variant="ghost" icon={Plus} onClick={() => setRows((x) => [...x, { ...EMPTY }])}>
          Add parameter
        </Button>
      </div>
      <Field label="Remarks">
        <textarea rows={2} value={remarks} onChange={(e) => setRemarks(e.target.value)} />
      </Field>
    </Modal>
  )
}
