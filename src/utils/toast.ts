import { errorMessage } from '../api/client'

export type ToastKind = 'success' | 'error' | 'info'
export interface ToastItem {
  id: number
  kind: ToastKind
  message: string
}

let toasts: ToastItem[] = []
let seq = 0
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

function push(kind: ToastKind, message: string, timeout = 4000) {
  const id = ++seq
  toasts = [...toasts, { id, kind, message }]
  emit()
  setTimeout(() => dismiss(id), timeout)
}

export function dismiss(id: number) {
  toasts = toasts.filter((t) => t.id !== id)
  emit()
}

/** Tiny global toast store (used with useSyncExternalStore in <Toaster />). */
export const toastStore = {
  subscribe: (l: () => void) => {
    listeners.add(l)
    return () => listeners.delete(l)
  },
  getSnapshot: () => toasts,
}

export const toast = {
  success: (m: string) => push('success', m),
  info: (m: string) => push('info', m),
  error: (e: unknown) => push('error', typeof e === 'string' ? e : errorMessage(e), 6000),
}
