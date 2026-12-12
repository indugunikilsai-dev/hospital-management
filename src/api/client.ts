import type { Query } from '../types'

const BASE_URL = import.meta.env.VITE_API_URL ?? '/api'
const TOKEN_KEY = 'hms.token'

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token: string) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
}

export class ApiError extends Error {
  status: number
  details?: unknown
  constructor(status: number, message: string, details?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.details = details
  }
}

/** Listeners notified when the session expires (401 on an authenticated call). */
const unauthorizedListeners = new Set<() => void>()
export const onUnauthorized = (fn: () => void) => {
  unauthorizedListeners.add(fn)
  return () => {
    unauthorizedListeners.delete(fn)
  }
}

export function buildQuery(query?: Query): string {
  if (!query) return ''
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '') continue
    if (Array.isArray(value)) value.forEach((v) => params.append(key, String(v)))
    else params.append(key, String(value))
  }
  const s = params.toString()
  return s ? `?${s}` : ''
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  query?: Query
  signal?: AbortSignal
}

async function raw(path: string, { method = 'GET', body, query, signal }: RequestOptions = {}) {
  const token = tokenStore.get()
  let res: Response
  try {
    res = await fetch(`${BASE_URL}${path}${buildQuery(query)}`, {
      method,
      signal,
      headers: {
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new ApiError(0, 'Unable to reach the server. Is the API running? (npm run server)')
  }

  if (res.status === 204) return { res, data: null }
  const text = await res.text()
  let data: unknown
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = text
  }

  if (!res.ok) {
    const body = data && typeof data === 'object' ? (data as { message?: unknown }) : null
    const message = (body?.message ? String(body.message) : '') || res.statusText || 'Request failed'
    if (res.status === 401 && token) unauthorizedListeners.forEach((fn) => fn())
    throw new ApiError(res.status, message, (data as { details?: unknown })?.details)
  }
  return { res, data }
}

export async function request<T>(path: string, options?: RequestOptions): Promise<T> {
  const { data } = await raw(path, options)
  return data as T
}

/** GET a list along with json-server's X-Total-Count header (for paging). */
export async function requestPaged<T>(path: string, query?: Query): Promise<{ items: T[]; total: number }> {
  const { res, data } = await raw(path, { query })
  const items = (data as T[]) ?? []
  const total = Number(res.headers.get('X-Total-Count') ?? items.length)
  return { items, total }
}

export const errorMessage = (err: unknown) => (err instanceof Error ? err.message : 'Something went wrong')
