// Start-up and return-to-tab sequences, in the same order as the iOS
// Features/Root/RootView.swift and App/HowologyApp.swift.

import { api, onSessionEvent, openGuestSession } from '@/api/client'
import { ApiError } from '@/api/errors'
import type { RemoteConfig } from '@/api/types'
import { loadTokens } from '@/auth/tokens'
import { useContent } from '@/game/content'
import { usePath } from '@/game/path'
import { shouldPromptLogin, useGame } from '@/game/store'
import { flushOutbox, hydrate, pushPreferencesNow, refreshEntitlement, refreshWallet, schedulePrefPush, shouldRehydrate } from '@/game/sync'
import { create } from 'zustand'
import { useUI } from './ui'

type Phase = 'starting' | 'ready' | 'maintenance' | 'unreachable'

interface BootStore {
  phase: Phase
  config: RemoteConfig | null
  /** True once /me/state has loaded in this visit. */
  hydrated: boolean
  start(): Promise<void>
}

let started = false
let starting: Promise<void> | null = null

export const useBoot = create<BootStore>((set, get) => ({
  phase: 'starting',
  config: null,
  hydrated: false,

  start() {
    starting ??= run(set, get).finally(() => {
      starting = null
    })
    return starting
  },
}))

async function run(set: (patch: Partial<BootStore>) => void, get: () => BootStore) {
  {
    const game = useGame.getState()
    game.onForeground()
    useGame.setState({ onPrefsDirty: () => schedulePrefPush() })

    if (!started) {
      started = true
      onSessionEvent((event) => {
        if (event === 'expired') {
          useGame.setState({ isGuest: true })
          useUI.getState().set({ sessionExpired: true })
        } else {
          // The old guest is gone; drop its state and load the new one's.
          useGame.getState().resetForNewIdentity()
          usePath.getState().reset()
          void hydrate().catch(() => null)
        }
      })
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') void onReturn()
        else void flushOutbox()
      })
      window.addEventListener('online', () => void onReturn())
      window.addEventListener('pagehide', () => void flushOutbox())
      // Keeps the energy meter and day rollover current while the tab stays open.
      setInterval(() => useGame.getState().onForeground(), 15_000)
    }

    try {
      const config = await api.get<RemoteConfig>('config', undefined, { anonymous: true })
      set({ config })
      if (config.maintenance?.active) {
        set({ phase: 'maintenance' })
        return
      }
    } catch {
      // Config is advisory; carry on and let the session call decide.
    }

    try {
      if (!loadTokens()) await openGuestSession()
      await hydrate()
      set({ hydrated: true, phase: 'ready' })
    } catch (err) {
      const offline = err instanceof ApiError && (err.network || err.status >= 500)
      // A returning learner can keep reading cached courses while offline.
      if (offline && useGame.getState().onboarded) set({ phase: 'ready' })
      else if (useGame.getState().userId && loadTokens()) set({ phase: 'ready' })
      else {
        set({ phase: 'unreachable' })
        return
      }
    }

    void afterReady()
    if (get().phase === 'ready') scheduleLoginNudge()
  }
}

async function afterReady() {
  await Promise.allSettled([useContent.getState().refreshCatalog(), refreshEntitlement()])
  await usePath.getState().refresh().catch(() => {
    if (!usePath.getState().nodes.length) usePath.getState().buildFallback()
  })
  void refreshWallet()
}

function scheduleLoginNudge() {
  setTimeout(() => {
    const s = useGame.getState()
    const ui = useUI.getState()
    if (!shouldPromptLogin(s) || ui.auth || ui.paywall || ui.sessionExpired) return
    if (window.location.pathname.includes('/session')) return
    s.markLoginPrompted()
    ui.set({ loginNudge: true })
  }, 1500)
}

async function onReturn() {
  if (useBoot.getState().phase !== 'ready') return
  useGame.getState().onForeground()
  if (!loadTokens()) await openGuestSession().catch(() => null)
  await flushOutbox()
  await pushPreferencesNow().catch(() => {})
  if (shouldRehydrate()) {
    await hydrate()
      .then(() => useBoot.setState({ hydrated: true }))
      .catch(() => null)
    void refreshEntitlement()
  }
  void usePath.getState().ensureCurrentReady()
}
