// One run through a quiz: adaptive difficulty, combos, energy, XP.
// Ported from the iOS Features/Quiz/QuizSession.swift.

import { api, AI_TIMEOUT_MS } from '@/api/client'
import type { Course, Question } from '@/api/types'
import { ENERGY_COMBO_REWARD, ENERGY_COMBO_RUN, ENERGY_PERFECT_REWARD, PERFECT_BONUS_XP, clampLevel } from './constants'
import { canAfford } from './energy'
import { shuffled } from './grading'
import type { QuizResult } from './state'
import { energyOf, useGame } from './store'
import { flushOutbox, refreshWallet } from './sync'

export type QuizKind = 'course' | 'weakSkills' | 'daily'
export type QuizOutcome = 'completed' | 'endedEarly' | 'abandoned'

export interface SubmitInput {
  correct: boolean
  skipped: boolean
  timeMs: number
  hintsUsed: number
  chosen: string
}

export interface QuizSnapshot {
  current: Question | null
  /** Changes whenever a different question is shown, even if it has the same id. */
  turn: number
  total: number
  answered: number
  correct: number
  combo: number
  maxCombo: number
  xpEarned: number
  difficulty: number
  calibrating: boolean
  progress: number
  pausedForEnergy: boolean
  finished: boolean
  result: QuizResult | null
  outcome: QuizOutcome | null
  lastXp: number
  energyRewarded: number
}

const diff = (q: Question) => clampLevel(q.difficulty ?? 2)

/** Next difficulty from the last three answers. Exported for tests. */
export function nextLevel(current: number, rollingAccuracy: number, hintsUsed: number): number {
  let lvl = current
  if (rollingAccuracy >= 0.85 && hintsUsed === 0) lvl += 1
  else if (rollingAccuracy < 0.5) lvl -= 1
  return clampLevel(lvl)
}

/** XP for a correct answer: 10 x difficulty, +25% per step of the combo. */
export function comboMultiplier(combo: number): number {
  return 1 + Math.max(0, combo - 1) * 0.25
}

/** Take the question closest to the target difficulty out of the pool. Exported for tests. */
export function pickFromPool(pool: Question[], target: number): { picked: Question | null; rest: Question[]; outOfWindow: boolean } {
  if (!pool.length) return { picked: null, rest: [], outOfWindow: true }
  const inWindow = pool.filter((q) => Math.abs(diff(q) - target) <= 1)
  const candidates = inWindow.length ? inWindow : pool
  let best = candidates[0]
  for (const q of candidates) if (Math.abs(diff(q) - target) < Math.abs(diff(best) - target)) best = q
  return { picked: best, rest: pool.filter((q) => q !== best), outOfWindow: inWindow.length === 0 }
}

export class QuizSession {
  readonly course: Course
  readonly kind: QuizKind
  readonly sessionKey = crypto.randomUUID()
  readonly startedAt = Date.now()
  readonly startLevel: number

  private pool: Question[]
  private asked: Question[] = []
  private current: Question | null = null
  private turn = 0
  private total: number
  private skippedCount = 0
  private correctCount = 0
  private combo = 0
  private maxCombo = 0
  private xpEarned = 0
  private totalTimeMs = 0
  private totalHints = 0
  private recent: boolean[] = []
  private difficulty: number
  private easierTaps = 0
  private harderTaps = 0
  private energyPauses = 0
  private paused = false
  private finished = false
  private reported = false
  private refilled = false
  private result: QuizResult | null = null
  private outcome: QuizOutcome | null = null
  private lastXp = 0
  private energyRewarded = 0
  tutorOpens = 0

  private listeners = new Set<() => void>()
  private snapshot: QuizSnapshot

  constructor(course: Course, opts: { kind?: QuizKind; startLevel?: number; questions?: Question[] } = {}) {
    this.course = course
    this.kind = opts.kind ?? 'course'
    this.startLevel = clampLevel(opts.startLevel ?? useGame.getState().level)
    this.difficulty = this.startLevel
    const questions = opts.questions ?? course.quiz ?? []
    this.pool = shuffled(questions)
    this.total = questions.length
    this.pickNext()
    this.snapshot = this.build()
  }

  subscribe = (fn: () => void) => {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }
  getSnapshot = () => this.snapshot

  private emit() {
    this.snapshot = this.build()
    this.listeners.forEach((fn) => fn())
  }

  private get answeredCount() {
    return this.asked.length - this.skippedCount
  }
  private get effectiveTotal() {
    return Math.max(0, this.total - this.skippedCount)
  }

  private build(): QuizSnapshot {
    return {
      current: this.current,
      turn: this.turn,
      total: this.effectiveTotal,
      answered: this.answeredCount,
      correct: this.correctCount,
      combo: this.combo,
      maxCombo: this.maxCombo,
      xpEarned: this.xpEarned,
      difficulty: this.difficulty,
      calibrating: this.asked.length < 2,
      progress: this.effectiveTotal ? this.answeredCount / this.effectiveTotal : 0,
      pausedForEnergy: this.paused,
      finished: this.finished,
      result: this.result,
      outcome: this.outcome,
      lastXp: this.lastXp,
      energyRewarded: this.energyRewarded,
    }
  }

  private pickNext() {
    const { picked, rest, outOfWindow } = pickFromPool(this.pool, this.difficulty)
    this.current = picked
    this.pool = rest
    this.turn++
    if (outOfWindow) void this.refillIfNeeded()
  }

  /** Once per session, ask for a few fresh questions at the level the learner has reached. */
  private async refillIfNeeded() {
    if (this.refilled || this.kind !== 'course') return
    if (!useGame.getState().aiConsentVersion) return
    this.refilled = true
    try {
      const res = await api.post<{ quiz: Question[] }>(
        'ai/quiz',
        { topic: this.course.title, level: this.difficulty, count: 5 },
        { timeoutMs: AI_TIMEOUT_MS },
      )
      if (this.finished) return
      const known = new Set([...this.asked, ...this.pool, ...(this.current ? [this.current] : [])].map((q) => q.id))
      const fresh = (res.quiz ?? []).filter((q) => q?.id && !known.has(q.id))
      if (!fresh.length) return
      this.pool.push(...fresh)
      this.total += fresh.length
      if (!this.current) this.pickNext()
      this.emit()
    } catch {
      // The quiz carries on with the questions it has.
    }
  }

  private adjust(delta: number) {
    if (!this.current || this.finished) return
    this.difficulty = clampLevel(this.difficulty + delta)
    this.pool.push(this.current)
    this.pickNext()
    this.emit()
  }
  /** "Too hard": swap this question for an easier one. */
  bumpEasier() {
    this.easierTaps++
    this.adjust(-1)
  }
  /** "Too easy": swap this question for a harder one. */
  bumpHarder() {
    this.harderTaps++
    this.adjust(1)
  }

  /** Whether the learner can start another attempt right now. */
  canContinue(): boolean {
    const g = useGame.getState()
    return canAfford(energyOf(g), g.isPremium, Date.now(), 1)
  }

  submit(input: SubmitInput) {
    const q = this.current
    if (!q || this.paused || this.finished) return
    const g = useGame.getState()
    this.asked.push(q)
    this.totalTimeMs += Math.max(0, input.timeMs)
    this.lastXp = 0
    this.energyRewarded = 0

    const base = {
      questionId: q.id, skillTag: q.skillTag, timeMs: input.timeMs, difficulty: diff(q),
      courseId: this.course.id, sessionKey: this.sessionKey,
    }

    if (input.skipped) {
      this.skippedCount++
      g.recordAttempt({ ...base, correct: false, skipped: true, hintsUsed: 0, comboMultiplier: 1 })
      if (this.pool.length) this.pickNext()
      else this.finish('completed')
      this.emit()
      return
    }

    this.totalHints += input.hintsUsed
    this.recent = [...this.recent, input.correct].slice(-3)
    if (!g.hasSeenEnergyIntro && !g.isPremium) g.markEnergyIntroSeen()
    const hadEnergy = g.spendEnergy()

    if (input.correct) {
      this.correctCount++
      this.combo++
      this.maxCombo = Math.max(this.maxCombo, this.combo)
      if (this.combo % ENERGY_COMBO_RUN === 0) {
        g.awardEnergy(ENERGY_COMBO_REWARD)
        this.energyRewarded = ENERGY_COMBO_REWARD
      }
    } else {
      this.combo = 0
    }

    const xp = g.recordAttempt({
      ...base,
      correct: input.correct,
      skipped: false,
      hintsUsed: input.hintsUsed,
      chosen: input.chosen,
      comboMultiplier: comboMultiplier(this.combo),
    })
    this.xpEarned += xp
    this.lastXp = xp

    const accuracy = this.recent.filter(Boolean).length / Math.max(1, this.recent.length)
    this.difficulty = nextLevel(this.difficulty, accuracy, input.hintsUsed)

    if (!this.pool.length) this.finish('completed')
    else if (!hadEnergy) {
      this.paused = true
      this.energyPauses++
      this.current = null
    } else this.pickNext()
    this.emit()
  }

  /** Pick up again after energy came back. */
  resume() {
    if (!this.paused || !this.canContinue()) return
    this.paused = false
    this.pickNext()
    this.emit()
  }

  finishEarly() {
    if (this.finished) return
    this.finish('endedEarly')
    this.emit()
  }

  /** Leaving mid-quiz: report what was done so far. */
  abandon() {
    if (this.finished || this.reported || this.answeredCount === 0) return
    this.report('abandoned')
    void flushOutbox()
  }

  private finish(outcome: QuizOutcome) {
    const g = useGame.getState()
    const total = this.effectiveTotal
    const perfect = outcome === 'completed' && total > 0 && this.correctCount === total
    if (perfect) {
      // The server pays this bonus itself from the session report.
      this.xpEarned += PERFECT_BONUS_XP
      g.addXP(PERFECT_BONUS_XP)
      g.awardEnergy(ENERGY_PERFECT_REWARD)
    }
    const gems = Math.max(2, this.correctCount * 2) + (perfect ? 10 : 0)
    this.result = {
      courseId: this.course.id,
      courseTitle: this.course.title,
      domain: this.course.domain,
      total,
      correct: this.correctCount,
      xpEarned: this.xpEarned,
      maxCombo: this.maxCombo,
      perfect,
      level: this.difficulty,
      date: Date.now(),
      gems,
    }
    this.finished = true
    this.paused = false
    this.current = null
    this.outcome = outcome
    g.recordQuizResult(this.result)
    g.removeSavedQuiz(this.course.id)
    this.report(outcome)
    void flushOutbox().then(() => refreshWallet())
  }

  private report(outcome: QuizOutcome) {
    if (this.reported) return
    this.reported = true
    useGame.getState().enqueue(
      'quizSession',
      {
        courseId: this.course.id,
        kind: this.kind,
        outcome,
        total: this.effectiveTotal,
        asked: this.answeredCount,
        correct: this.correctCount,
        xpEarned: this.xpEarned,
        maxCombo: this.maxCombo,
        hintsUsed: this.totalHints,
        startLevel: this.startLevel,
        endLevel: this.difficulty,
        durationMs: this.totalTimeMs,
        easierTaps: this.easierTaps,
        harderTaps: this.harderTaps,
        tutorOpens: this.tutorOpens,
        energyPauses: this.energyPauses,
        startedAt: new Date(this.startedAt).toISOString(),
      },
      this.sessionKey,
    )
  }
}
