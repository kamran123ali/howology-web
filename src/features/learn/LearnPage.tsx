import { useBoot } from '@/app/boot'
import { DailyGoalCard } from '@/app/RightRail'
import { useUI } from '@/app/ui'
import { useWeakPractice } from '@/api/queries'
import { EmptyState } from '@/design/bits'
import { Card, Skeleton } from '@/design/Card'
import { Pip } from '@/design/Pip'
import { ProgressRing } from '@/design/Progress'
import { QuestsCard } from '@/features/gamification/QuestsCard'
import { dayKey } from '@/game/constants'
import { isStub, useContent } from '@/game/content'
import { INTERESTS, domainColor } from '@/game/interests'
import { currentIndex, journey, usePath } from '@/game/path'
import { dailyGoalProgress, useGame } from '@/game/store'
import { cn } from '@/lib/cn'
import { useIsWide } from '@/lib/useMediaQuery'
import { BadgeCheck, ChevronRight, CircleCheck, HeartPulse, Heart, Pencil, Search, Zap } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { PathView } from './PathView'

export function readableSkill(tag: string): string {
  const s = tag.replace(/[._]/g, ' ').trim()
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export function LearnPage() {
  const wide = useIsWide()
  const nodes = usePath((s) => s.nodes)
  const fetchedAt = usePath((s) => s.fetchedAt)
  const hydrated = useBoot((s) => s.hydrated)
  const navigate = useNavigate()
  const loadingPath = !nodes.length && !fetchedAt && hydrated

  return (
    <div className="scene -mx-4 px-4 pt-2 sm:-mx-6 sm:px-6">
      <div className="mx-auto flex max-w-[560px] flex-col gap-4">
        <Greeting showRing={!wide} />
        <InterestStrip />
        {!wide && <QuestsCard />}
        <DailyChallengeCard />
        <WeakSkillsCard />
        <AskBar />
      </div>
      <section aria-label="Your learning path" className="mt-10">
        {loadingPath ? (
          <div className="mx-auto flex max-w-[560px] flex-col items-center gap-10 pt-4">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className={cn('size-[74px] !rounded-full', i === 1 && 'translate-x-16', i === 2 && '-translate-x-10')} />
            ))}
          </div>
        ) : nodes.length ? (
          <PathView />
        ) : (
          <EmptyState
            title="Build your first learning path"
            message="Search any science topic and Pip will write a short course for it."
            action="Choose a topic"
            onAction={() => navigate('/ask')}
          />
        )}
      </section>
    </div>
  )
}

function Greeting({ showRing }: { showRing: boolean }) {
  const name = useGame((s) => s.displayName)
  const todayXP = useGame((s) => s.todayXP)
  const dailyGoal = useGame((s) => s.dailyGoal)
  const first = name.trim().split(/\s+/)[0] || 'there'
  const pct = dailyGoalProgress({ todayXP, dailyGoal })
  const left = Math.max(0, dailyGoal - todayXP)
  if (!showRing) {
    return (
      <div className="flex items-center gap-4 py-2">
        <Pip size={72} />
        <div>
          <h1 className="text-h1">Hi, {first}!</h1>
          <p className="text-ink-2">{left === 0 ? "Today's goal is done. Anything more is a bonus." : `${left} XP to hit today's goal.`}</p>
        </div>
      </div>
    )
  }
  return (
    <Link to="/profile">
      <Card className="flex items-center gap-3.5 p-4">
        <Pip size={60} />
        <div className="min-w-0 flex-1">
          <h1 className="text-h2">Hi, {first}!</h1>
          <p className="text-caption text-ink-2">{left === 0 ? 'Daily goal complete! 🎉' : `${left} XP to hit today's goal`}</p>
        </div>
        <ProgressRing value={pct} size={52} label={`Daily goal ${Math.round(pct * 100)} percent`}>
          <span className="tabular text-[0.75rem] font-black">{Math.round(pct * 100)}%</span>
        </ProgressRing>
      </Card>
    </Link>
  )
}

function InterestStrip() {
  const interests = useGame((s) => s.interests)
  const custom = useGame((s) => s.customInterests)
  const setUI = useUI((u) => u.set)
  if (!interests.length && !custom.length) return null
  const chips = [
    ...interests.map((id) => INTERESTS.find((i) => i.id === id)).filter(Boolean).map((i) => ({ label: i!.title, color: domainColor(i!.domain) })),
    ...custom.map((label) => ({ label, color: 'var(--c-info)' })),
  ]
  return (
    <button
      onClick={() => setUI({ interests: true })}
      aria-label="Edit your interests"
      className="flex items-center gap-2.5 rounded-card bg-surface px-4 py-3 text-left shadow-soft"
    >
      <Heart className="size-[18px] shrink-0 text-secondary" fill="currentColor" strokeWidth={0} />
      <span className="shrink-0 text-caption font-extrabold">For you</span>
      <span className="no-scrollbar flex min-w-0 flex-1 gap-1.5 overflow-x-auto">
        {chips.map((c) => (
          <span
            key={c.label}
            className="shrink-0 rounded-full px-2.5 py-1 text-caption font-bold"
            style={{ background: `color-mix(in srgb, ${c.color} 14%, transparent)`, color: 'var(--c-ink)' }}
          >
            {c.label}
          </span>
        ))}
      </span>
      <Pencil className="size-4 shrink-0 text-ink-3" strokeWidth={2.6} />
    </button>
  )
}

/** The course the daily challenge will use: first on the journey that has questions. */
export function pickDailyCourse(): string | null {
  const nodes = usePath.getState().nodes
  const order = journey(nodes)
  const current = nodes[currentIndex(nodes)]?.courseId
  const courses = useContent.getState().courses
  const candidates = [...(current ? [current] : []), ...order]
  const hasQuiz = (id: string) => {
    const c = courses[id]
    return !!c && (c.quiz?.length || (isStub(c) && (c.quizCount ?? 1) > 0))
  }
  return candidates.find(hasQuiz) ?? Object.keys(courses).find(hasQuiz) ?? null
}

function DailyChallengeCard() {
  const done = useGame((s) => s.dailyChallengeCompletedKey === dayKey())
  const navigate = useNavigate()
  function start() {
    const id = pickDailyCourse()
    if (!id) {
      toast.error('No quiz content is available right now. Try a practice quiz or create a science topic first.')
      return
    }
    navigate(`/course/${encodeURIComponent(id)}/session?mode=quiz&kind=daily`)
  }
  return (
    <button
      onClick={start}
      disabled={done}
      className={cn(
        'flex items-center gap-3.5 rounded-card border-[1.5px] bg-surface p-4 text-left shadow-soft transition-transform',
        done ? 'border-primary/30' : 'border-yellow/50 hover:-translate-y-0.5',
      )}
    >
      <span className={cn('grid size-[52px] shrink-0 place-items-center rounded-full', done ? 'bg-primary-tint text-primary-text' : 'bg-yellow-tint text-yellow-deep dark:text-yellow')}>
        {done ? <BadgeCheck className="size-6" strokeWidth={2.5} /> : <Zap className="size-6" fill="currentColor" strokeWidth={0} />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-h3">Daily challenge</span>
        <span className="block text-caption text-ink-2">{done ? 'Completed for today!' : 'One quiz, +20 bonus XP toward your streak'}</span>
      </span>
      {done ? <CircleCheck className="size-6 text-primary-text" /> : <ChevronRight className="size-5 text-ink-3" />}
    </button>
  )
}

export function WeakSkillsCard() {
  const { data } = useWeakPractice()
  if (!data?.skills?.length || !data.questions?.length) return null
  const weakest = data.skills[0]
  return (
    <Link
      to="/practice"
      className="flex items-center gap-3.5 rounded-card border-[1.5px] border-info/40 bg-surface p-4 shadow-soft transition-transform hover:-translate-y-0.5"
    >
      <span className="grid size-[52px] shrink-0 place-items-center rounded-full bg-info-tint text-[#1272b8] dark:text-info">
        <HeartPulse className="size-6" strokeWidth={2.5} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-h3">Shore up your weak spots</span>
        <span className="block truncate text-caption text-ink-2">
          {data.questions.length} questions. {readableSkill(weakest.skillTag)} is at {Math.round(weakest.mastery * 100)}%
        </span>
      </span>
      <ChevronRight className="size-5 text-ink-3" />
    </Link>
  )
}

function AskBar() {
  return (
    <Link
      to="/ask"
      className="flex h-14 items-center gap-3 rounded-full bg-surface px-5 font-bold text-ink-3 shadow-soft transition-transform hover:-translate-y-0.5 md:hidden"
    >
      <Search className="size-5 text-secondary" strokeWidth={2.8} />
      <span className="truncate">Ask anything</span>
    </Link>
  )
}

export { DailyGoalCard }
