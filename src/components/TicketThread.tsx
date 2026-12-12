import { useState, type FormEvent } from 'react'
import { Send } from 'lucide-react'
import { supportApi } from '../api'
import type { SupportTicket } from '../types'
import { formatDateTime } from '../utils/format'
import { toast } from '../utils/toast'
import { Button } from './ui'

/** Chat-style conversation for a support ticket with a reply box. */
export function TicketThread({ ticket, viewer, onUpdate }: { ticket: SupportTicket; viewer: 'patient' | 'staff'; onUpdate: (t: SupportTicket) => void }) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)

  const send = async (e: FormEvent) => {
    e.preventDefault()
    if (!text.trim()) return
    setBusy(true)
    try {
      onUpdate(await supportApi.reply(ticket.id, text))
      setText('')
    } catch (err) {
      toast.error(err)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="thread">
      <div className="thread__messages">
        {ticket.messages.map((m, i) => (
          <div key={i} className={`bubble ${m.from === viewer ? 'bubble--mine' : ''}`}>
            <div className="bubble__meta">
              <strong>{m.authorName}</strong> · {formatDateTime(m.date)}
            </div>
            <p>{m.text}</p>
          </div>
        ))}
      </div>
      {ticket.status === 'closed' ? (
        <p className="muted small">This ticket is closed.</p>
      ) : (
        <form className="thread__reply" onSubmit={send}>
          <textarea rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder="Write a reply…" maxLength={3000} />
          <Button type="submit" icon={Send} loading={busy} disabled={!text.trim()}>
            Send
          </Button>
        </form>
      )}
    </div>
  )
}
