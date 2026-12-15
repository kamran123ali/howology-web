// Accounts: sign up, sign in, sign out and account management, all against
// the existing /v1/auth endpoints. Mirrors the iOS Services/AuthService.swift.

import { api, openGuestSession } from '@/api/client'
import type { AccountMe, MergeSummary, SessionTokens } from '@/api/types'
import { useContent } from '@/game/content'
import { usePath } from '@/game/path'
import { useGame } from '@/game/store'
import { flushOutbox, hydrate, pushPreferencesNow, refreshEntitlement } from '@/game/sync'
import { clearTokens, loadTokens, saveTokens } from './tokens'

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T | void> {
  return Promise.race([p, new Promise<void>((r) => setTimeout(r, ms))])
}

export function mergeIsMeaningful(m?: MergeSummary | null): boolean {
  return !!m && (m.attempts > 0 || m.xpEvents > 0 || m.gemsAdded > 0 || m.lessons > 0 || m.achievements > 0)
}

async function adopt(session: SessionTokens): Promise<SessionTokens> {
  saveTokens({ accessToken: session.accessToken, refreshToken: session.refreshToken, isGuest: session.isGuest })
  useGame.getState().markSignedIn({ userId: session.userId, email: session.email, displayName: session.displayName })
  // The account's state replaces whatever this browser had as a guest.
  await hydrate().catch(() => null)
  void refreshEntitlement()
  void usePath.getState().refresh().catch(() => {})
  return session
}

/** Send anything the guest did before signing in, so the server can merge it. */
async function settleGuestWork() {
  await withTimeout(flushOutbox().then(() => pushPreferencesNow().catch(() => {})), 6000)
}

export async function register(email: string, password: string, displayName?: string): Promise<SessionTokens> {
  await settleGuestWork()
  const body: Record<string, string> = { email: email.trim(), password }
  if (displayName?.trim()) body.displayName = displayName.trim()
  return adopt(await api.post<SessionTokens>('auth/register', body))
}

export async function login(email: string, password: string): Promise<SessionTokens> {
  await settleGuestWork()
  return adopt(await api.post<SessionTokens>('auth/login', { email: email.trim(), password }))
}

export async function socialSignIn(provider: 'google' | 'apple', idToken: string, displayName?: string): Promise<SessionTokens> {
  await settleGuestWork()
  const body: Record<string, string> = { provider, idToken }
  if (displayName) body.displayName = displayName
  return adopt(await api.post<SessionTokens>('auth/social', body))
}

/** Forget this account on this browser and continue as a fresh guest. */
async function becomeGuest() {
  clearTokens()
  useGame.getState().resetForNewIdentity()
  usePath.getState().reset()
  useContent.setState({ recent: [] })
  await openGuestSession()
  await hydrate().catch(() => null)
  void usePath.getState().refresh().catch(() => {})
}

export async function signOut(everywhere = false): Promise<void> {
  await withTimeout(flushOutbox(), 8000)
  const tokens = loadTokens()
  try {
    if (everywhere) await api.post('auth/logout-all')
    else if (tokens) await api.post('auth/logout', { refreshToken: tokens.refreshToken })
  } catch {
    // Signing out locally still works when the server can't be reached.
  }
  await becomeGuest()
}

/** After "You've been signed out": carry on without the account. */
export const continueAsGuest = becomeGuest

export const accountMe = () => api.get<AccountMe>('auth/me')

export const forgotPassword = (email: string) =>
  api.post<{ ok: boolean; emailSent?: boolean; message?: string }>('auth/password/forgot', { email: email.trim() })

export const changePassword = (currentPassword: string, newPassword: string) =>
  api.post<{ ok: boolean }>('auth/password/change', { currentPassword, newPassword })

export const resendVerification = () =>
  api.post<{ ok: boolean; emailSent?: boolean; message?: string }>('auth/email/resend')

export const changeEmail = (email: string, password?: string) =>
  api.post<{ ok: boolean; emailSent?: boolean; message?: string }>('auth/email/change', { email: email.trim(), password })

export const unlinkProvider = (provider: string) => api.delete(`auth/identities/${encodeURIComponent(provider)}`)

export const exportData = () => api.get<unknown>('auth/me/export', undefined, { timeoutMs: 45_000 })

export async function deleteAccount(confirmation: { password?: string; confirm?: string }) {
  const res = await api.delete<{ ok: boolean; scheduledFor?: string; graceDays?: number; message?: string }>('auth/me', confirmation)
  await becomeGuest()
  return res
}
