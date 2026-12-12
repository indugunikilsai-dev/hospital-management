import { useState } from 'react'
import { BedDouble, CalendarClock, FileText, Printer } from 'lucide-react'
import { admissionsApi, recordsApi } from '../../api'
import { useApi } from '../../hooks/useApi'
import { Avatar, Badge, Button, Card, DataView, EmptyState, KeyValue, PageHeader, StatusBadge, Tabs } from '../../components/ui'
import { VitalsGrid } from '../../components/clinical'
import { formatDate } from '../../utils/format'

export default function MedicalRecords() {
  const [tab, setTab] = useState<'visits' | 'stays'>('visits')
  const records = useApi(() => recordsApi.list({ _expand: 'doctor', _sort: 'date', _order: 'desc' }))
  const stays = useApi(() => admissionsApi.list({ _expand: ['room', 'doctor'], _sort: 'admitDate', _order: 'desc' }))

  return (
    <div className="stack">
      <PageHeader
        title="Medical records"
        subtitle="Your consultation history, diagnoses, vitals and hospital stays."
        actions={
          <Button variant="secondary" icon={Printer} onClick={() => window.print()}>
            Print
          </Button>
        }
      />
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'visits', label: 'Consultations', count: records.data?.length },
          { value: 'stays', label: 'Hospital stays', count: stays.data?.length },
        ]}
      />

      {tab === 'visits' && (
        <DataView {...records}>
          {(list) =>
            list.length ? (
              <ol className="timeline">
                {list.map((r) => (
                  <li key={r.id} className="timeline__item">
                    <span className="timeline__dot" />
                    <Card>
                      <div className="record-head">
                        <div>
                          <span className="muted small">{formatDate(r.date)}</span>
                          <h3>{r.diagnosis}</h3>
                        </div>
                        <div className="record-doctor">
                          <Avatar name={r.doctor?.name ?? ''} size={32} />
                          <div>
                            <strong>{r.doctor?.name}</strong>
                            <span className="muted small">{r.doctor?.specialization}</span>
                          </div>
                        </div>
                      </div>
                      {!!r.symptoms.length && (
                        <div className="tags">
                          {r.symptoms.map((s) => (
                            <Badge key={s} tone="gray">
                              {s}
                            </Badge>
                          ))}
                        </div>
                      )}
                      <VitalsGrid vitals={r.vitals} />
                      {r.notes && <p className="record-notes">{r.notes}</p>}
                      {r.followUpDate && (
                        <p className="small inline-icon">
                          <CalendarClock size={14} /> Follow-up advised on <strong>{formatDate(r.followUpDate)}</strong>
                        </p>
                      )}
                    </Card>
                  </li>
                ))}
              </ol>
            ) : (
              <EmptyState icon={FileText} title="No medical records yet">
                Records appear here after your consultations.
              </EmptyState>
            )
          }
        </DataView>
      )}

      {tab === 'stays' && (
        <DataView {...stays}>
          {(list) =>
            list.length ? (
              <div className="stack">
                {list.map((s) => (
                  <Card key={s.id} title={s.reason} actions={<StatusBadge status={s.status} />}>
                    <KeyValue
                      items={[
                        ['Admitted', formatDate(s.admitDate)],
                        ['Discharged', s.dischargeDate ? formatDate(s.dischargeDate) : 'Currently admitted'],
                        ['Room', s.room ? `${s.room.number} (${s.room.type})` : '—'],
                        ['Consultant', s.doctor?.name],
                      ]}
                    />
                    {s.dischargeSummary && (
                      <>
                        <h4>Discharge summary</h4>
                        <p className="record-notes">{s.dischargeSummary}</p>
                      </>
                    )}
                  </Card>
                ))}
              </div>
            ) : (
              <EmptyState icon={BedDouble} title="No hospital stays">
                In-patient admissions will be listed here.
              </EmptyState>
            )
          }
        </DataView>
      )}
    </div>
  )
}
