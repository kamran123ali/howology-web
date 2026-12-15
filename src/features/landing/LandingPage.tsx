// The first thing a new visitor sees: what Howology is, how it works, and one
// obvious way in. Returning learners never land here.

import { useBoot } from '@/app/boot'
import { useUI } from '@/app/ui'
import type { Question } from '@/api/types'
import { Button } from '@/design/Button'
import { Pip } from '@/design/Pip'
import { QuestionView } from '@/features/quiz/QuestionView'
import { useGame } from '@/game/store'
import {
  ArrowRight, BookOpen, Flame, Layers, MessagesSquare, Route, Smartphone, Sparkles, Target, Trophy, type LucideIcon,
} from 'lucide-react'
import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'

const SAMPLE: Question = {
  id: 'landing-sample',
  type: 'mcq',
  prompt: 'What is the control center of a cell?',
  media: { diagramPrompt: 'cell', alt: 'An animal cell with its nucleus, membrane and mitochondria' },
  options: ['Membrane', 'Nucleus', 'Cytoplasm', 'Cell wall'],
  answer: 1,
  explanation: 'The nucleus holds the DNA and directs what the cell does.',
  difficulty: 1,
}

const STEPS: { title: string; body: string }[] = [
  { title: 'Tell Pip what you are curious about', body: 'Pick a few interests, like space, the human body or robots, and answer three quick questions so lessons start at the right level.' },
  { title: 'Read a short lesson', body: 'Each lesson is a few minutes of plain language, diagrams, key terms and simulations you can play with.' },
  { title: 'Check yourself with a quiz', body: 'Questions adapt as you go: harder when you are on a roll, easier when you need it. Every answer comes with an explanation.' },
  { title: 'Come back tomorrow', body: 'Hit your daily goal to grow a streak, finish quests for gems, and watch your path move forward.' },
]

const FEATURES: { icon: LucideIcon; color: string; title: string; body: string }[] = [
  { icon: Route, color: 'var(--c-primary-text)', title: 'A path built around you', body: 'Courses are lined up from your interests and level, and the next one is written when you reach it.' },
  { icon: Sparkles, color: 'var(--c-secondary)', title: 'Ask anything', body: 'Type a question such as “Why is the sky blue?” and get a mini-course with lessons, a quiz and flashcards.' },
  { icon: MessagesSquare, color: 'var(--c-info)', title: 'Pip, your tutor', body: 'Stuck on a question? Pip gives you a hint and a nudge, not the answer.' },
  { icon: Layers, color: 'var(--c-coral)', title: 'Four levels of every topic', body: 'Explorer, Thinker, Scientist and Mastermind. Switch level on any course whenever you like.' },
  { icon: Flame, color: 'var(--c-coral)', title: 'Streaks and daily goals', body: 'A small goal each day, with streak freezes for the days life gets in the way.' },
  { icon: Target, color: 'var(--c-yellow-deep)', title: 'Quests and gems', body: 'Daily and weekly quests pay out gems for power-ups and new looks for Pip.' },
  { icon: Trophy, color: 'var(--c-yellow-deep)', title: 'Weekly leagues', body: 'Earn XP alongside other learners and climb from Bronze to Diamond.' },
  { icon: Smartphone, color: 'var(--c-primary-text)', title: 'Web, iPhone and Android', body: 'One free account keeps your progress in step on every device.' },
]

export function LandingPage() {
  const onboarded = useGame((s) => s.onboarded)
  const openAuth = useUI((u) => u.openAuth)
  const legal = useBoot((s) => s.config?.legal)
  const navigate = useNavigate()
  const [tried, setTried] = useState<null | boolean>(null)
  const [demoKey, setDemoKey] = useState(0)

  if (onboarded) return <Navigate to="/" replace />
  const start = () => navigate('/start')

  return (
    <div className="scene min-h-dvh">
      <header className="sticky top-0 z-30 bg-bg/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1120px] items-center gap-3 px-5">
          <Pip size={36} />
          <span className="text-[1.25rem] font-black tracking-tight">Howology</span>
          <button onClick={() => openAuth('signin')} className="ml-auto h-10 shrink-0 rounded-full px-3 font-extrabold whitespace-nowrap text-ink-2 hover:bg-surface hover:text-ink">
            Sign in
          </button>
          <Button size="sm" className="h-10 shrink-0 px-4 text-[0.9375rem] whitespace-nowrap" onClick={start}>Get started</Button>
        </div>
      </header>

      <main id="main" className="mx-auto max-w-[1120px] px-5">
        <section className="grid items-center gap-10 py-10 lg:grid-cols-[1.05fr_1fr] lg:py-16">
          <div>
            <h1 className="text-[2.75rem] leading-[1.05] font-black tracking-tight sm:text-[3.75rem]">Learn how anything works.</h1>
            <p className="mt-4 max-w-[46ch] text-[1.1875rem] leading-relaxed text-ink-2">
              Howology turns science into five-minute lessons and quizzes that adjust to you. Pick what you are curious about and start in under a minute.
            </p>
            <div className="mt-7 flex max-w-md flex-col gap-3">
              <Button size="lg" full className="h-16 text-[1.25rem]" onClick={start} icon={<ArrowRight className="size-6" strokeWidth={3} />}>
                Get started free
              </Button>
              <Button size="lg" full variant="outline" onClick={() => openAuth('signin')}>I already have an account</Button>
            </div>
            <p className="mt-3 text-caption font-bold text-ink-3">No account or card needed to begin.</p>
          </div>

          <div className="rounded-[28px] bg-surface p-5 shadow-card sm:p-6">
            <p className="mb-3 flex items-center gap-2 font-extrabold text-secondary">
              <BookOpen className="size-5" strokeWidth={2.6} /> Try a question
            </p>
            {tried === null ? (
              <QuestionView key={demoKey} question={SAMPLE} continueLabel="Nice. What next?" onDone={(r) => setTried(r.correct)} />
            ) : (
              <div className="flex flex-col items-center gap-4 py-6 text-center">
                <Pip size={110} mood={tried ? 'celebrate' : 'thumbsUp'} />
                <h2 className="text-h2">{tried ? 'You would have earned 10 XP for that.' : 'That is how you learn here.'}</h2>
                <p className="max-w-[36ch] text-ink-2">Real lessons keep score, build a streak and get harder as you improve.</p>
                <Button size="lg" full onClick={start}>Get started free</Button>
                <button onClick={() => { setTried(null); setDemoKey((k) => k + 1) }} className="font-extrabold text-ink-2">Try the question again</button>
              </div>
            )}
          </div>
        </section>

        <section aria-labelledby="about" className="grid gap-6 py-10 lg:grid-cols-[1fr_1.4fr]">
          <h2 id="about" className="text-h1">What Howology is</h2>
          <div className="flex flex-col gap-4 text-[1.0625rem] leading-relaxed text-ink-2">
            <p>
              A science learning app for curious people of any age. Courses cover physics, chemistry, biology, space, the Earth, medicine and technology, each written at four levels from beginner to expert.
            </p>
            <p>
              Every course is a handful of short lessons followed by a quiz. Your guide is Pip, a friendly atom who keeps track of where you are, cheers when you get it right and helps when you do not.
            </p>
            <p>All courses are free. Lessons marked “Reviewed” were checked by a person; those marked “Made with AI” were written by a computer program.</p>
          </div>
        </section>

        <section aria-labelledby="how" className="py-10">
          <h2 id="how" className="text-h1">How it works</h2>
          <ol className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s, i) => (
              <li key={s.title} className="rounded-card bg-surface p-5 shadow-soft">
                <span className="tabular grid size-10 place-items-center rounded-full bg-primary text-[1.125rem] font-black text-on-primary">{i + 1}</span>
                <h3 className="mt-3 text-h3">{s.title}</h3>
                <p className="mt-1.5 text-[0.9375rem] text-ink-2">{s.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="features" className="py-10">
          <h2 id="features" className="text-h1">What you get</h2>
          <ul className="mt-6 grid gap-x-10 gap-y-6 sm:grid-cols-2">
            {FEATURES.map((f) => (
              <li key={f.title} className="flex gap-4">
                <span className="grid size-12 shrink-0 place-items-center rounded-[14px]" style={{ background: `color-mix(in srgb, ${f.color} 14%, transparent)`, color: f.color }}>
                  <f.icon className="size-6" strokeWidth={2.4} />
                </span>
                <div>
                  <h3 className="text-h3">{f.title}</h3>
                  <p className="mt-0.5 text-[0.9375rem] text-ink-2">{f.body}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="progress" className="grid gap-6 py-10 lg:grid-cols-2">
          <div className="rounded-card bg-surface p-6 shadow-soft">
            <h2 id="progress" className="text-h2">Start now, sign up later</h2>
            <p className="mt-2 text-ink-2">
              You can learn without an account. Your XP, streak and progress are saved as you go and will be here when you come back to this browser.
            </p>
            <p className="mt-2 text-ink-2">
              Create a free account at any time to back it all up and pick up where you left off on your phone or another computer. Nothing you have done is lost when you sign up.
            </p>
          </div>
          <div className="rounded-card bg-surface p-6 shadow-soft">
            <h2 className="text-h2">Free, with an optional upgrade</h2>
            <p className="mt-2 text-ink-2">
              Free learners get every course, 30 energy for quiz questions that refills through the day, 5 new Ask topics and 20 tutor messages a day.
            </p>
            <p className="mt-2 text-ink-2">Howology Plus removes those limits and adds real photos and galleries to lessons.</p>
          </div>
        </section>

        <section className="my-10 flex flex-col items-center gap-5 rounded-[28px] bg-linear-to-br from-[#7A6BFF] to-[#5A4AF0] px-6 py-12 text-center text-white">
          <Pip size={96} mood="wave" look="standard" />
          <h2 className="text-[2rem] leading-tight font-black">Your first lesson is a minute away.</h2>
          <Button size="lg" className="h-16 px-10 text-[1.25rem]" onClick={start} icon={<ArrowRight className="size-6" strokeWidth={3} />}>
            Get started free
          </Button>
        </section>
      </main>

      <footer className="mx-auto flex max-w-[1120px] flex-wrap items-center gap-x-6 gap-y-2 px-5 py-8 text-caption text-ink-3">
        <span>Howology</span>
        {legal && (
          <>
            <a href={legal.termsUrl} target="_blank" rel="noreferrer noopener" className="font-bold hover:text-ink">Terms</a>
            <a href={legal.privacyUrl} target="_blank" rel="noreferrer noopener" className="font-bold hover:text-ink">Privacy</a>
            <a href={legal.supportUrl} target="_blank" rel="noreferrer noopener" className="font-bold hover:text-ink">Help</a>
          </>
        )}
        <Link to="/start" className="ml-auto font-bold hover:text-ink">Get started</Link>
      </footer>
    </div>
  )
}
