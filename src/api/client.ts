// HTTP client for the Howology /v1 API. Behaviour ported from the iOS
// Services/APIClient.swift: same headers, same single-flight token refresh,
// same rule that a network failure never counts as a rejected session.

import { clearTokens, deviceId, loadTokens, saveTokens } from '@/auth/tokens'
import { ApiError, parseErrorBody } from './errors'
import type { SessionTokens } from './types'

export const API_BASE = (import.meta.env.VITE_API_BASE as string | undefined)?.replace(/\/$/, '') ?? ''
export const APP_VERSION = '1.0.0'

const TIMEOUT_MS = 12_000
export const AI_TIMEOUT_MS = 45_000

/** Calls that must never trigger a refresh: they are the sign-in machinery itself. */
const NO_REFRESH = [
  'auth/refresh', 'auth/login', 'auth/register', 'auth/social',
  'auth/password/forgot', 'auth/password/reset', 'session/anonymous',
]

export function apiUrl(path: string): string {
  return `${API_BASE}/v1/${path.replace(/^\//, '')}`
}

export function baseHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    'X-Device-Id': deviceId(),
    'X-Platform': 'web',
    'X-App-Version': APP_VERSION,
    'Accept-Language': navigator.language || 'en',
  }
  const tokens = loadTokens()
  if (tokens) headers.Authorization = `Bearer ${tokens.accessToken}`
  return headers
}

type SessionListener = (event: 'expired' | 'guest-renewed') => void
const listeners = new Set<SessionListener>()
export function onSessionEvent(fn: SessionListener): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
function emit(event: 'expired' | 'guest-renewed') {
  listeners.forEach((fn) => fn(event))
}

export interface RequestOptions {
  body?: unknown
  query?: Record<string, string | number | undefined | null>
  timeoutMs?: number
  signal?: AbortSignal
  /** Send without a bearer token (public routes still accept one). */
  anonymous?: boolean
}

async function send(method: string, path: string, opts: RequestOptions): Promise<Response> {
  const url = new URL(apiUrl(path), window.location.origin)
  for (const [k, v] of Object.entries(opts.query ?? {})) {
    if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v))
  }
  const headers = baseHeaders()
  if (opts.anonymous) delete headers.Authorization
  let body: string | undefined
  if (method !== 'GET' && method !== 'HEAD') {
    // Fastify rejects a JSON request with an empty body, so always send one.
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(opts.body ?? {})
  }
  const timeout = AbortSignal.timeout(opts.timeoutMs ?? TIMEOUT_MS)
  const signal = opts.signal ? AbortSignal.any([opts.signal, timeout]) : timeout
  try {
    return await fetch(url, { method, headers, body, signal })
  } catch (err) {
    if (opts.signal?.aborted) throw err
    throw new ApiError({ status: 0, network: true })
  }
}

let refreshing: Promise<boolean> | null = null

/**
 * Trade the refresh token for a new pair. Shared across concurrent callers
 * because refresh tokens rotate: a second request with the old one would fail.
 * Resolves false only when the server refused the token.
 */
export function refreshSession(): Promise<boolean> {
  if (refreshing) return refreshing
  refreshing = (async () => {
    const current = loadTokens()
    if (!current) return false
    const res = await send('POST', 'auth/refresh', { body: { refreshToken: current.refreshToken }, anonymous: true })
    if (res.ok) {
      const next = (await res.json()) as SessionTokens
      saveTokens({ accessToken: next.accessToken, refreshToken: next.refreshToken, isGuest: next.isGuest })
      return true
    }
    if (res.status >= 500) throw new ApiError({ status: res.status })
    return false
  })().finally(() => {
    refreshing = null
  })
  return refreshing
}

export async function openGuestSession(): Promise<SessionTokens> {
  const res = await send('POST', 'session/anonymous', { body: { deviceId: deviceId() }, anonymous: true })
  if (!res.ok) throw parseErrorBody(res.status, await res.text())
  const session = (await res.json()) as SessionTokens
  saveTokens({ accessToken: session.accessToken, refreshToken: session.refreshToken, isGuest: true })
  return session
}

/**
 * Recover from a rejected access token. Returns true when the request is
 * worth retrying.
 */
export async function recoverSession(): Promise<boolean> {
  const before = loadTokens()
  if (!before) {
    await openGuestSession()
    return true
  }
  if (await refreshSession()) return true
  if (before.isGuest) {
    // A guest has nothing to sign back into; start a new one quietly.
    clearTokens()
    await openGuestSession()
    emit('guest-renewed')
    return true
  }
  clearTokens()
  emit('expired')
  return false
}

export async function request<T>(method: string, path: string, opts: RequestOptions = {}): Promise<T> {
  let res = await send(method, path, opts)
  const canRefresh = !NO_REFRESH.some((p) => path.startsWith(p))
  if (res.status === 401 && canRefresh && !opts.anonymous) {
    if (await recoverSession()) res = await send(method, path, opts)
  }
  if (!res.ok) throw parseErrorBody(res.status, await res.text())
  if (res.status === 204) return undefined as T
  const text = await res.text()
  return (text ? JSON.parse(text) : undefined) as T
}

export const api = {
  get: <T>(path: string, query?: RequestOptions['query'], opts?: RequestOptions) =>
    request<T>('GET', path, { ...opts, query }),
  post: <T>(path: string, body?: unknown, opts?: RequestOptions) => request<T>('POST', path, { ...opts, body }),
  put: <T>(path: string, body?: unknown, opts?: RequestOptions) => request<T>('PUT', path, { ...opts, body }),
  patch: <T>(path: string, body?: unknown, opts?: RequestOptions) => request<T>('PATCH', path, { ...opts, body }),
  delete: <T>(path: string, body?: unknown, opts?: RequestOptions) => request<T>('DELETE', path, { ...opts, body }),
}
