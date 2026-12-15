// Talking to the server about the learner's state: loading /me/state, sending
// the event outbox, pushing changed preferences and settling gem awards.
// Ported from the iOS Persistence/AppStore+Sync.swift and PreferenceSync.swift.

import { api } from '@/api/client'
import { ApiError } from '@/api/errors'
import { loadTokens } from '@/auth/tokens'
import type { Entitlement, MeState, Preferences } from '@/api/types'
import { REHYDRATE_AFTER_MS } from './constants'
import { preferredDomains } from './interests'
import { useGame, type PurchaseEffects } from './store'

const BATCH = 200
const MAX_ATTEMPTS = 3
const PREF_DEBOUNCE_MS = 1500
const PREF_RETRY_MS = 30_000

interface EventBatchResponse {
  results: { clientKey: string; outcome: 'applied' | 'duplicate' | 'skipped' | 'rejected'; reason?: string }[]
  stateVersion: number
  gems: number
  totalXP: number
  unlocked: { achievements: string[]; collectibles: string[]; gemsAwarded: number }
}

export interface FlushOutcome {
  achievements: string[]
  collectibles: string[]
}

let flushing: Promise<FlushOutcome> | null = null

/** Send queued events. Safe to call often: runs are serialized and idempotent. */
export function flushOutbox(): Promise<FlushOutcome> {
  if (flushing) return flushing
  flushing = runFlush().finally(() => {
    flushing = null
  })
  return flushing
}

async function runFlush(): Promise<FlushOutcome> {
  const outcome: FlushOutcome = { achievements: [], collectibles: [] }
  if (!loadTokens()) return outcome
  const epoch = useGame.getState().identityEpoch
  for (;;) {
    const batch = useGame.getState().outbox.slice(0, BATCH)
    if (!batch.length) break
    let res: EventBatchResponse
    try {
      res = await api.post<EventBatchResponse>('me/events', {
        events: batch.map((e) => ({
          clientKey: e.id,
          type: e.type,
          at: new Date(e.at).toISOString(),
          payload: e.payload,
        })),
      })
    } catch {
      break // keep everything; the next trigger retries
    }
    const g = useGame.getState()
    if (g.identityEpoch !== epoch) break

    const settled = new Set(
      (res.results ?? []).filter((r) => r.outcome !== 'rejected').map((r) => r.clientKey),
    )
    const sent = new Set(batch.map((e) => e.id))
    const outbox = g.outbox
      .map((e) => (sent.has(e.id) && !settled.has(e.id) ? { ...e, attempts: e.attempts + 1 } : e))
      .filter((e) => !settled.has(e.id) && e.attempts < MAX_ATTEMPTS)

    const before = new Set(g.unlockedAchievements)
    const newAchievements = (res.unlocked?.achievements ?? []).filter((id) => !before.has(id))
    outcome.achievements.push(...newAchievements)
    outcome.collectibles.push(...(res.unlocked?.collectibles ?? []).filter((id) => !g.unlockedCollectibles.includes(id)))

    const pendingGems = g.pendingAwards.reduce((sum, a) => sum + a.amount, 0)
    useGame.setState({
      outbox,
      gems: res.gems + pendingGems,
      totalXP: res.totalXP,
      stateVersion: res.stateVersion,
      unlockedAchievements: [...new Set([...g.unlockedAchievements, ...(res.unlocked?.achievements ?? [])])],
      unlockedCollectibles: [...new Set([...g.unlockedCollectibles, ...(res.unlocked?.collectibles ?? [])])],
    })
    if (batch.length < BATCH) break
  }
  if (outcome.achievements.length || outcome.collectibles.length) unlockListeners.forEach((fn) => fn(outcome))
  return outcome
}

const unlockListeners = new Set<(o: FlushOutcome) => void>()
export function onUnlock(fn: (o: FlushOutcome) => void): () => void {
  unlockListeners.add(fn)
  return () => unlockListeners.delete(fn)
}

// ── Preferences ────────────────────────────────────────────────────────────

let prefTimer: ReturnType<typeof setTimeout> | null = null

export function schedulePrefPush(delay = PREF_DEBOUNCE_MS) {
  if (prefTimer) clearTimeout(prefTimer)
  prefTimer = setTimeout(() => {
    prefTimer = null
    pushPreferencesNow().catch(() => schedulePrefPush(PREF_RETRY_MS))
  }, delay)
}

export async function pushPreferencesNow(): Promise<void> {
  if (prefTimer) {
    clearTimeout(prefTimer)
    prefTimer = null
  }
  if (!loadTokens()) return
  const s = useGame.getState()
  const keys = [...s.dirtyPrefKeys]
  if (!keys.length) return
  const epoch = s.identityEpoch
  const body: Partial<Preferences> & Record<string, unknown> = {}
  const has = (k: string) => keys.includes(k)
  if (has('displayName')) body.displayName = s.displayName
  if (has('avatar')) body.avatar = s.avatar
  if (has('level')) body.level = s.level
  if (has('dailyGoalXp')) body.dailyGoalXp = s.dailyGoal
  if (has('goals')) body.goals = s.goals
  if (has('interests') || has('customInterests')) {
    body.interests = s.interests
    body.customInterests = s.customInterests
    body.preferredDomains = preferredDomains(s.interests, s.customInterests)
  }
  if (has('soundEnabled')) body.soundEnabled = s.soundEnabled
  if (has('hapticsEnabled')) body.hapticsEnabled = s.hapticsEnabled
  if (has('theme')) body.theme = s.theme
  if (has('reminderEnabled')) body.reminderEnabled = s.reminderEnabled
  if (has('reminderMinutes')) body.reminderMinutes = s.reminderMinutes
  if (has('language') && s.language) body.language = s.language
  if (has('hasSeenEnergyIntro') && s.hasSeenEnergyIntro) body.hasSeenEnergyIntro = true
  if (has('hasSeenTrialOffer') && s.hasSeenTrialOffer) body.hasSeenTrialOffer = true
  if (has('lastLoginPromptAt') && s.lastLoginPromptAt) body.lastLoginPromptAt = new Date(s.lastLoginPromptAt).toISOString()
  try {
    body.timezone = Intl.DateTimeFormat().resolvedOptions().timeZone
  } catch {
    // No timezone available; the server keeps what it has.
  }

  await api.put('preferences', body)
  const now = useGame.getState()
  if (now.identityEpoch !== epoch) return
  // Keys changed again while the request was out stay dirty for the next push.
  const changedSince = (k: string) => valueOf(now, k) !== valueOf(s, k)
  const remaining = now.dirtyPrefKeys.filter((k) => !keys.includes(k) || changedSince(k))
  useGame.setState({ dirtyPrefKeys: remaining })
  if (remaining.length) schedulePrefPush()
}

function valueOf(s: ReturnType<typeof useGame.getState>, key: string): string {
  const map: Record<string, unknown> = {
    displayName: s.displayName, avatar: s.avatar, level: s.level, dailyGoalXp: s.dailyGoal, goals: s.goals,
    interests: s.interests, customInterests: s.customInterests, soundEnabled: s.soundEnabled,
    hapticsEnabled: s.hapticsEnabled, theme: s.theme, reminderEnabled: s.reminderEnabled,
    reminderMinutes: s.reminderMinutes, language: s.language, hasSeenEnergyIntro: s.hasSeenEnergyIntro,
    hasSeenTrialOffer: s.hasSeenTrialOffer, lastLoginPromptAt: s.lastLoginPromptAt,
  }
  return JSON.stringify(map[key])
}

// ── /me/state ──────────────────────────────────────────────────────────────

let hydrating: Promise<MeState | null> | null = null

/** Flush what is queued, then load the server's view and adopt it. */
export function hydrate(): Promise<MeState | null> {
  if (hydrating) return hydrating
  hydrating = (async () => {
    if (!loadTokens()) return null
    const epoch = useGame.getState().identityEpoch
    await flushOutbox()
    await pushPreferencesNow().catch(() => {})
    const remote = await api.get<MeState>('me/state')
    if (useGame.getState().identityEpoch !== epoch) return null
    useGame.getState().apply(remote)
    useGame.getState().onForeground()
    return remote
  })().finally(() => {
    hydrating = null
  })
  return hydrating
}

export function shouldRehydrate(): boolean {
  const last = useGame.getState().lastHydratedAt
  return last === null || Date.now() - last > REHYDRATE_AFTER_MS
}

export async function refreshEntitlement(): Promise<Entitlement | null> {
  try {
    const ent = await api.get<Entitlement>('billing/entitlement')
    const wasPremium = useGame.getState().isPremium
    useGame.setState({ entitlement: ent, isPremium: ent.isPremium })
    // Losing Plus hands back a full meter, like the app does.
    if (wasPremium && !ent.isPremium) useGame.getState().refillEnergy()
    return ent
  } catch {
    return null
  }
}

// ── Gems ───────────────────────────────────────────────────────────────────

let settling: Promise<void> | null = null

/** Settle optimistic gem awards with the server, then adopt its balance. */
export function refreshWallet(): Promise<void> {
  if (settling) return settling
  settling = (async () => {
    if (!loadTokens()) return
    for (const award of [...useGame.getState().pendingAwards]) {
      try {
        if (award.quiz) {
          await api.post('quiz/complete', { ...award.quiz, clientKey: award.clientKey })
        } else {
          await api.post('gems/award', { amount: award.amount, reason: award.reason, clientKey: award.clientKey })
        }
      } catch (err) {
        // A refusal will never succeed on retry; anything else stays queued.
        if (!(err instanceof ApiError) || err.network || err.status >= 500) continue
      }
      useGame.setState({ pendingAwards: useGame.getState().pendingAwards.filter((a) => a.clientKey !== award.clientKey) })
    }
    try {
      const { balance } = await api.get<{ balance: number }>('wallet')
      const pending = useGame.getState().pendingAwards.reduce((sum, a) => sum + a.amount, 0)
      useGame.setState({ gems: balance + pending })
    } catch {
      // Keep the optimistic balance.
    }
  })().finally(() => {
    settling = null
  })
  return settling
}

export interface PurchaseResult {
  ok: boolean
  balance: number
  item: string
  effects?: PurchaseEffects | null
}

/** Buy a shop item with gems. Returns false when the learner can't afford it. */
export async function purchaseItem(item: { id: string; kind: string; priceGems: number }): Promise<boolean> {
  const g = useGame.getState()
  if (g.gems < item.priceGems) return false
  const res = await api.post<PurchaseResult>('shop/purchase', { itemId: item.id }).catch(async (err) => {
    if (err instanceof ApiError && err.status === 400) await refreshWallet()
    throw err
  })
  if (!res.ok) return false
  useGame.setState({ gems: res.balance })
  useGame.getState().applyPurchase(item.id, item.kind, res.effects)
  return true
}

export function recordConsent(kind: 'ai' | 'tos' | 'privacy' | 'analytics', version: string, granted: boolean) {
  return api.post('auth/consents', { kind, version, granted })
}

/** Fire-and-forget taste signal; failures don't matter. */
export function sendSignal(event: string, courseId?: string) {
  api.post('signals', courseId ? { event, courseId } : { event }).catch(() => {})
}
