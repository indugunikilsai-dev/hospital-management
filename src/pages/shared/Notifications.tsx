import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, CalendarCheck, CheckCheck, CreditCard, FlaskConical, Info, Pill, Trash2 } from 'lucide-react'
import { notificationsApi } from '../../api'
import { useApi } from '../../hooks/useApi'
import { Button, DataView, EmptyState, PageHeader, Tabs } from '../../components/ui'
import type { AppNotification, NotificationType } from '../../types'
import { relativeTime } from '../../utils/format'
import { toast } from '../../utils/toast'

const ICONS: Record<NotificationType, typeof Bell> = {
  appointment: CalendarCheck,
  billing: CreditCard,
  lab: FlaskConical,
  prescription: Pill,
  general: Info,
}

export default function Notifications() {
  const navigate = useNavigate()
  const [tab, setTab] = useState<'all' | 'unread'>('all')
  const state = useApi(() => notificationsApi.list({ _sort: 'createdAt', _order: 'desc' }))
  const list = (state.data ?? []).filter((n) => tab === 'all' || !n.read)
  const unread = state.data?.filter((n) => !n.read).length ?? 0

  const open = async (n: AppNotification) => {
    if (!n.read) {
      await notificationsApi.markRead(n.id).catch(() => undefined)
      state.setData((prev) => (prev ?? []).map((x) => (x.id === n.id ? { ...x, read: true } : x)))
    }
    if (n.link) navigate(n.link)
  }

  const markAll = async () => {
    try {
      await notificationsApi.markAllRead()
      state.setData((prev) => (prev ?? []).map((x) => ({ ...x, read: true })))
    } catch (e) {
      toast.error(e)
    }
  }

  const remove = async (n: AppNotification) => {
    try {
      await notificationsApi.remove(n.id)
      state.setData((prev) => (prev ?? []).filter((x) => x.id !== n.id))
    } catch (e) {
      toast.error(e)
    }
  }

  return (
    <div className="stack">
      <PageHeader
        title="Notifications"
        subtitle={`${unread} unread`}
        actions={
          <Button variant="secondary" icon={CheckCheck} disabled={!unread} onClick={markAll}>
            Mark all as read
          </Button>
        }
      />
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'all', label: 'All', count: state.data?.length },
          { value: 'unread', label: 'Unread', count: unread },
        ]}
      />
      <DataView {...state}>
        {() =>
          list.length ? (
            <ul className="notif-page card">
              {list.map((n) => {
                const Icon = ICONS[n.type] ?? Bell
                return (
                  <li key={n.id} className={n.read ? '' : 'unread'}>
                    <span className={`notif-icon notif-icon--${n.type}`}>
                      <Icon size={18} />
                    </span>
                    <button className="notif-body" onClick={() => open(n)}>
                      <strong>{n.title}</strong>
                      <p>{n.message}</p>
                      <span className="muted small">{relativeTime(n.createdAt)}</span>
                    </button>
                    <button className="icon-btn" aria-label="Delete notification" onClick={() => remove(n)}>
                      <Trash2 size={16} />
                    </button>
                  </li>
                )
              })}
            </ul>
          ) : (
            <EmptyState icon={Bell} title="You're all caught up" />
          )
        }
      </DataView>
    </div>
  )
}
