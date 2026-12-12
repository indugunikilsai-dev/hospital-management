import { useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AlertTriangle, ArrowLeft, Eye, ShieldCheck } from 'lucide-react'
import { admissionsApi, appointmentsApi, invoicesApi, labReportsApi, patientsApi, prescriptionsApi, recordsApi } from '../../api'
import { useApi } from '../../hooks/useApi'
import { Avatar, Badge, Button, Card, DataView, KeyValue, Modal, StatusBadge, Tabs } from '../../components/ui'
import { LabReportView, VitalsGrid } from '../../components/clinical'
import { InvoiceModal } from '../../components/InvoiceView'
import type { Invoice, LabReport } from '../../types'
import { ageFrom, formatCurrency, formatDate, formatTime, patientName } from '../../utils/format'

type TabKey = 'appointments' | 'records' | 'prescriptions' | 'labs' | 'billing' | 'stays'

export default function PatientDetail() {
  const { id } = useParams()
  const pid = Number(id)
  const [tab, setTab] = useState<TabKey>('appointments')
  const [report, setReport] = useState<LabReport | null>(null)
  const [invoice, setInvoice] = useState<Invoice | null>(null)

  const patient = useApi(() => patientsApi.get(pid), [pid])
  const data = useApi(async () => {
    const q = { patientId: pid }
    const [appointments, records, prescriptions, labs, invoices, stays] = await Promise.all([
      appointmentsApi.list({ ...q, _expand: 'doctor', _sort: 'date,time', _order: 'desc,desc' }),
      recordsApi.list({ ...q, _expand: 'doctor', _sort: 'date', _order: 'desc' }),
      prescriptionsApi.list({ ...q, _expand: 'doctor', _sort: 'date', _order: 'desc' }),
      labReportsApi.list({ ...q, _expand: 'doctor', _sort: 'orderedDate', _order: 'desc' }),
      invoicesApi.list({ ...q, _sort: 'date', _order: 'desc' }),
      admissionsApi.list({ ...q, _expand: ['room', 'doctor'], _sort: 'admitDate', _order: 'desc' }),
    ])
    return { appointments, records, prescriptions, labs, invoices, stays }
  }, [pid])

  return (
    <div className="stack">
      <Link to="/staff/patients" className="back-link">
        <ArrowLeft size={16} /> Patients
      </Link>
      <DataView {...patient}>
        {(p) => (
          <div className="grid-side">
            <div className="stack">
              <Card>
                <div className="profile-hero profile-hero--col">
                  <Avatar name={patientName(p)} size={72} />
                  <h2>{patientName(p)}</h2>
                  <p className="muted">
                    {p.mrn} · {ageFrom(p.dob)} yrs · {p.gender}
                  </p>
                  <Badge tone="red">Blood {p.bloodGroup}</Badge>
                </div>
                {!!p.allergies.length && (
                  <div className="banner banner--red">
                    <AlertTriangle size={18} />
                    <span>Allergies: {p.allergies.join(', ')}</span>
                  </div>
                )}
                <KeyValue
                  items={[
                    ['Phone', p.phone],
                    ['Email', p.email],
                    ['Date of birth', formatDate(p.dob)],
                    ['Address', [p.address.line1, p.address.city, p.address.state, p.address.zip].filter(Boolean).join(', ')],
                    ['Conditions', p.chronicConditions.join(', ')],
                    ['Emergency contact', p.emergencyContact?.name ? `${p.emergencyContact.name} (${p.emergencyContact.relation}) · ${p.emergencyContact.phone}` : ''],
                    ['Portal account', p.userId ? 'Active' : 'Not registered'],
                  ]}
                />
                {p.insurance && (
                  <div className="insurance">
                    <ShieldCheck size={18} />
                    <div>
                      <strong>{p.insurance.provider}</strong>
                      <span>
                        {p.insurance.policyNumber} · {p.insurance.coveragePercent}% · till {formatDate(p.insurance.validTill)}
                      </span>
                    </div>
                  </div>
                )}
              </Card>
            </div>

            <div className="stack">
              <Tabs
                value={tab}
                onChange={setTab}
                tabs={[
                  { value: 'appointments', label: 'Appointments', count: data.data?.appointments.length },
                  { value: 'records', label: 'Records', count: data.data?.records.length },
                  { value: 'prescriptions', label: 'Prescriptions', count: data.data?.prescriptions.length },
                  { value: 'labs', label: 'Lab', count: data.data?.labs.length },
                  { value: 'billing', label: 'Billing', count: data.data?.invoices.length },
                  { value: 'stays', label: 'Admissions', count: data.data?.stays.length },
                ]}
              />
              <DataView {...data}>
                {(d) => (
                  <>
                    {tab === 'appointments' && (
                      <SimpleTable
                        head={['Date', 'Doctor', 'Reason', 'Status']}
                        rows={d.appointments.map((a) => [
                          `${formatDate(a.date)} ${formatTime(a.time)}`,
                          a.doctor?.name,
                          a.reason,
                          <StatusBadge status={a.status} />,
                        ])}
                      />
                    )}
                    {tab === 'records' &&
                      (d.records.length ? (
                        d.records.map((r) => (
                          <Card key={r.id} title={r.diagnosis} actions={<span className="muted small">{formatDate(r.date)} · {r.doctor?.name}</span>}>
                            <VitalsGrid vitals={r.vitals} />
                            {r.notes && <p className="record-notes">{r.notes}</p>}
                          </Card>
                        ))
                      ) : (
                        <p className="muted">No records.</p>
                      ))}
                    {tab === 'prescriptions' && (
                      <SimpleTable
                        head={['Date', 'Doctor', 'Medicines', 'Status']}
                        rows={d.prescriptions.map((p) => [formatDate(p.date), p.doctor?.name, p.medications.map((m) => `${m.name} ${m.dosage}`).join(', '), <StatusBadge status={p.status} />])}
                      />
                    )}
                    {tab === 'labs' && (
                      <SimpleTable
                        head={['Test', 'Ordered', 'Status', '']}
                        rows={d.labs.map((r) => [
                          r.testName,
                          formatDate(r.orderedDate),
                          <StatusBadge status={r.status} />,
                          <Button size="sm" variant="ghost" icon={Eye} disabled={r.status !== 'completed'} onClick={() => setReport(r)}>
                            View
                          </Button>,
                        ])}
                      />
                    )}
                    {tab === 'billing' && (
                      <SimpleTable
                        head={['Invoice', 'Date', 'Amount', 'Status', '']}
                        rows={d.invoices.map((i) => [
                          i.invoiceNumber,
                          formatDate(i.date),
                          formatCurrency(i.total),
                          <StatusBadge status={i.status} />,
                          <Button size="sm" variant="ghost" icon={Eye} onClick={() => setInvoice({ ...i, patient: p })}>
                            View
                          </Button>,
                        ])}
                      />
                    )}
                    {tab === 'stays' && (
                      <SimpleTable
                        head={['Admitted', 'Discharged', 'Room', 'Reason', 'Status']}
                        rows={d.stays.map((s) => [formatDate(s.admitDate), formatDate(s.dischargeDate), s.room?.number, s.reason, <StatusBadge status={s.status} />])}
                      />
                    )}
                  </>
                )}
              </DataView>
            </div>
          </div>
        )}
      </DataView>
      {report && (
        <Modal open size="lg" title={report.testName} onClose={() => setReport(null)}>
          <LabReportView report={report} />
        </Modal>
      )}
      {invoice && <InvoiceModal invoice={invoice} onClose={() => setInvoice(null)} />}
    </div>
  )
}

function SimpleTable({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  if (!rows.length) return <p className="muted">Nothing to show.</p>
  return (
    <div className="table-wrap card">
      <table className="table">
        <thead>
          <tr>
            {head.map((h, i) => (
              <th key={i}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((c, j) => (
                <td key={j} className={j === r.length - 1 && !head[j] ? 'text-right' : ''}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
