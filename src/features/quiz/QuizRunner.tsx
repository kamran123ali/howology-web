// Plays a quiz from first question to the result screen. Used for course
// quizzes, the daily challenge, weak-skill practice and exam mode.
// Follows the iOS Features/Quiz/QuizView.swift and ResultView.swift.

import { useUI } from '@/app/ui'
import type { Course, Question } from '@/api/types'
import { CountUp } from '@/design/bits'
import { Button } from '@/design/Button'
import { Card } from '@/design/Card'
import { sfIcon } from '@/design/icons'
import { Pip } from '@/design/Pip'
import { ProgressBar } from '@/design/Progress'
import { Sheet } from '@/design/Sheet'
import { withAiConsent } from '@/features/ask/AIDisclosure'
import { dayKey, levelTitle } from '@/game/constants'
import { isStub, useContent } from '@/game/content'
import { formatCountdown, secondsToNext } from '@/game/energy'
import { canonicalDomain, domainColor, preferredDomains } from '@/game/interests'
import { QuizSession, type QuizKind } from '@/game/quizSession'
import type { QuizResult } from '@/game/state'
import { energyOf, isCourseCompleted, useGame } from '@/game/store'
import { flushOutbox, sendSignal } from '@/game/sync'
import { cn } from '@/lib/cn'
import { celebrate } from '@/lib/confetti'
import { playCue } from '@/lib/sound'
import { useNow } from '@/lib/useNow'
import { ChevronsDown, ChevronsUp, Flame, Gem, Share2, Star, X, Zap } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { toast } from 'sonner'
import { EnergyPill } from '@/app/StatusStrip'
import { QuestionView } from './QuestionView'
import { afterSync, tutorContext } from './tutorContext'
import { shareScore } from './scoreCard'

export interface QuizRunnerProps {
  course: Course
  kind?: QuizKind
  startLevel?: number
  questions?: Question[]
  /** Leave without finishing. */
  onExit: () => void
  /** Leave from the result screen. */
  onDone: () => void
  /** Start another course from "Explore next". */
  onExplore?: (course: Course) => void
}

export function QuizRunner({ course, kind = 'course', startLevel, questions, onExit, onDone, onExplore }: QuizRunnerProps) {
  const session = useMemo(
    () => new QuizSession(course, { kind, startLevel, questions }),
    // A new session only when a different quiz is asked for.
    [course.id, kind], // eslint-disable-line react-hooks/exhaustive-deps
  )
  const snap = useSyncExternalStore(session.subscribe, session.getSnapshot)
  const [confirmQuit, setConfirmQuit] = useState(false)
  const openEnergy = useUI((u) => u.openEnergy)
  const openTutor = useUI((u) => u.openTutor)
  const energy = useGame((s) => s.energy)
  const unlimitedUntil = useGame((s) => s.unlimitedEnergyUntil)
  const isPremium = useGame((s) => s.isPremium)

  // Leaving the page mid-quiz still reports what was answered.
  useEffect(() => () => session.abandon(), [session])

  // The moment a run pauses for energy, show the options; resume when it's back.
  const wasPaused = useRef(false)
  useEffect(() => {
    if (snap.pausedForEnergy && !wasPaused.current) openEnergy('out')
    wasPaused.current = snap.pausedForEnergy
  }, [snap.pausedForEnergy, openEnergy])
  useEffect(() => {
    if (snap.pausedForEnergy && session.canContinue()) session.resume()
  }, [snap.pausedForEnergy, energy, unlimitedUntil, isPremium, session])

  useEffect(() => {
    if (!snap.finished || !snap.result) return
    if (kind === 'daily' && snap.outcome === 'completed') useGame.getState().completeDailyChallenge(dayKey())
    const accuracy = snap.result.total ? snap.result.correct / snap.result.total : 0
    if (accuracy >= 0.6) {
      celebrate(snap.result.perfect ? 'big' : 'small')
      playCue('complete')
    }
  }, [snap.finished, snap.result, snap.outcome, kind])

  if (snap.finished && snap.result) {
    return <ResultView course={course} result={snap.result} onDone={onDone} onExplore={onExplore} />
  }

  function quit() {
    if (snap.answered === 0) onExit()
    else setConfirmQuit(true)
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-20 bg-bg/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-[720px] items-center gap-3 px-4">
          <button onClick={quit} aria-label="Quit quiz" className="grid size-10 shrink-0 place-items-center rounded-full text-ink-2 hover:bg-surface">
            <X className="size-6" strokeWidth={2.8} />
          </button>
          <ProgressBar value={snap.progress} className="flex-1" label={`Question ${Math.min(snap.answered + 1, snap.total)} of ${snap.total}`} />
          <AnimatePresence>
            {snap.combo >= 2 && (
              <motion.span
                key={snap.combo}
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ opacity: 0 }}
                className="flex shrink-0 items-center gap-1 rounded-full bg-coral-tint px-2.5 py-1 text-caption font-black text-coral-deep dark:text-coral"
                aria-label={`${snap.combo} in a row`}
              >
                <Flame className="size-4" fill="currentColor" strokeWidth={0} /> {snap.combo}
              </motion.span>
            )}
          </AnimatePresence>
          <EnergyPill />
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[720px] flex-1 flex-col px-4 pt-3 pb-8">
        {snap.pausedForEnergy ? (
          <EnergyPause answered={snap.answered} total={snap.total} onOptions={() => openEnergy('out')} onFinish={() => session.finishEarly()} />
        ) : snap.current ? (
          <>
            <div className="mb-4 flex flex-wrap items-center gap-2 text-caption font-extrabold text-ink-2">
              <span className="rounded-full bg-surface px-2.5 py-1 shadow-soft">
                {snap.calibrating ? 'Calibrating…' : levelTitle(snap.difficulty)}
              </span>
              <span className="tabular flex items-center gap-1 text-primary-text"><Zap className="size-3.5" fill="currentColor" strokeWidth={0} /> <CountUp value={snap.xpEarned} /> XP</span>
              <span className="ml-auto flex gap-1.5">
                <button onClick={() => session.bumpEasier()} disabled={snap.difficulty <= 1} className="flex h-8 items-center gap-1 rounded-full bg-surface px-2.5 shadow-soft disabled:opacity-40">
                  <ChevronsDown className="size-4" /> Too hard
                </button>
                <button onClick={() => session.bumpHarder()} disabled={snap.difficulty >= 4} className="flex h-8 items-center gap-1 rounded-full bg-surface px-2.5 shadow-soft disabled:opacity-40">
                  <ChevronsUp className="size-4" /> Too easy
                </button>
              </span>
            </div>
            <AnimatePresence mode="wait">
              <motion.div
                key={snap.turn}
                initial={{ opacity: 0, x: 32 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -32 }}
                transition={{ type: 'spring', stiffness: 380, damping: 34 }}
              >
                <QuestionView
                  question={snap.current}
                  onDone={(r) => session.submit(r)}
                  onExplain={(chosen) => {
                    const q = snap.current!
                    // After a wrong answer, post the quiz's earlier answers (otherwise
                    // queued until the quiz ends) so the learner summary the tutor
                    // reads is current; this answer itself travels in the context.
                    const synced = chosen ? flushOutbox() : Promise.resolve()
                    withAiConsent(() => {
                      session.tutorOpens++
                      // The course title is the topic the learner's mix-ups are filed under.
                      void afterSync(synced, () => openTutor({ topic: course.title, question: tutorContext(q, chosen) }))
                    })
                  }}
                />
              </motion.div>
            </AnimatePresence>
          </>
        ) : (
          <div className="grid flex-1 place-items-center text-ink-2">Wrapping up…</div>
        )}
      </main>

      <Sheet open={confirmQuit} onOpenChange={setConfirmQuit} title="Quit this quiz?" description="What you've answered so far is counted, but you won't get the finishing bonus." size="sm">
        <div className="mt-5 flex flex-col gap-2.5">
          <Button size="lg" full onClick={() => setConfirmQuit(false)}>Keep going</Button>
          <Button size="lg" full variant="soft" onClick={onExit}>Quit</Button>
        </div>
      </Sheet>
    </div>
  )
}

function EnergyPause({ answered, total, onOptions, onFinish }: { answered: number; total: number; onOptions: () => void; onFinish: () => void }) {
  const s = useGame()
  const now = useNow(1000)
  const next = secondsToNext(energyOf(s), s.isPremium, now)
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
      <Pip size={120} mood="sad" />
      <h2 className="text-h1">Out of energy</h2>
      <p className="max-w-[36ch] text-ink-2">You're {answered} of {total} through. We've saved your place.</p>
      {next !== null && <p className="tabular font-black">Next question in {formatCountdown(next)}</p>}
      <div className="flex w-full max-w-sm flex-col gap-2.5">
        <Button size="lg" full onClick={onOptions}>See my options</Button>
        <Button size="lg" full variant="soft" onClick={onFinish}>Finish here</Button>
      </div>
    </div>
  )
}

/** One-time Plus offer after a first finished quiz, as in the app. */
function offerPlusOnce() {
  const g = useGame.getState()
  if (g.isPremium || g.hasSeenTrialOffer || !g.completedLessons.length) return
  g.markTrialOffered()
  setTimeout(() => {
    if (!useUI.getState().paywall) useUI.getState().openPaywall('perfectRun')
  }, 1400)
}

function ResultView({ course, result, onDone, onExplore }: { course: Course; result: QuizResult; onDone: () => void; onExplore?: (c: Course) => void }) {
  const streak = useGame((s) => s.streakCurrent)
  const accuracy = result.total ? result.correct / result.total : 0
  const [rating, setRating] = useState(0)
  const [sharing, setSharing] = useState(false)

  useEffect(() => offerPlusOnce(), [])

  function rate(stars: number) {
    setRating(stars)
    useGame.getState().enqueue('contentRated', { courseId: course.id, rating: stars })
    sendSignal(stars >= 4 ? 'ratedUp' : 'ratedDown', course.id)
  }

  async function share() {
    setSharing(true)
    const outcome = await shareScore(result, streak)
    setSharing(false)
    if (outcome === 'downloaded') toast.success('Score card saved to your downloads')
    if (outcome === 'failed') toast.error("Couldn't make the score card on this browser.")
  }

  const stats = [
    { label: 'XP earned', value: `+${result.xpEarned}`, icon: Zap, color: 'var(--c-yellow-deep)' },
    { label: 'Correct', value: `${result.correct}/${result.total}`, icon: Star, color: 'var(--c-primary-text)' },
    { label: 'Gems', value: `+${result.gems}`, icon: Gem, color: 'var(--c-secondary)' },
  ]

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[560px] flex-col gap-5 px-4 py-8">
      <div className="flex flex-col items-center gap-2 text-center">
        <Pip size={128} mood={accuracy >= 0.6 ? 'celebrate' : 'thumbsUp'} />
        <h1 className="text-h1">{result.perfect ? 'Perfect score!' : 'Quiz complete!'}</h1>
        <p className="text-ink-2">{course.title}</p>
      </div>

      <Card className="p-5">
        <p className="tabular text-center text-[4rem] leading-none font-black text-primary-text">{Math.round(accuracy * 100)}%</p>
        <p className="mt-1 text-center text-caption font-bold text-ink-2">accuracy{result.maxCombo >= 2 ? `, best run of ${result.maxCombo} in a row` : ''}</p>
        <div className="mt-5 grid grid-cols-3 gap-2">
          {stats.map((s) => (
            <div key={s.label} className="rounded-button bg-surface-alt p-3 text-center">
              <s.icon className="mx-auto size-5" style={{ color: s.color }} strokeWidth={2.6} />
              <p className="tabular mt-1 text-[1.125rem] font-black">{s.value}</p>
              <p className="text-[0.6875rem] font-bold text-ink-2">{s.label}</p>
            </div>
          ))}
        </div>
        {streak > 0 && (
          <p className="mt-4 flex items-center justify-center gap-1.5 font-extrabold text-coral-deep dark:text-coral">
            <Flame className="size-5" fill="currentColor" strokeWidth={0} /> {streak} day streak
          </p>
        )}
      </Card>

      {course.source === 'ai' && (
        <Card className="flex flex-col items-center gap-2 p-4">
          <p className="font-extrabold">How was this topic?</p>
          <div className="flex gap-1.5" role="radiogroup" aria-label="Rate this topic">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} role="radio" aria-checked={rating === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} onClick={() => rate(n)} className="p-1">
                <Star className={cn('size-8', n <= rating ? 'text-yellow' : 'text-stroke')} fill="currentColor" strokeWidth={0} />
              </button>
            ))}
          </div>
        </Card>
      )}

      {onExplore && <ExploreNext course={course} onExplore={onExplore} />}

      <div className="mt-auto flex flex-col gap-2.5">
        <Button size="lg" full onClick={onDone}>Continue</Button>
        <Button size="lg" full variant="ghost" loading={sharing} icon={<Share2 className="size-5" />} onClick={share}>Share score card</Button>
      </div>
    </div>
  )
}

function ExploreNext({ course, onExplore }: { course: Course; onExplore: (c: Course) => void }) {
  const courses = useContent((s) => s.courses)
  const [opening, setOpening] = useState<string | null>(null)
  const picks = useMemo(() => {
    const g = useGame.getState()
    const pool = Object.values(courses).filter((c) => c.id !== course.id && !isCourseCompleted(g, c.id, (c.lessons ?? []).map((l) => l.id)))
    const same = pool.filter((c) => canonicalDomain(c.domain) === canonicalDomain(course.domain)).slice(0, 6)
    const liked = preferredDomains(g.interests, g.customInterests)
    const others = pool.filter((c) => !same.includes(c) && liked.includes(canonicalDomain(c.domain))).slice(0, 4)
    const ordered = [...same, ...others]
    // Courses already carrying their questions come first: they open at once.
    ordered.sort((a, b) => Number(!!b.quiz?.length) - Number(!!a.quiz?.length))
    return ordered.slice(0, 4)
  }, [courses, course])
  if (!picks.length) return null

  async function open(c: Course) {
    setOpening(c.id)
    try {
      const full = isStub(c) ? await useContent.getState().hydrate(c.id) : c
      if (full && !isStub(full)) onExplore(full)
      else toast.error('That topic could not be loaded. Check your connection and try again.')
    } catch {
      toast.error('That topic could not be loaded. Check your connection and try again.')
    } finally {
      setOpening(null)
    }
  }

  return (
    <section>
      <h2 className="mb-2.5 text-h3">Explore next</h2>
      <ul className="grid gap-2.5 sm:grid-cols-2">
        {picks.map((c) => {
          const Icon = sfIcon(c.iconName)
          const color = domainColor(c.domain)
          return (
            <li key={c.id}>
              <button onClick={() => open(c)} disabled={!!opening} className="flex w-full items-center gap-3 rounded-button bg-surface p-3 text-left shadow-soft transition-transform hover:-translate-y-0.5 disabled:opacity-60">
                <span className="grid size-10 shrink-0 place-items-center rounded-full" style={{ background: `color-mix(in srgb, ${color} 15%, transparent)`, color }}>
                  <Icon className="size-5" strokeWidth={2.4} />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-[0.9375rem] font-extrabold">{c.title}</span>
                  <span className="block text-caption text-ink-2">{opening === c.id ? 'Opening…' : c.domain}</span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
