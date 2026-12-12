import { useState } from 'react'
import { Link } from 'react-router-dom'
import { LifeBuoy } from 'lucide-react'
import { supportApi } from '../../api'
import { useApi } from '../../hooks/useApi'
import { Badge, Card, DataView, EmptyState, PageHeader, StatusBadge, Tabs } from '../../components/ui'
import { TicketThread } from '../../components/TicketThread'
import type { SupportTicket, TicketStatus } from '../../types'
import { capitalize, patientName, relativeTime } from '../../utils/format'
import { toast } from '../../utils/toast'

type TabKey = 'active' | 'resolved' | 'all'

export default function SupportDesk() {
  const [tab, setTab] = useState<TabKey>('active')
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const state = useApi(() => supportApi.list({ _expand: 'patient', _sort: 'updatedAt', _order: 'desc' }))
  const all = state.data ?? []
  const list = all.filter((t) => (tab === 'all' ? true : tab === 'active' ? ['open', 'in-progress'].includes(t.status) : ['resolved', 'closed'].includes(t.status)))
  const selected = list.find((t) => t.id === selectedId) ?? list[0] ?? null

  const update = (t: SupportTicket) => state.setData((prev) => (prev ?? []).map((x) => (x.id === t.id ? { ...t, patient: x.patient } : x)))
  const setStatus = async (t: SupportTicket, status: TicketStatus) => {
    try {
      update(await supportApi.setStatus(t.id, status))
      toast.success(`Ticket marked ${status}`)
    } catch (e) {
      toast.error(e)
    }
  }

  return (
    <div className="stack">
      <PageHeader title="Patient support" subtitle="Respond to patient queries and resolve issues." />
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'active', label: 'Active', count: all.filter((t) => ['open', 'in-progress'].includes(t.status)).length },
          { value: 'resolved', label: 'Resolved', count: all.filter((t) => ['resolved', 'closed'].includes(t.status)).length },
          { value: 'all', label: 'All', count: all.length },
        ]}
      />
      <DataView {...state}>
        {() =>
          list.length ? (
            <div className="support">
              <ul className="ticket-list card">
                {list.map((t) => (
                  <li key={t.id}>
                    <button className={selected?.id === t.id ? 'active' : ''} onClick={() => setSelectedId(t.id)}>
                      <div className="row-between">
                        <strong>{t.subject}</strong>
                        <StatusBadge status={t.status} />
                      </div>
                      <span className="muted small">
                        {patientName(t.patient)} · {capitalize(t.category)} · {relativeTime(t.updatedAt)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              {selected && (
                <Card
                  title={
                    <>
                      {selected.subject}{' '}
                      <Badge tone={selected.priority === 'high' ? 'red' : selected.priority === 'medium' ? 'amber' : 'gray'}>{selected.priority}</Badge>
                    </>
                  }
                  actions={
                    <select value={selected.status} onChange={(e) => setStatus(selected, e.target.value as TicketStatus)} aria-label="Ticket status">
                      {['open', 'in-progress', 'resolved', 'closed'].map((s) => (
                        <option key={s} value={s}>
                          {capitalize(s)}
                        </option>
                      ))}
                    </select>
                  }
                >
                  <p className="small muted">
                    Patient: <Link to={`/staff/patients/${selected.patientId}`}>{patientName(selected.patient)}</Link> · {selected.patient?.phone}
                  </p>
                  <TicketThread ticket={selected} viewer="staff" onUpdate={update} />
                </Card>
              )}
            </div>
          ) : (
            <EmptyState icon={LifeBuoy} title="No tickets here" />
          )
        }
      </DataView>
    </div>
  )
}
