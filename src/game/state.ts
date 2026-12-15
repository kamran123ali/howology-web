// Everything the app remembers about the learner between visits. The web
// counterpart of the iOS SaveState: optimistic local values that the server
// overwrites on every /me/state load and event flush.

import type { AchievementDef, CollectibleDef, Entitlement, PushPrefs } from '@/api/types'
import { MAX_ENERGY } from './constants'

export interface OutboxEvent {
  /** Doubles as the server-side idempotency key. */
  id: string
  type: string
  at: number
  payload: Record<string, unknown>
  attempts: number
}

export interface PendingAward {
  clientKey: string
  amount: number
  reason: string
  quiz?: { courseId: string; total: number; correct: number; perfect: boolean }
}

export interface QuizResult {
  courseId: string
  courseTitle: string
  domain: string
  total: number
  correct: number
  xpEarned: number
  maxCombo: number
  perfect: boolean
  level: number
  date: number
  gems: number
}

export type ThemePref = 'system' | 'light' | 'dark'

export interface SaveState {
  // identity
  userId: string | null
  isGuest: boolean
  email: string | null
  emailVerified: boolean
  providers: string[]

  // preferences
  onboarded: boolean
  displayName: string
  avatar: string
  level: number
  dailyGoal: number
  goals: string[]
  interests: string[]
  customInterests: string[]
  soundEnabled: boolean
  hapticsEnabled: boolean
  theme: ThemePref
  reminderEnabled: boolean
  reminderMinutes: number
  language: string | null
  hasSeenEnergyIntro: boolean
  hasSeenTrialOffer: boolean
  lastLoginPromptAt: number | null
  dailyChallengeCompletedKey: string
  push: PushPrefs
  ageBracket: string
  analyticsConsent: boolean | null
  aiConsentVersion: string | null
  dirtyPrefKeys: string[]

  // progress
  totalXP: number
  todayXP: number
  todayKey: string
  completedLessons: string[]
  courseProgress: Record<string, number>
  skillMastery: Record<string, number>
  skillAttemptCount: Record<string, number>
  perfectLessons: number
  correctAnswers: number
  quizResults: QuizResult[]
  savedQuizzes: string[]
  askedCourseIds: string[]

  // streak
  streakCurrent: number
  streakLongest: number
  streakFreezes: number
  lastStreakDate: number | null
  streakCountedToday: boolean
  streakAutoRepairsUsed: number
  streakAutoRepairMonth: string
  streakAutoRepaired: boolean

  // economy
  gems: number
  purchasedItems: string[]
  equippedCosmetic: string | null
  enabledCosmetics: string[]
  xpBoostActive: boolean
  pendingAwards: PendingAward[]

  // energy
  energy: number
  lastEnergyTick: number
  unlimitedEnergyUntil: number | null

  // unlocks
  unlockedAchievements: string[]
  unlockedCollectibles: string[]
  achievementCatalog: AchievementDef[]
  collectibleCatalog: CollectibleDef[]

  // subscription
  isPremium: boolean
  entitlement: Entitlement | null

  // sync
  outbox: OutboxEvent[]
  stateVersion: number
  lastHydratedAt: number | null
}

export function defaultState(): SaveState {
  return {
    userId: null,
    isGuest: true,
    email: null,
    emailVerified: false,
    providers: [],
    onboarded: false,
    displayName: 'Curious Mind',
    avatar: 'atom',
    level: 1,
    dailyGoal: 100,
    goals: [],
    interests: [],
    customInterests: [],
    soundEnabled: false,
    hapticsEnabled: true,
    theme: 'system',
    reminderEnabled: true,
    reminderMinutes: 1140,
    language: null,
    hasSeenEnergyIntro: false,
    hasSeenTrialOffer: false,
    lastLoginPromptAt: null,
    dailyChallengeCompletedKey: '',
    push: { streak: true, league: true, quests: true, digest: true },
    ageBracket: 'unknown',
    analyticsConsent: null,
    aiConsentVersion: null,
    dirtyPrefKeys: [],
    totalXP: 0,
    todayXP: 0,
    todayKey: '',
    completedLessons: [],
    courseProgress: {},
    skillMastery: {},
    skillAttemptCount: {},
    perfectLessons: 0,
    correctAnswers: 0,
    quizResults: [],
    savedQuizzes: [],
    askedCourseIds: [],
    streakCurrent: 0,
    streakLongest: 0,
    streakFreezes: 1,
    lastStreakDate: null,
    streakCountedToday: false,
    streakAutoRepairsUsed: 0,
    streakAutoRepairMonth: '',
    streakAutoRepaired: false,
    gems: 50,
    purchasedItems: [],
    equippedCosmetic: null,
    enabledCosmetics: [],
    xpBoostActive: false,
    pendingAwards: [],
    energy: MAX_ENERGY,
    lastEnergyTick: Date.now(),
    unlimitedEnergyUntil: null,
    unlockedAchievements: [],
    unlockedCollectibles: [],
    achievementCatalog: [],
    collectibleCatalog: [],
    isPremium: false,
    entitlement: null,
    outbox: [],
    stateVersion: 0,
    lastHydratedAt: null,
  }
}
