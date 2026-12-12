import { useEffect, useSyncExternalStore, type ButtonHTMLAttributes, type ReactNode } from 'react'
import {
  AlertCircle,
  Baby,
  Bone,
  Brain,
  CheckCircle2,
  Ear,
  Flower2,
  HeartPulse,
  Hospital,
  Inbox,
  Info,
  Loader2,
  Ribbon,
  ScanFace,
  Star,
  Stethoscope,
  X,
  type LucideIcon,
} from 'lucide-react'
import { dismiss, toastStore } from '../utils/toast'
import { capitalize, initials } from '../utils/format'

// ---------------------------------------------------------------------------
// Feedback states
// ---------------------------------------------------------------------------
export function Loader({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="state" role="status">
      <Loader2 className="spin" size={28} />
      <span>{label}</span>
    </div>
  )
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="state state--error" role="alert">
      <AlertCircle size={28} />
      <span>{message}</span>
      {onRetry && (
        <button className="btn btn--ghost btn--sm" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  )
}

export function EmptyState({ icon: Icon = Inbox, title, children, action }: { icon?: LucideIcon; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      <div className="empty__icon">
        <Icon size={26} />
      </div>
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {action}
    </div>
  )
}

/** Renders loader / error / children depending on an async state. */
export function DataView<T>({ data, loading, error, reload, children }: { data: T | undefined; loading: boolean; error: string | null; reload?: () => void; children: (data: T) => ReactNode }) {
  if (error && !data) return <ErrorState message={error} onRetry={reload} />
  if (loading && data === undefined) return <Loader />
  if (data === undefined) return null
  return <>{children(data)}</>
}

// ---------------------------------------------------------------------------
// Layout primitives
// ---------------------------------------------------------------------------
export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="page-header">
      <div>
        <h1>{title}</h1>
        {subtitle && <p className="muted">{subtitle}</p>}
      </div>
      {actions && <div className="page-header__actions">{actions}</div>}
    </div>
  )
}

export function Card({ title, actions, children, className = '', padded = true }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; padded?: boolean }) {
  return (
    <section className={`card ${className}`}>
      {(title || actions) && (
        <header className="card__header">
          {title && <h2>{title}</h2>}
          {actions}
        </header>
      )}
      <div className={padded ? 'card__body' : ''}>{children}</div>
    </section>
  )
}

export function StatCard({ icon: Icon, label, value, hint, tone = 'primary' }: { icon: LucideIcon; label: string; value: ReactNode; hint?: ReactNode; tone?: 'primary' | 'green' | 'amber' | 'red' | 'violet' }) {
  return (
    <div className="stat">
      <div className={`stat__icon tone-${tone}`}>
        <Icon size={20} />
      </div>
      <div>
        <div className="stat__label">{label}</div>
        <div className="stat__value">{value}</div>
        {hint && <div className="stat__hint">{hint}</div>}
      </div>
    </div>
  )
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { value: T; label: string; count?: number }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((t) => (
        <button key={t.value} role="tab" aria-selected={value === t.value} className={`tab ${value === t.value ? 'tab--active' : ''}`} onClick={() => onChange(t.value)}>
          {t.label}
          {t.count !== undefined && <span className="tab__count">{t.count}</span>}
        </button>
      ))}
    </div>
  )
}

export function Avatar({ name, size = 40, tone }: { name: string; size?: number; tone?: number }) {
  const hue = tone ?? [...name].reduce((s, c) => s + c.charCodeAt(0), 0) % 360
  return (
    <div className="avatar" style={{ width: size, height: size, fontSize: size * 0.38, background: `hsl(${hue} 70% 92%)`, color: `hsl(${hue} 55% 32%)` }} aria-hidden>
      {initials(name)}
    </div>
  )
}

export function Stars({ value, size = 14 }: { value: number; size?: number }) {
  return (
    <span className="stars" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} size={size} className={i <= Math.round(value) ? 'star--on' : 'star--off'} />
      ))}
    </span>
  )
}

export function KeyValue({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="kv">
      {items.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v || '—'}</dd>
        </div>
      ))}
    </dl>
  )
}

// ---------------------------------------------------------------------------
// Badges
// ---------------------------------------------------------------------------
const STATUS_TONE: Record<string, string> = {
  pending: 'amber',
  confirmed: 'blue',
  'checked-in': 'violet',
  completed: 'green',
  cancelled: 'gray',
  'no-show': 'red',
  unpaid: 'amber',
  paid: 'green',
  refunded: 'violet',
  active: 'green',
  ordered: 'amber',
  'sample-collected': 'blue',
  requested: 'amber',
  approved: 'green',
  rejected: 'red',
  open: 'amber',
  'in-progress': 'blue',
  resolved: 'green',
  closed: 'gray',
  admitted: 'blue',
  discharged: 'gray',
  available: 'green',
  occupied: 'red',
  maintenance: 'gray',
  normal: 'green',
  high: 'red',
  low: 'amber',
  critical: 'red',
  medium: 'amber',
  success: 'green',
}

export function Badge({ children, tone = 'gray' }: { children: ReactNode; tone?: string }) {
  return <span className={`badge badge--${tone}`}>{children}</span>
}

export function StatusBadge({ status }: { status: string }) {
  return <Badge tone={STATUS_TONE[status] ?? 'gray'}>{capitalize(status)}</Badge>
}

// ---------------------------------------------------------------------------
// Department icons
// ---------------------------------------------------------------------------
const DEPT_ICONS: Record<string, LucideIcon> = {
  'heart-pulse': HeartPulse,
  brain: Brain,
  bone: Bone,
  baby: Baby,
  'scan-face': ScanFace,
  stethoscope: Stethoscope,
  flower: Flower2,
  ear: Ear,
  ribbon: Ribbon,
}
export function DeptIcon({ name, size = 22 }: { name: string; size?: number }) {
  const Icon = DEPT_ICONS[name] ?? Hospital
  return <Icon size={size} />
}

// ---------------------------------------------------------------------------
// Modal
// ---------------------------------------------------------------------------
export function Modal({ open, title, onClose, children, footer, size = 'md' }: { open: boolean; title: ReactNode; onClose: () => void; children: ReactNode; footer?: ReactNode; size?: 'sm' | 'md' | 'lg' }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open, onClose])

  if (!open) return null
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal modal--${size}`} role="dialog" aria-modal="true">
        <header className="modal__header">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </header>
        <div className="modal__body">{children}</div>
        {footer && <footer className="modal__footer">{footer}</footer>}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Form field
// ---------------------------------------------------------------------------
export function Field({ label, hint, error, children, className = '' }: { label: string; hint?: ReactNode; error?: string; children: ReactNode; className?: string }) {
  return (
    <label className={`field ${className}`}>
      <span className="field__label">{label}</span>
      {children}
      {error ? <span className="field__error">{error}</span> : hint ? <span className="field__hint">{hint}</span> : null}
    </label>
  )
}

export function Button({
  children,
  variant = 'primary',
  size,
  loading,
  icon: Icon,
  className = '',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'success'; size?: 'sm'; loading?: boolean; icon?: LucideIcon }) {
  return (
    <button className={`btn btn--${variant} ${size ? `btn--${size}` : ''} ${className}`} disabled={loading || rest.disabled} {...rest}>
      {loading ? <Loader2 size={16} className="spin" /> : Icon ? <Icon size={16} /> : null}
      {children}
    </button>
  )
}

// ---------------------------------------------------------------------------
// Toasts
// ---------------------------------------------------------------------------
export function Toaster() {
  const toasts = useSyncExternalStore(toastStore.subscribe, toastStore.getSnapshot)
  return (
    <div className="toaster" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast toast--${t.kind}`}>
          {t.kind === 'success' ? <CheckCircle2 size={18} /> : t.kind === 'error' ? <AlertCircle size={18} /> : <Info size={18} />}
          <span>{t.message}</span>
          <button className="icon-btn" onClick={() => dismiss(t.id)} aria-label="Dismiss">
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  )
}
