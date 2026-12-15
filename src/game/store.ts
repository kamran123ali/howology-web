// The learner's state and every rule that changes it. Ported from the iOS
// Persistence/AppStore.swift. Values here are optimistic: the server recomputes
// XP, gems, streak and unlocks, and its answer replaces these on each sync.

import type { MeState } from '@/api/types'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import {
  BASE_XP_PER_CORRECT, COSMETIC_GALAXY, COSMETIC_GOLD, DAILY_CHALLENGE_XP, GEM_BOOST_MINUTES,
  LOGIN_NUDGE_EVERY_DAYS, LOGIN_NUDGE_MIN_XP, MAX_ENERGY, STREAK_AUTO_REPAIRS_PER_MONTH, XP_PER_LEVEL,
  clampLevel, dayKey,
} from './constants'
import * as E from './energy'
import { defaultState, type OutboxEvent, type PendingAward, type QuizResult, type SaveState, type ThemePref } from './state'

const MAIN_QUEUE_CAP = 2000
const PENDING_AWARD_CAP = 200
const GOALS = ['curiosity', 'school', 'career', 'brain', 'kids']
const LANGUAGE_RE = /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8}){0,3}$/

export interface PurchaseEffects {
  energyRefilledTo?: number | null
  unlimitedEnergyMinutes?: number | null
  streakFreezes?: number | null
  xpBoostActive?: boolean | null
  cosmeticId?: string | null
}

export interface AttemptInput {
  questionId: string
  skillTag?: string
  correct: boolean
  timeMs: number
  hintsUsed: number
  difficulty: number
  skipped: boolean
  courseId?: string
  sessionKey?: string
  chosen?: string
  comboMultiplier: number
}

interface Actions {
  /** Bumps on sign-in/out so late responses for the old identity are dropped. */
  identityEpoch: number
  /** Called by the pref setters; wired to the debounced PUT /preferences. */
  onPrefsDirty: (() => void) | null

  onForeground(now?: number): void
  markDirty(...keys: string[]): void
  enqueue(type: string, payload: Record<string, unknown>, id?: string): void

  // identity
  markSignedIn(account: { userId?: string; email: string | null; displayName?: string | null }): void
  resetForNewIdentity(): void

  // preferences
  setLevel(level: number): void
  setDailyGoal(xp: number): void
  setGoals(goals: string[]): void
  setInterests(interests: string[], custom: string[]): void
  setDisplayName(name: string): void
  setSound(on: boolean): void
  setTheme(theme: ThemePref): void
  setReminder(enabled: boolean, minutes?: number): void
  setPush(push: Partial<SaveState['push']>): void
  markLoginPrompted(): void
  markEnergyIntroSeen(): void
  markTrialOffered(): void
  setAgeBracket(band: string): void
  setAnalyticsConsent(granted: boolean): void
  acceptAiDisclosure(version: string): void
  completeOnboarding(xp: number): void
  setCosmeticEnabled(id: string, on: boolean): void

  // energy
  spendEnergy(): boolean
  awardEnergy(n: number): void
  grantUnlimitedEnergy(minutes: number): void
  refillEnergy(): void

  // progress
  addXP(amount: number): number
  recordAttempt(input: AttemptInput): number
  completeLesson(lessonId: string, courseId: string, lessonIds: string[], xp: number): void
  recordQuizResult(result: QuizResult): void
  completeDailyChallenge(key: string): void
  registerAskedTopic(courseId: string): boolean
  toggleSavedQuiz(courseId: string): void
  removeSavedQuiz(courseId: string): void
  awardGems(amount: number, reason: string, quiz?: PendingAward['quiz']): void
  applyPurchase(itemId: string, kind: string, effects?: PurchaseEffects | null): void
  checkAchievements(): void

  apply(remote: MeState): void
}

export type GameStore = SaveState & Actions

/**
 * Lesson ids are only unique inside their course ("lesson1" appears in many),
 * so a finished lesson is remembered as course + lesson.
 */
export function lessonKey(courseId: string, lessonId: string): string {
  return `${courseId}::${lessonId}`
}

export function isLessonDone(s: Pick<SaveState, 'completedLessons'>, courseId: string, lessonId: string): boolean {
  return s.completedLessons.includes(lessonKey(courseId, lessonId))
}

function uuid(): string {
  return crypto.randomUUID()
}

function daysBetween(a: number, b: number): number {
  const start = (t: number) => {
    const d = new Date(t)
    return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  }
  return Math.round((start(b) - start(a)) / 86_400_000)
}

function toMs(iso: string | null | undefined): number | null {
  if (!iso) return null
  const t = Date.parse(iso)
  return Number.isFinite(t) ? t : null
}

function energyOf(s: SaveState): E.EnergyState {
  return { energy: s.energy, lastEnergyTick: s.lastEnergyTick, unlimitedEnergyUntil: s.unlimitedEnergyUntil }
}

export const useGame = create<GameStore>()(
  persist(
    (set, get) => ({
      ...defaultState(),
      identityEpoch: 0,
      onPrefsDirty: null,

      onForeground(now = Date.now()) {
        const s = get()
        const patch: Partial<SaveState> = { ...E.regenerate(energyOf(s), s.isPremium, now) }
        const today = dayKey(new Date(now))
        if (s.todayKey !== today) {
          Object.assign(patch, rollDaily(s, now), { todayKey: today, todayXP: 0, streakCountedToday: false })
        }
        set(patch)
      },

      markDirty(...keys) {
        const dirty = new Set(get().dirtyPrefKeys)
        keys.forEach((k) => dirty.add(k))
        set({ dirtyPrefKeys: [...dirty] })
        get().onPrefsDirty?.()
      },

      enqueue(type, payload, id) {
        const event: OutboxEvent = { id: id ?? uuid(), type, at: Date.now(), payload, attempts: 0 }
        let outbox = get().outbox
        // Only the latest energy reading is worth sending.
        if (type === 'energySnapshot') outbox = outbox.filter((e) => e.type !== 'energySnapshot')
        outbox = [...outbox, event]
        if (outbox.length > MAIN_QUEUE_CAP) outbox = outbox.slice(outbox.length - MAIN_QUEUE_CAP)
        set({ outbox })
      },

      markSignedIn({ userId, email, displayName }) {
        const s = get()
        set({
          isGuest: false,
          email,
          userId: userId ?? s.userId,
          displayName: displayName && s.displayName === 'Curious Mind' ? displayName : s.displayName,
        })
      },

      resetForNewIdentity() {
        const s = get()
        set({ ...defaultState(), theme: s.theme, identityEpoch: s.identityEpoch + 1 })
      },

      setLevel(level) {
        set({ level: clampLevel(level) })
        get().markDirty('level')
      },
      setDailyGoal(xp) {
        set({ dailyGoal: xp })
        get().markDirty('dailyGoalXp')
      },
      setGoals(goals) {
        set({ goals: goals.filter((g) => GOALS.includes(g)) })
        get().markDirty('goals')
      },
      setInterests(interests, custom) {
        set({ interests: [...interests].sort(), customInterests: custom })
        get().markDirty('interests', 'customInterests')
      },
      setDisplayName(name) {
        const trimmed = name.trim().slice(0, 40)
        if (!trimmed) return
        set({ displayName: trimmed })
        get().markDirty('displayName')
      },
      setSound(on) {
        set({ soundEnabled: on })
        get().markDirty('soundEnabled')
      },
      setTheme(theme) {
        set({ theme })
        get().markDirty('theme')
      },
      setReminder(enabled, minutes) {
        set({ reminderEnabled: enabled, reminderMinutes: minutes ?? get().reminderMinutes })
        get().markDirty('reminderEnabled', 'reminderMinutes')
      },
      setPush(push) {
        set({ push: { ...get().push, ...push } })
      },
      markLoginPrompted() {
        set({ lastLoginPromptAt: Date.now() })
        get().markDirty('lastLoginPromptAt')
      },
      markEnergyIntroSeen() {
        if (get().hasSeenEnergyIntro) return
        set({ hasSeenEnergyIntro: true })
        get().markDirty('hasSeenEnergyIntro')
      },
      markTrialOffered() {
        if (get().hasSeenTrialOffer) return
        set({ hasSeenTrialOffer: true })
        get().markDirty('hasSeenTrialOffer')
      },
      setAgeBracket(band) {
        // A known band is never downgraded back to unknown.
        if (band === 'unknown' && get().ageBracket !== 'unknown') return
        set({ ageBracket: band })
      },
      setAnalyticsConsent(granted) {
        set({ analyticsConsent: granted })
      },
      acceptAiDisclosure(version) {
        set({ aiConsentVersion: version })
      },
      completeOnboarding(xp) {
        set({ onboarded: true })
        get().enqueue('onboardingCompleted', { xp: Math.max(0, Math.min(100, Math.round(xp))) })
        get().onPrefsDirty?.()
      },
      setCosmeticEnabled(id, on) {
        const enabled = new Set(get().enabledCosmetics)
        if (on) enabled.add(id)
        else enabled.delete(id)
        set({ enabledCosmetics: [...enabled] })
      },

      spendEnergy() {
        const s = get()
        const now = Date.now()
        const r = E.spend(energyOf(s), s.isPremium, now)
        if (!r.spent) return true
        set(r.state)
        const payload: Record<string, unknown> = {
          energy: r.state.energy,
          tickAt: new Date(r.state.lastEnergyTick).toISOString(),
        }
        if (r.state.unlimitedEnergyUntil) payload.unlimitedUntil = new Date(r.state.unlimitedEnergyUntil).toISOString()
        get().enqueue('energySnapshot', payload)
        return r.hasEnergy
      },
      awardEnergy(n) {
        const s = get()
        set(E.award(energyOf(s), s.isPremium, Date.now(), n))
      },
      grantUnlimitedEnergy(minutes) {
        set(E.grantUnlimited(energyOf(get()), Date.now(), minutes))
      },
      refillEnergy() {
        set(E.refill(energyOf(get()), Date.now()))
      },

      addXP(amount) {
        if (amount <= 0) return 0
        const s = get()
        const gained = s.xpBoostActive ? amount * 2 : amount
        const todayXP = s.todayXP + gained
        const patch: Partial<SaveState> = { totalXP: s.totalXP + gained, todayXP }
        // The streak advances the first time today's XP reaches the daily goal.
        if (!s.streakCountedToday && todayXP >= s.dailyGoal) {
          const current = s.streakCurrent + 1
          Object.assign(patch, {
            streakCountedToday: true,
            streakCurrent: current,
            streakLongest: Math.max(s.streakLongest, current),
            lastStreakDate: Date.now(),
          })
        }
        set(patch)
        return gained
      },

      recordAttempt(input) {
        const difficulty = clampLevel(input.difficulty)
        const counted = input.correct && !input.skipped
        const xp = counted ? Math.floor(BASE_XP_PER_CORRECT * difficulty * input.comboMultiplier) : 0
        const skillTag = input.skillTag || 'general'
        const payload: Record<string, unknown> = {
          questionId: input.questionId,
          skillTag,
          correct: counted,
          timeMs: Math.max(0, Math.round(input.timeMs)),
          hintsUsed: Math.max(0, input.hintsUsed),
          difficulty,
          skipped: input.skipped,
        }
        if (input.courseId) payload.courseId = input.courseId
        if (input.sessionKey) payload.sessionKey = input.sessionKey
        if (input.chosen) payload.chosen = input.chosen
        if (xp > 0) payload.xp = xp
        get().enqueue('attempt', payload)

        if (!input.skipped) {
          const s = get()
          // Exponential moving average toward 1 (right) or 0 (wrong).
          const prev = s.skillMastery[skillTag] ?? 0
          const next = Math.max(0, Math.min(1, prev + 0.35 * ((counted ? 1 : 0) - prev)))
          set({
            skillMastery: { ...s.skillMastery, [skillTag]: next },
            skillAttemptCount: { ...s.skillAttemptCount, [skillTag]: (s.skillAttemptCount[skillTag] ?? 0) + 1 },
            correctAnswers: s.correctAnswers + (counted ? 1 : 0),
          })
          get().addXP(xp)
        }
        return xp
      },

      completeLesson(lessonId, courseId, lessonIds, xp) {
        const s = get()
        const key = lessonKey(courseId, lessonId)
        if (s.completedLessons.includes(key)) return
        const completed = [...s.completedLessons, key]
        const patch: Partial<SaveState> = { completedLessons: completed, xpBoostActive: false }
        if (lessonIds.length) {
          const done = lessonIds.filter((id) => completed.includes(lessonKey(courseId, id))).length
          patch.courseProgress = { ...s.courseProgress, [courseId]: done / lessonIds.length }
        }
        set(patch)
        get().enqueue('lessonCompleted', { courseId, lessonId, xp, perfect: false, score: 0 })
        get().checkAchievements()
      },

      recordQuizResult(result) {
        const s = get()
        set({
          quizResults: [...s.quizResults, result].slice(-100),
          perfectLessons: s.perfectLessons + (result.perfect ? 1 : 0),
        })
        get().awardGems(result.gems, 'quiz', {
          courseId: result.courseId, total: result.total, correct: result.correct, perfect: result.perfect,
        })
        get().checkAchievements()
      },

      completeDailyChallenge(key) {
        if (get().dailyChallengeCompletedKey === key) return
        set({ dailyChallengeCompletedKey: key })
        get().addXP(DAILY_CHALLENGE_XP)
        get().enqueue('dailyChallengeCompleted', { dayKey: key })
      },

      registerAskedTopic(courseId) {
        const s = get()
        if (s.askedCourseIds.includes(courseId)) return false
        set({ askedCourseIds: [...s.askedCourseIds, courseId] })
        get().enqueue('topicAsked', { courseId })
        get().checkAchievements()
        return true
      },

      toggleSavedQuiz(courseId) {
        const saved = get().savedQuizzes
        set({ savedQuizzes: saved.includes(courseId) ? saved.filter((c) => c !== courseId) : [...saved, courseId] })
      },
      removeSavedQuiz(courseId) {
        set({ savedQuizzes: get().savedQuizzes.filter((c) => c !== courseId) })
      },

      awardGems(amount, reason, quiz) {
        if (amount <= 0) return
        const s = get()
        const clientKey = quiz
          ? `quiz:${quiz.courseId}:${quiz.correct}/${quiz.total}:${Math.floor(Date.now() / 1000)}`
          : `${reason}:${uuid()}`
        set({
          gems: s.gems + amount,
          pendingAwards: [...s.pendingAwards, { clientKey, amount, reason, quiz }].slice(-PENDING_AWARD_CAP),
        })
      },

      applyPurchase(itemId, kind, effects) {
        const s = get()
        const now = Date.now()
        if (effects) {
          const patch: Partial<SaveState> = {}
          let energy = energyOf(s)
          if (typeof effects.energyRefilledTo === 'number') {
            energy = { ...energy, energy: Math.min(MAX_ENERGY, effects.energyRefilledTo), lastEnergyTick: now }
          }
          if (typeof effects.unlimitedEnergyMinutes === 'number' && effects.unlimitedEnergyMinutes > 0) {
            energy = E.grantUnlimited(energy, now, effects.unlimitedEnergyMinutes)
          }
          Object.assign(patch, energy)
          if (typeof effects.streakFreezes === 'number') patch.streakFreezes = effects.streakFreezes
          if (typeof effects.xpBoostActive === 'boolean') patch.xpBoostActive = effects.xpBoostActive
          if (effects.cosmeticId) {
            patch.purchasedItems = [...new Set([...s.purchasedItems, effects.cosmeticId])]
            patch.equippedCosmetic = effects.cosmeticId
          }
          set(patch)
          return
        }
        switch (kind) {
          case 'energyRefill':
            set(E.refill(energyOf(s), now))
            break
          case 'energyBoost':
            set(E.grantUnlimited(energyOf(s), now, GEM_BOOST_MINUTES))
            break
          case 'streakFreeze':
            set({ streakFreezes: s.streakFreezes + 1 })
            break
          case 'xpBoost':
            set({ xpBoostActive: true })
            break
          case 'cosmetic':
            set({ purchasedItems: [...new Set([...s.purchasedItems, itemId])], equippedCosmetic: itemId })
            break
        }
      },

      checkAchievements() {
        // A local guess so the unlock shows at once; the server confirms it.
        const s = get()
        const metric: Record<string, number> = {
          lessonsCompleted: s.completedLessons.length,
          perfectLessons: s.perfectLessons,
          totalXP: s.totalXP,
          streakDays: s.streakCurrent,
          correctAnswers: s.correctAnswers,
          topicsAsked: s.askedCourseIds.length,
        }
        const unlocked = new Set(s.unlockedAchievements)
        for (const a of s.achievementCatalog) {
          if ((metric[a.metric] ?? 0) >= a.goal) unlocked.add(a.id)
        }
        if (unlocked.size !== s.unlockedAchievements.length) set({ unlockedAchievements: [...unlocked] })
      },

      apply(remote) {
        const s = get()
        const dirty = new Set(s.dirtyPrefKeys)
        const p = remote.preferences
        const patch: Partial<SaveState> = {
          userId: remote.account.userId,
          isGuest: remote.account.isGuest,
          email: remote.account.email,
          emailVerified: remote.account.emailVerified,
          providers: remote.account.providers ?? [],
        }
        const clean = (k: string) => !dirty.has(k)

        if (clean('displayName') && p.displayName) patch.displayName = p.displayName
        if (clean('avatar') && p.avatar) patch.avatar = p.avatar
        if (clean('interests') && p.interests?.length) patch.interests = p.interests
        if (clean('customInterests') && p.customInterests?.length) patch.customInterests = p.customInterests
        if (clean('level') && p.level >= 1 && p.level <= 4) patch.level = p.level
        if (clean('dailyGoalXp') && [50, 100, 200, 500].includes(p.dailyGoalXp)) patch.dailyGoal = p.dailyGoalXp
        if (clean('goals') && p.goals) patch.goals = p.goals.filter((g) => GOALS.includes(g))
        if (clean('soundEnabled')) patch.soundEnabled = !!p.soundEnabled
        if (clean('hapticsEnabled')) patch.hapticsEnabled = !!p.hapticsEnabled
        if (clean('theme') && (p.theme === 'system' || p.theme === 'light' || p.theme === 'dark')) patch.theme = p.theme
        if (clean('reminderEnabled') && typeof p.reminderEnabled === 'boolean') patch.reminderEnabled = p.reminderEnabled
        if (clean('reminderMinutes') && typeof p.reminderMinutes === 'number') {
          patch.reminderMinutes = Math.max(0, Math.min(1439, p.reminderMinutes))
        }
        if (clean('language') && p.language && LANGUAGE_RE.test(p.language)) patch.language = p.language

        // One-way flags: only ever switched on.
        if (p.hasSeenEnergyIntro) patch.hasSeenEnergyIntro = true
        if (p.hasSeenTrialOffer) patch.hasSeenTrialOffer = true
        const remotePrompt = toMs(p.lastLoginPromptAt)
        if (clean('lastLoginPromptAt') && remotePrompt && remotePrompt > (s.lastLoginPromptAt ?? 0)) {
          patch.lastLoginPromptAt = remotePrompt
        }
        if ((p.dailyChallengeCompletedKey ?? '') > s.dailyChallengeCompletedKey) {
          patch.dailyChallengeCompletedKey = p.dailyChallengeCompletedKey ?? ''
        }
        if (p.push) patch.push = p.push
        if (p.onboarded) patch.onboarded = true
        if (p.ageBracket && p.ageBracket !== 'unknown') patch.ageBracket = p.ageBracket
        if (p.analyticsConsent === true) patch.analyticsConsent = true
        else if (p.analyticsConsent === false && s.analyticsConsent !== null) patch.analyticsConsent = false

        // Progress, streak, economy and unlocks: the server's word is final.
        const pr = remote.progress
        patch.totalXP = pr.totalXP
        if (pr.lessons) {
          patch.completedLessons = pr.lessons
            .filter((l) => l.status === 'done' || l.status === 'completed')
            .map((l) => lessonKey(l.courseId, l.lessonId))
        }
        patch.skillMastery = pr.skillMastery ?? {}
        patch.skillAttemptCount = pr.skillAttempts ?? {}
        patch.perfectLessons = pr.perfectLessons ?? s.perfectLessons
        patch.courseProgress = Object.fromEntries(
          Object.entries(pr.courseProgress ?? {}).map(([k, v]) => [k, Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0]),
        )

        patch.streakCurrent = remote.streak.current
        patch.streakLongest = remote.streak.longest
        patch.streakFreezes = remote.streak.freezes
        patch.lastStreakDate = toMs(remote.streak.lastDate)

        const pendingGems = s.pendingAwards.reduce((sum, a) => sum + a.amount, 0)
        patch.gems = remote.economy.gems + pendingGems
        patch.purchasedItems = [...new Set([...s.purchasedItems, ...(remote.economy.cosmetics ?? [])])]
        patch.equippedCosmetic = remote.economy.equippedCosmetic
        patch.xpBoostActive = remote.economy.xpBoostActive

        patch.unlockedAchievements = remote.unlocks.achievements ?? []
        patch.unlockedCollectibles = remote.unlocks.collectibles ?? []
        if (remote.unlocks.achievementCatalog?.length) patch.achievementCatalog = remote.unlocks.achievementCatalog
        if (remote.unlocks.collectibleCatalog?.length) patch.collectibleCatalog = remote.unlocks.collectibleCatalog

        const asked = [...s.askedCourseIds]
        for (const id of remote.askedCourseIds ?? []) if (!asked.includes(id)) asked.push(id)
        patch.askedCourseIds = asked

        // Energy moves forward only: take the server's reading when it is newer.
        if (remote.energy.value !== null && remote.energy.value !== undefined) {
          const remoteTick = toMs(remote.energy.tickAt) ?? -Infinity
          if (s.lastEnergyTick < remoteTick) {
            patch.energy = Math.max(0, Math.min(MAX_ENERGY, remote.energy.value))
            patch.lastEnergyTick = remoteTick
            patch.unlimitedEnergyUntil = toMs(remote.energy.unlimitedUntil)
          }
        }

        if (remote.entitlement) {
          patch.entitlement = remote.entitlement
          patch.isPremium = remote.entitlement.isPremium
        }
        patch.stateVersion = remote.stateVersion
        patch.lastHydratedAt = Date.now()
        set(patch)
      },
    }),
    {
      name: 'howology.save.v1',
      version: 2,
      // v1 stored bare lesson ids, which collide across courses; the next
      // /me/state load refills the list in the new form.
      migrate: (persisted, version) => {
        const state = persisted as SaveState
        if (version < 2) state.completedLessons = []
        return state as GameStore
      },
      partialize: ({ identityEpoch: _e, onPrefsDirty: _p, ...rest }) =>
        Object.fromEntries(Object.entries(rest).filter(([, v]) => typeof v !== 'function')) as unknown as GameStore,
    },
  ),
)

/** Day rollover: break or repair the streak for any days missed. */
function rollDaily(s: SaveState, now: number): Partial<SaveState> {
  if (!s.lastStreakDate) return {}
  const days = daysBetween(s.lastStreakDate, now)
  if (days < 2) return {}
  let remaining = days - 1
  const patch: Partial<SaveState> = {}

  if (s.isPremium) {
    const d = new Date(now)
    const monthKey = `${d.getFullYear()}-${d.getMonth() + 1}`
    const used = s.streakAutoRepairMonth === monthKey ? s.streakAutoRepairsUsed : 0
    const use = Math.min(STREAK_AUTO_REPAIRS_PER_MONTH - used, remaining)
    if (use > 0) {
      remaining -= use
      patch.streakAutoRepaired = true
    }
    patch.streakAutoRepairsUsed = used + Math.max(0, use)
    patch.streakAutoRepairMonth = monthKey
  }
  // Freezes cover the gap only if there are enough for all of it.
  if (remaining > 0 && s.streakFreezes >= remaining) {
    patch.streakFreezes = s.streakFreezes - remaining
    remaining = 0
  }
  if (remaining > 0) patch.streakCurrent = 0
  return patch
}

// ── Derived values ─────────────────────────────────────────────────────────

export function userLevel(totalXP: number): number {
  return Math.max(1, Math.floor(totalXP / XP_PER_LEVEL) + 1)
}

export function xpIntoLevel(totalXP: number): number {
  return totalXP % XP_PER_LEVEL
}

export function dailyGoalProgress(s: Pick<SaveState, 'todayXP' | 'dailyGoal'>): number {
  return Math.min(1, s.todayXP / Math.max(1, s.dailyGoal))
}

export function shouldPromptLogin(s: SaveState, now = Date.now()): boolean {
  if (!s.isGuest || !s.onboarded || s.totalXP < LOGIN_NUDGE_MIN_XP) return false
  return s.lastLoginPromptAt === null || now - s.lastLoginPromptAt > LOGIN_NUDGE_EVERY_DAYS * 86_400_000
}

export function activeLook(s: Pick<SaveState, 'purchasedItems' | 'enabledCosmetics'>): 'galaxy' | 'golden' | 'standard' {
  const on = (id: string) => s.purchasedItems.includes(id) && s.enabledCosmetics.includes(id)
  if (on(COSMETIC_GALAXY)) return 'galaxy'
  if (on(COSMETIC_GOLD)) return 'golden'
  return 'standard'
}

export function isCourseCompleted(s: Pick<SaveState, 'completedLessons' | 'courseProgress'>, courseId: string, lessonIds?: string[]): boolean {
  if (lessonIds?.length) return lessonIds.every((id) => s.completedLessons.includes(lessonKey(courseId, id)))
  return (s.courseProgress[courseId] ?? 0) >= 0.999
}

export { energyOf }
