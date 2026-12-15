// Which overlays are open. Sheets are opened from many screens (a quota error
// anywhere opens the paywall), so their state lives here, not in a route.

import { create } from 'zustand'

export type PaywallContext =
  | 'outOfEnergy' | 'aiQuota' | 'aiTutor' | 'gallery' | 'lessonPhoto' | 'narration' | 'settings' | 'perfectRun' | 'shop'

export interface TutorContext {
  topic?: string
  level?: number
  question?: string
}

interface UIStore {
  auth: { mode: 'signin' | 'signup' } | null
  paywall: PaywallContext | null
  energy: 'out' | 'explain' | null
  streak: boolean
  tutor: TutorContext | null
  loginNudge: boolean
  sessionExpired: boolean
  palette: boolean
  interests: boolean
  aiDisclosure: { onAccept: () => void } | null

  openAuth(mode?: 'signin' | 'signup'): void
  openPaywall(context: PaywallContext): void
  openEnergy(kind: 'out' | 'explain'): void
  openTutor(context?: TutorContext): void
  set(patch: Partial<Omit<UIStore, 'set'>>): void
}

export const useUI = create<UIStore>((set) => ({
  auth: null,
  paywall: null,
  energy: null,
  streak: false,
  tutor: null,
  loginNudge: false,
  sessionExpired: false,
  palette: false,
  interests: false,
  aiDisclosure: null,

  openAuth: (mode = 'signup') => set({ auth: { mode }, loginNudge: false }),
  openPaywall: (context) => set({ paywall: context }),
  openEnergy: (kind) => set({ energy: kind }),
  openTutor: (context = {}) => set({ tutor: context }),
  set: (patch) => set(patch),
}))
