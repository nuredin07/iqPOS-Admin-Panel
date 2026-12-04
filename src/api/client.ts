import axios, { AxiosError } from 'axios'

/**
 * Single Axios instance for the POS API. Sessions live in httpOnly cookies set by
 * the server, so no token is ever stored in JavaScript or localStorage.
 */
export const http = axios.create({
  baseURL: '/api',
  withCredentials: true,
  timeout: 15000,
  headers: { Accept: 'application/json' },
})

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

type Scope = 'admin' | 'cafe'
const listeners: Record<Scope, Set<() => void>> = { admin: new Set(), cafe: new Set() }

/** Subscribe to "session expired" events for the admin or café session. */
export function onUnauthorized(scope: Scope, fn: () => void) {
  listeners[scope].add(fn)
  return () => {
    listeners[scope].delete(fn)
  }
}

const SILENT_401 = ['/admin/login', '/admin/session']

http.interceptors.response.use(
  (r) => r,
  (err: AxiosError<{ error?: string }>) => {
    const status = err.response?.status ?? 0
    const url = err.config?.url ?? ''
    let message = err.response?.data?.error
    if (!message) {
      // No JSON error body: the request never reached the POS API (it isn't running, or it crashed
      // on startup) — the dev proxy answers 500/502/503/504 itself in that case.
      if (status === 0 || status >= 500)
        message = 'Cannot reach the POS server. Make sure the POS API is running (npm run dev:api in POS-System).'
      else message = `Request failed (${status})`
    }
    if (status === 401 && !SILENT_401.some((p) => url.startsWith(p))) {
      listeners[url.startsWith('/admin') ? 'admin' : 'cafe'].forEach((fn) => fn())
    }
    return Promise.reject(new ApiError(status, message))
  },
)

export const errorMessage = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong')
