import { useState } from 'react'
import { LifeBuoy, Mail, MessageSquarePlus, Phone, Send } from 'lucide-react'
import { supportApi } from '../../api'
import { useApi } from '../../hooks/useApi'
import { Badge, Button, Card, DataView, EmptyState, Field, Modal, PageHeader, StatusBadge } from '../../components/ui'
import { TicketThread } from '../../components/TicketThread'
import type { SupportTicket, TicketCategory, TicketPriority } from '../../types'
import { capitalize, relativeTime } from '../../utils/format'
import { toast } from '../../utils/toast'

const CATEGORIES: TicketCategory[] = ['appointment', 'billing', 'medical-records', 'technical', 'feedback', 'other']

const FAQ = [
  ['How do I cancel or reschedule?', 'Open My Appointments and use Reschedule or Cancel up to 2 hours before your slot. Paid fees are refunded automatically.'],
  ['When are lab reports available?', 'Most reports are ready within 6–24 hours of sample collection. You will get a notification as soon as results are published.'],
  ['How does insurance work?', 'Add your policy in Profile. Eligible coverage is deducted automatically on every invoice.'],
  ['Can I get a refill without visiting?', 'Yes — request a refill from Prescriptions. Your doctor will approve or ask you to book a follow-up.'],
]

export default function Support() {
  const [creating, setCreating] = useState(false)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const state = useApi(() => supportApi.list({ _sort: 'updatedAt', _order: 'desc' }))
  const selected = state.data?.find((t) => t.id === selectedId) ?? state.data?.[0] ?? null

  const update = (t: SupportTicket) => state.setData((prev) => (prev ?? []).map((x) => (x.id === t.id ? t : x)))

  return (
    <div className="stack">
      <PageHeader
        title="Help & support"
        subtitle="Raise a request and chat with our patient care team."
        actions={
          <Button icon={MessageSquarePlus} onClick={() => setCreating(true)}>
            New request
          </Button>
        }
      />
      <div className="grid-main">
        <DataView {...state}>
          {(tickets) =>
            tickets.length ? (
              <div className="support">
                <ul className="ticket-list card">
                  {tickets.map((t) => (
                    <li key={t.id}>
                      <button className={selected?.id === t.id ? 'active' : ''} onClick={() => setSelectedId(t.id)}>
                        <div className="row-between">
                          <strong>{t.subject}</strong>
                          <StatusBadge status={t.status} />
                        </div>
                        <span className="muted small">
                          #{t.id} · {capitalize(t.category)} · {relativeTime(t.updatedAt)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
                {selected && (
                  <Card
                    title={selected.subject}
                    actions={
                      <div className="row-actions">
                        <Badge tone={selected.priority === 'high' ? 'red' : selected.priority === 'medium' ? 'amber' : 'gray'}>{capitalize(selected.priority)} priority</Badge>
                        {selected.status !== 'closed' && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={async () => {
                              try {
                                update(await supportApi.setStatus(selected.id, 'closed'))
                              } catch (e) {
                                toast.error(e)
                              }
                            }}
                          >
                            Close ticket
                          </Button>
                        )}
                      </div>
                    }
                  >
                    <TicketThread ticket={selected} viewer="patient" onUpdate={update} />
                  </Card>
                )}
              </div>
            ) : (
              <EmptyState icon={LifeBuoy} title="No support requests" action={<Button size="sm" onClick={() => setCreating(true)}>Raise a request</Button>}>
                Have a question about billing, appointments or records? We're here to help.
              </EmptyState>
            )
          }
        </DataView>
        <div className="stack">
          <Card title="Contact us">
            <p className="inline-icon">
              <Phone size={16} /> +91 40 2345 1000 (8 AM – 8 PM)
            </p>
            <p className="inline-icon">
              <Mail size={16} /> care@careplus.example
            </p>
            <p className="inline-icon text-red">
              <Phone size={16} /> Emergency: 108 / +91 40 2345 9999
            </p>
          </Card>
          <Card title="Frequently asked questions">
            <div className="faq">
              {FAQ.map(([q, a]) => (
                <details key={q}>
                  <summary>{q}</summary>
                  <p>{a}</p>
                </details>
              ))}
            </div>
          </Card>
        </div>
      </div>
      {creating && (
        <NewTicketModal
          onClose={() => setCreating(false)}
          onCreated={(t) => {
            state.setData((prev) => [t, ...(prev ?? [])])
            setSelectedId(t.id)
            setCreating(false)
          }}
        />
      )}
    </div>
  )
}

function NewTicketModal({ onClose, onCreated }: { onClose: () => void; onCreated: (t: SupportTicket) => void }) {
  const [subject, setSubject] = useState('')
  const [category, setCategory] = useState<TicketCategory>('appointment')
  const [priority, setPriority] = useState<TicketPriority>('medium')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async () => {
    setBusy(true)
    try {
      const t = await supportApi.open({ subject, category, priority, message })
      toast.success(`Request #${t.id} created. We'll get back to you soon.`)
      onCreated(t)
    } catch (e) {
      toast.error(e)
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal
      open
      title="New support request"
      onClose={onClose}
      footer={
        <Button icon={Send} loading={busy} disabled={subject.trim().length < 4 || message.trim().length < 5} onClick={submit}>
          Submit
        </Button>
      }
    >
      <Field label="Subject">
        <input value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={150} placeholder="Briefly describe your issue" />
      </Field>
      <div className="grid-2">
        <Field label="Category">
          <select value={category} onChange={(e) => setCategory(e.target.value as TicketCategory)}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {capitalize(c)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Priority">
          <select value={priority} onChange={(e) => setPriority(e.target.value as TicketPriority)}>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
          </select>
        </Field>
      </div>
      <Field label="Message">
        <textarea rows={5} value={message} onChange={(e) => setMessage(e.target.value)} maxLength={3000} />
      </Field>
    </Modal>
  )
}
