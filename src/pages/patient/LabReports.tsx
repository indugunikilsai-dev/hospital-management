import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Eye, FlaskConical, Home, Plus, Printer, Search } from 'lucide-react'
import { labReportsApi, labTestsApi } from '../../api'
import { useApi } from '../../hooks/useApi'
import { Badge, Button, DataView, EmptyState, Field, Modal, PageHeader, StatusBadge } from '../../components/ui'
import { LabReportView } from '../../components/clinical'
import type { LabReport } from '../../types'
import { formatCurrency, formatDate, todayYmd, addDays } from '../../utils/format'
import { toast } from '../../utils/toast'

export default function LabReports() {
  const [params, setParams] = useSearchParams()
  const [viewing, setViewing] = useState<LabReport | null>(null)
  const booking = params.get('book') === '1'
  const state = useApi(() => labReportsApi.list({ _expand: 'doctor', _sort: 'orderedDate', _order: 'desc' }))

  const setBooking = (open: boolean) => {
    const next = new URLSearchParams(params)
    if (open) next.set('book', '1')
    else next.delete('book')
    setParams(next, { replace: true })
  }

  return (
    <div className="stack">
      <PageHeader
        title="Lab reports"
        subtitle="Track ordered tests and view your results online."
        actions={
          <Button icon={Plus} onClick={() => setBooking(true)}>
            Book a lab test
          </Button>
        }
      />
      <DataView {...state}>
        {(list) =>
          list.length ? (
            <div className="table-wrap card">
              <table className="table">
                <thead>
                  <tr>
                    <th>Test</th>
                    <th>Ordered</th>
                    <th>Referred by</th>
                    <th>Status</th>
                    <th>Result date</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {list.map((r) => {
                    const abnormal = r.results.some((x) => x.flag !== 'normal')
                    return (
                      <tr key={r.id}>
                        <td>
                          <strong>{r.testName}</strong>
                          <div className="muted small">
                            {r.testCode} {r.homeCollection && '· Home collection'}
                          </div>
                        </td>
                        <td>{formatDate(r.orderedDate)}</td>
                        <td>{r.doctor?.name ?? <span className="muted">Self-booked</span>}</td>
                        <td>
                          <StatusBadge status={r.status} /> {r.status === 'completed' && abnormal && <Badge tone="red">Needs attention</Badge>}
                        </td>
                        <td>{formatDate(r.resultDate)}</td>
                        <td className="text-right">
                          <Button size="sm" variant="ghost" icon={Eye} disabled={r.status !== 'completed'} onClick={() => setViewing(r)}>
                            View
                          </Button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState icon={FlaskConical} title="No lab tests yet" action={<Button size="sm" onClick={() => setBooking(true)}>Book a test</Button>}>
              Tests ordered by your doctor or booked by you will appear here.
            </EmptyState>
          )
        }
      </DataView>

      {viewing && (
        <Modal
          open
          size="lg"
          title={viewing.testName}
          onClose={() => setViewing(null)}
          footer={
            <Button variant="secondary" icon={Printer} onClick={() => window.print()}>
              Print report
            </Button>
          }
        >
          <LabReportView report={viewing} />
        </Modal>
      )}
      {booking && (
        <BookLabModal
          onClose={() => setBooking(false)}
          onDone={() => {
            setBooking(false)
            state.reload()
          }}
        />
      )}
    </div>
  )
}

function BookLabModal({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const { data: tests } = useApi(() => labTestsApi.list({ _sort: 'category,name' }))
  const [selected, setSelected] = useState<number[]>([])
  const [search, setSearch] = useState('')
  const [date, setDate] = useState(todayYmd())
  const [home, setHome] = useState(false)
  const [busy, setBusy] = useState(false)

  const filtered = useMemo(() => (tests ?? []).filter((t) => `${t.name} ${t.code} ${t.category}`.toLowerCase().includes(search.toLowerCase())), [tests, search])
  const total = (tests ?? []).filter((t) => selected.includes(t.id)).reduce((s, t) => s + t.price, 0) + (home ? 150 : 0)
  const toggle = (id: number) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))

  const submit = async () => {
    setBusy(true)
    try {
      const res = await labReportsApi.book(selected, date, home)
      toast.success(`${res.reports.length} test(s) booked. Invoice ${res.invoice.invoiceNumber} generated.`)
      onDone()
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
      title="Book lab tests"
      onClose={onClose}
      footer={
        <>
          <span className="footer-total">
            Total <strong>{formatCurrency(total)}</strong> <span className="muted small">+ tax</span>
          </span>
          <Button disabled={!selected.length} loading={busy} onClick={submit}>
            Book {selected.length || ''} test{selected.length === 1 ? '' : 's'}
          </Button>
        </>
      }
    >
      <div className="search">
        <Search size={16} />
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search tests…" />
      </div>
      <div className="test-list">
        {filtered.map((t) => (
          <label key={t.id} className={`test-item ${selected.includes(t.id) ? 'test-item--on' : ''}`}>
            <input type="checkbox" checked={selected.includes(t.id)} onChange={() => toggle(t.id)} />
            <div>
              <strong>{t.name}</strong>
              <span className="muted small">
                {t.category} · {t.sampleType} · results in ~{t.turnaroundHours}h
              </span>
              <span className="small">{t.preparation}</span>
            </div>
            <strong>{formatCurrency(t.price)}</strong>
          </label>
        ))}
      </div>
      <div className="grid-2">
        <Field label="Sample collection date">
          <input type="date" value={date} min={todayYmd()} max={addDays(todayYmd(), 30)} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <label className="check-card">
          <input type="checkbox" checked={home} onChange={(e) => setHome(e.target.checked)} />
          <Home size={18} />
          <div>
            <strong>Home sample collection</strong>
            <span className="muted small">A phlebotomist visits your address · {formatCurrency(150)}</span>
          </div>
        </label>
      </div>
    </Modal>
  )
}
