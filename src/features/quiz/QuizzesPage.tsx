import type { Course } from '@/api/types'
import { EmptyState, SectionTitle } from '@/design/bits'
import { Skeleton } from '@/design/Card'
import { Pip } from '@/design/Pip'
import { WeakSkillsCard } from '@/features/learn/LearnPage'
import { dayKey } from '@/game/constants'
import { useContent } from '@/game/content'
import { canonicalDomain, preferredDomains } from '@/game/interests'
import { useGame } from '@/game/store'
import { BookmarkCheck, ChevronRight, CircleCheck, FileText, Sparkles, TrendingUp, Zap } from 'lucide-react'
import { useMemo } from 'react'
import { Link } from 'react-router'
import { CourseCard } from './CourseCard'

function dayOfYear(d = new Date()): number {
  return Math.floor((d.getTime() - new Date(d.getFullYear(), 0, 0).getTime()) / 86_400_000)
}

/** One card per topic: the level closest to the learner's own. */
export function onePerTopic(courses: Course[], level: number): Course[] {
  const best = new Map<string, Course>()
  for (const c of courses) {
    const key = c.topicId ?? c.id
    const current = best.get(key)
    if (!current || Math.abs(c.level - level) < Math.abs(current.level - level)) best.set(key, c)
  }
  return [...best.values()]
}

export function QuizzesPage() {
  const courses = useContent((s) => s.courses)
  const loaded = useContent((s) => s.catalogLoadedAt)
  const level = useGame((s) => s.level)
  const saved = useGame((s) => s.savedQuizzes)
  const interests = useGame((s) => s.interests)
  const custom = useGame((s) => s.customInterests)
  const dailyDone = useGame((s) => s.dailyChallengeCompletedKey === dayKey())

  const { playable, picked, trending, daily } = useMemo(() => {
    const all = Object.values(courses).filter((c) => (c.quizCount ?? c.quiz?.length ?? 1) > 0)
    const browse = onePerTopic(all, level).sort((a, b) => (b.playCount ?? 0) - (a.playCount ?? 0) || (b.openCount ?? 0) - (a.openCount ?? 0))
    const domains = preferredDomains(interests, custom)
    const stable = [...browse].sort((a, b) => a.id.localeCompare(b.id))
    return {
      playable: browse,
      picked: browse.filter((c) => domains.includes(canonicalDomain(c.domain))).slice(0, 10),
      trending: browse.slice(0, 20),
      daily: stable.length ? stable[dayOfYear() % stable.length] : null,
    }
  }, [courses, level, interests, custom])

  if (!playable.length) {
    return loaded ? (
      <EmptyState title="No quizzes available" message="Quizzes could not be loaded. Check your connection, or create a topic from Learn." />
    ) : (
      <div className="flex flex-col gap-3 pt-4" aria-busy="true">
        <Skeleton className="h-32 !rounded-card" />
        {[0, 1, 2].map((i) => <Skeleton key={i} className="h-20 !rounded-card" />)}
      </div>
    )
  }

  const savedCourses = saved.map((id) => courses[id]).filter(Boolean)

  return (
    <div className="flex flex-col gap-6 pt-2">
      <h1 className="text-h1">Quizzes</h1>

      <div className="grid gap-4 lg:grid-cols-2">
        {daily && (
          <Link
            to={dailyDone ? '#' : `/course/${encodeURIComponent(daily.id)}/session?mode=quiz&kind=daily`}
            aria-disabled={dailyDone}
            className="flex items-center gap-4 rounded-card bg-linear-to-br from-[#7A6BFF] to-[#5A4AF0] p-5 text-white shadow-card transition-transform hover:-translate-y-0.5 aria-disabled:pointer-events-none aria-disabled:opacity-80"
          >
            <Pip size={72} mood="thumbsUp" look="standard" />
            <span className="min-w-0 flex-1">
              <span className="block text-h2">Daily quiz</span>
              <span className="block truncate text-white/85">{daily.title}</span>
              <span className="mt-1 flex items-center gap-1.5 text-caption font-extrabold">
                {dailyDone ? <><CircleCheck className="size-4" /> Done for today</> : <><Zap className="size-4" fill="currentColor" strokeWidth={0} /> Earn 20 bonus XP</>}
              </span>
            </span>
            {!dailyDone && <ChevronRight className="size-6" />}
          </Link>
        )}
        <Link to="/exam" className="flex items-center gap-4 rounded-card border-[1.5px] border-coral/40 bg-surface p-5 shadow-soft transition-transform hover:-translate-y-0.5">
          <span className="grid size-[60px] shrink-0 place-items-center rounded-[18px] bg-coral-tint text-coral-deep dark:text-coral"><FileText className="size-7" strokeWidth={2.4} /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-h2">Exam mode</span>
            <span className="block text-ink-2">10 mixed questions across science</span>
          </span>
          <ChevronRight className="size-6 text-ink-3" />
        </Link>
      </div>

      <WeakSkillsCard />

      {savedCourses.length > 0 && (
        <section>
          <SectionTitle icon={BookmarkCheck} color="var(--c-primary-text)">Saved for later</SectionTitle>
          <div className="grid gap-3 lg:grid-cols-2">{savedCourses.map((c) => <CourseCard key={c.id} course={c} />)}</div>
        </section>
      )}
      {picked.length > 0 && (
        <section>
          <SectionTitle icon={Sparkles} color="var(--c-secondary)">Picked for you</SectionTitle>
          <div className="grid gap-3 lg:grid-cols-2">{picked.map((c) => <CourseCard key={c.id} course={c} />)}</div>
        </section>
      )}
      <section>
        <SectionTitle icon={TrendingUp} color="var(--c-coral)">Trending quizzes</SectionTitle>
        <div className="grid gap-3 lg:grid-cols-2">{trending.map((c) => <CourseCard key={c.id} course={c} />)}</div>
      </section>
    </div>
  )
}
