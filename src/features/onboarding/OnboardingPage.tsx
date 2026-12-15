// First-run flow, in the app's order: welcome, age, analytics consent,
// interests, three placement questions, then the path reveal and daily goal.
// Mirrors the iOS Features/Onboarding/OnboardingFlow.swift.

import { useBoot } from '@/app/boot'
import { useUI } from '@/app/ui'
import { api, AI_TIMEOUT_MS } from '@/api/client'
import type { Course, PathPlanDTO, Question } from '@/api/types'
import { Button } from '@/design/Button'
import { Card } from '@/design/Card'
import { sfIcon } from '@/design/icons'
import { Pip } from '@/design/Pip'
import { ProgressBar } from '@/design/Progress'
import { QuestionView } from '@/features/quiz/QuestionView'
import { BASE_XP_PER_CORRECT, DAILY_GOALS, clampLevel, levelTitle } from '@/game/constants'
import { useContent } from '@/game/content'
import { domainColor } from '@/game/interests'
import { usePath } from '@/game/path'
import { useGame } from '@/game/store'
import { flushOutbox, pushPreferencesNow } from '@/game/sync'
import { cn } from '@/lib/cn'
import { celebrate } from '@/lib/confetti'
import { playCue } from '@/lib/sound'
import { Check, ChevronLeft, Circle, CircleCheck, Sparkles } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { AgeStep, ConsentStep, canConsentToAnalytics } from './AgeGate'
import { InterestPicker } from './InterestPicker'

type Beat = 'welcome' | 'age' | 'consent' | 'interests' | 'tryOne' | 'reveal'

interface Bootstrap {
  firstCourse?: Course | null
  placementQuestions?: Question[]
  plan?: PathPlanDTO | null
}

interface PlacementAnswer {
  questionId: string
  difficulty: number
  correct: boolean
}

/** Starting level from the placement answers; harder questions weigh more. */
export function placementLevel(answers: PlacementAnswer[]): number {
  let earned = 0
  let possible = 0
  for (const a of answers) {
    const w = clampLevel(a.difficulty)
    possible += w
    if (a.correct) earned += w
  }
  if (!possible) return 1
  return clampLevel(1 + Math.round(3 * (earned / possible)))
}

export function OnboardingPage() {
  const navigate = useNavigate()
  const openAuth = useUI((u) => u.openAuth)
  const ageBracket = useGame((s) => s.ageBracket)
  const analyticsConsent = useGame((s) => s.analyticsConsent)
  const [beat, setBeat] = useState<Beat>('welcome')
  const [interests, setInterests] = useState<string[]>([])
  const [custom, setCustom] = useState<string[]>([])
  const [boot, setBoot] = useState<Bootstrap | null>(null)
  const [bootFailed, setBootFailed] = useState(false)
  const [index, setIndex] = useState(0)
  const [answers, setAnswers] = useState<PlacementAnswer[]>([])
  const [earnedXP, setEarnedXP] = useState(0)
  const [level, setLevel] = useState(1)
  const [goal, setGoal] = useState(100)
  const [starting, setStarting] = useState(false)
  const requestId = useRef(0)
  const finishing = useRef(false)
  const onboarded = useGame((s) => s.onboarded)

  // Already set up (a returning learner, or one who just signed in from the
  // welcome screen): there is nothing to do here. "Start learning" picks its
  // own destination, so it is left alone.
  useEffect(() => {
    if (onboarded && !finishing.current) navigate('/', { replace: true })
  }, [onboarded, navigate])

  const questions = (boot?.placementQuestions ?? []).slice(0, 3)
  const hasPicks = interests.length + custom.length > 0

  // Ask the server for a first course and placement questions as soon as the
  // picks settle, so they are usually ready by the time "Continue" is pressed.
  useEffect(() => {
    if (!hasPicks) return
    const id = ++requestId.current
    setBootFailed(false)
    const timer = setTimeout(() => {
      let timezone: string | undefined
      try {
        timezone = Intl.DateTimeFormat().resolvedOptions().timeZone
      } catch { /* optional */ }
      api
        .post<Bootstrap>('onboarding/bootstrap', { interests: [...interests].sort(), customInterests: custom, timezone }, { timeoutMs: AI_TIMEOUT_MS })
        .then((res) => {
          if (id !== requestId.current) return
          if (res.firstCourse) useContent.getState().add(res.firstCourse)
          setBoot(res)
        })
        .catch(() => id === requestId.current && setBootFailed(true))
    }, 600)
    return () => clearTimeout(timer)
  }, [interests, custom, hasPicks])

  function afterWelcome() {
    if (ageBracket === 'unknown') setBeat('age')
    else afterAge()
  }
  function afterAge() {
    const band = useGame.getState().ageBracket
    if (canConsentToAnalytics(band) && analyticsConsent === null) setBeat('consent')
    else setBeat('interests')
  }

  // With no questions to ask (server unreachable or nothing suitable), go
  // straight to the reveal instead of leaving the learner waiting.
  useEffect(() => {
    if (beat !== 'tryOne') return
    if (boot && questions.length === 0) setBeat('reveal')
    if (bootFailed) setBeat('reveal')
  }, [beat, boot, bootFailed, questions.length])

  function answer(q: Question, correct: boolean, skipped: boolean) {
    const next = skipped ? answers : [...answers, { questionId: q.id, difficulty: q.difficulty ?? 2, correct }]
    setAnswers(next)
    if (correct && !skipped) setEarnedXP((x) => x + BASE_XP_PER_CORRECT)
    if (index + 1 < questions.length) {
      setIndex(index + 1)
      return
    }
    const local = placementLevel(next)
    setLevel(local)
    setBeat('reveal')
    if (next.length && next.every((a) => a.correct)) {
      celebrate('big')
      playCue('complete')
    }
    if (next.length) {
      api
        .post<{ recommendedLevel: number }>('placement', { answers: next })
        .then((res) => res?.recommendedLevel && setLevel(clampLevel(res.recommendedLevel)))
        .catch(() => {})
    }
  }

  async function start() {
    setStarting(true)
    finishing.current = true
    const g = useGame.getState()
    g.setInterests(interests, custom)
    g.setLevel(level)
    g.setDailyGoal(goal)
    if (earnedXP > 0) g.addXP(earnedXP)
    if (boot?.plan?.nodes) usePath.getState().adopt(boot.plan)
    g.completeOnboarding(earnedXP)
    void pushPreferencesNow().catch(() => {})
    void flushOutbox()
    void usePath.getState().refresh().catch(() => {})
    const first = boot?.firstCourse
    if (first?.id) navigate(`/course/${encodeURIComponent(first.id)}/session`, { replace: true })
    else navigate('/', { replace: true })
  }

  const progress =
    beat === 'welcome' ? 0.15 : beat === 'age' ? 0.25 : beat === 'consent' ? 0.3 : beat === 'interests' ? 0.4
      : beat === 'tryOne' ? 0.4 + 0.4 * (questions.length ? index / questions.length : 0) : 1
  const canGoBack = beat === 'age' || beat === 'interests' || beat === 'reveal'
  const back = () => setBeat(beat === 'reveal' ? 'interests' : 'welcome')

  const correctCount = answers.filter((a) => a.correct).length

  return (
    <div className="scene flex min-h-dvh flex-col">
      <header className="mx-auto flex h-16 w-full max-w-[720px] items-center gap-3 px-5">
        <button
          onClick={back}
          aria-label="Back"
          className={cn('grid size-10 place-items-center rounded-full text-ink-2 hover:bg-surface', !canGoBack && 'invisible')}
        >
          <ChevronLeft className="size-6" strokeWidth={2.8} />
        </button>
        <ProgressBar value={progress} className="h-2.5 flex-1" label="Setup progress" />
        <span className={cn('tabular w-16 text-right text-caption font-black text-primary-text', beat !== 'tryOne' && 'invisible')}>+{earnedXP} XP</span>
      </header>

      <main className="mx-auto flex w-full max-w-[720px] flex-1 flex-col px-5 pb-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={beat === 'tryOne' ? `try-${index}` : beat}
            className="flex flex-1 flex-col"
            initial={{ opacity: 0, x: 28 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -28 }}
            transition={{ type: 'spring', stiffness: 380, damping: 34 }}
          >
            {beat === 'welcome' && (
              <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
                <Pip size={168} mood="wave" />
                <div>
                  <h1 className="text-[2.5rem] leading-tight font-black">Hi, I'm Pip!</h1>
                  <p className="mx-auto mt-2 max-w-[38ch] text-[1.0625rem] text-ink-2">
                    Welcome to Howology. Learn how anything works. Tell me what you're curious about and we'll start right away.
                  </p>
                </div>
                <div className="flex w-full max-w-sm flex-col gap-3">
                  <Button size="lg" full onClick={afterWelcome}>Let's go</Button>
                  <Button size="lg" full variant="ghost" onClick={() => openAuth('signin')}>I already have an account</Button>
                  <Link to="/welcome" className="text-caption font-bold text-ink-3 hover:text-ink">What is Howology?</Link>
                </div>
              </div>
            )}

            {beat === 'age' && (
              <div className="flex flex-1 flex-col justify-center"><AgeStep onDone={afterAge} /></div>
            )}
            {beat === 'consent' && (
              <div className="flex flex-1 flex-col justify-center"><ConsentStep onDone={() => setBeat('interests')} /></div>
            )}

            {beat === 'interests' && (
              <div className="flex flex-1 flex-col gap-5 pt-2">
                <div>
                  <h1 className="text-h1">What makes you curious?</h1>
                  <p className="mt-1 text-ink-2">Pick anything you like. Your first lesson comes from these.</p>
                </div>
                <InterestPicker interests={interests} custom={custom} onChange={(i, c) => { setInterests(i); setCustom(c) }} />
                <div className="sticky bottom-0 -mx-5 mt-auto bg-linear-to-t from-bg from-70% to-transparent px-5 pt-8 pb-4">
                  <Button size="lg" full disabled={!hasPicks} onClick={() => { setIndex(0); setAnswers([]); setEarnedXP(0); setBeat('tryOne') }}>
                    Continue
                  </Button>
                </div>
              </div>
            )}

            {beat === 'tryOne' && (
              questions.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
                  <Pip size={120} mood="think" />
                  <h2 className="text-h2">Building your first lesson…</h2>
                  <div className="skeleton h-2 w-40" />
                </div>
              ) : (
                <div className="flex flex-col gap-5 pt-2">
                  <div>
                    <p className="font-extrabold text-secondary">Let's try three questions</p>
                    <p className="text-caption text-ink-2">
                      {boot?.firstCourse ? `From your first course: ${boot.firstCourse.title}` : 'No pressure. This just tunes your starting level.'}
                    </p>
                  </div>
                  <QuestionView
                    key={questions[index].id}
                    question={questions[index]}
                    onDone={(r) => answer(questions[index], r.correct, r.skipped)}
                  />
                </div>
              )
            )}

            {beat === 'reveal' && (
              <Reveal
                correct={correctCount}
                answered={answers.length}
                level={level}
                plan={boot?.plan ?? null}
                goal={goal}
                onGoal={setGoal}
                starting={starting}
                onStart={start}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  )
}

function Reveal({
  correct, answered, level, plan, goal, onGoal, starting, onStart,
}: {
  correct: number; answered: number; level: number; plan: PathPlanDTO | null; goal: number
  onGoal: (xp: number) => void; starting: boolean; onStart: () => void
}) {
  const hydrated = useBoot((s) => s.hydrated)
  const nodes = useMemo(() => plan?.nodes ?? [], [plan])
  const planned = nodes.filter((n) => !n.courseId).length
  const headline =
    answered === 0 ? 'Your path is ready!'
      : correct === answered ? `Perfect, ${correct}/${answered}! 🎉`
        : correct === 0 ? "Nice try. That's how we learn!"
          : `${correct}/${answered} correct. Nice start!`

  return (
    <div className="flex flex-col gap-5 pt-2">
      <div className="flex flex-col items-center gap-3 text-center">
        <Pip size={130} mood="celebrate" />
        <h1 className="text-h1">{headline}</h1>
        <p className="text-ink-2">
          You're starting at <strong className="font-black text-ink">{levelTitle(level)}</strong>. We'll keep adjusting as you go.
        </p>
      </div>

      {nodes.length > 0 && (
        <Card className="p-4">
          <h2 className="mb-3 text-h3">Your path</h2>
          <ul className="flex flex-col gap-3">
            {nodes.slice(0, 4).map((n) => {
              const Icon = sfIcon(n.iconName)
              const color = domainColor(n.domain)
              return (
                <li key={n.id} className="flex items-center gap-3">
                  <span className="grid size-[38px] shrink-0 place-items-center rounded-full" style={{ background: `color-mix(in srgb, ${color} 15%, transparent)`, color }}>
                    <Icon className="size-[18px]" strokeWidth={2.5} />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate font-extrabold">{n.title}</span>
                    <span className="block text-caption text-ink-2">
                      {n.courseId ? `${n.estMinutes ?? 5} min, ${n.domain}` : `Built when you get here, ${n.domain}`}
                    </span>
                  </span>
                </li>
              )
            })}
          </ul>
          {planned > 0 && (
            <p className="mt-3 flex items-center gap-1.5 text-caption font-extrabold text-secondary">
              <Sparkles className="size-4" /> {planned} more built as you reach them
            </p>
          )}
        </Card>
      )}

      <Card className="p-4">
        <h2 className="mb-2 text-h3">Daily goal</h2>
        <div role="radiogroup" aria-label="Daily goal" className="flex flex-col">
          {DAILY_GOALS.map((g) => {
            const on = goal === g.xp
            return (
              <button
                key={g.xp}
                role="radio"
                aria-checked={on}
                onClick={() => onGoal(g.xp)}
                className="flex items-center gap-3 rounded-[12px] px-2 py-2.5 text-left hover:bg-surface-alt"
              >
                {on ? <CircleCheck className="size-6 text-coral" /> : <Circle className="size-6 text-ink-3" />}
                <span className="flex-1 font-extrabold">{g.title}</span>
                <span className="tabular text-caption font-bold text-ink-2">{g.xp} XP / day</span>
              </button>
            )
          })}
        </div>
      </Card>

      <Button size="lg" full loading={starting} disabled={!hydrated && !plan} onClick={onStart} icon={<Check className="size-5" strokeWidth={3.5} />}>
        Start learning
      </Button>
    </div>
  )
}
