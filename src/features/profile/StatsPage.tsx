import { useStats } from '@/api/queries'
import type { Mistake, Question } from '@/api/types'
import { EmptyState, SectionTitle } from '@/design/bits'
import { Card, Skeleton } from '@/design/Card'
import { readableSkill } from '@/features/learn/LearnPage'
import { useContent } from '@/game/content'
import { chosenText, correctAnswerText, emptyResponse } from '@/game/grading'
import { cn } from '@/lib/cn'
import { BarChart3, BookOpen, Brain, CalendarDays, ChevronLeft, CircleCheck, CircleX, ClipboardList, Clock, History, LibraryBig, Target, Undo2, Zap } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'

const RANGES = [
  { id: '7d', label: '7 days' },
  { id: '30d', label: '30 days' },
  { id: '90d', label: '90 days' },
]

export function studyTime(ms: number): string {
  const min = Math.floor(ms / 60_000)
  if (ms <= 0) return '0 min'
  if (min < 1) return '<1 min'
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60)
  const m = min % 60
  return m ? `${h} h ${String(m).padStart(2, '0')} min` : `${h} h`
}

function relative(iso: string): string {
  const diff = Date.now() - Date.parse(iso)
  const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' })
  const days = Math.round(diff / 86_400_000)
  if (Math.abs(days) >= 1) return rtf.format(-days, 'day')
  const hours = Math.round(diff / 3_600_000)
  if (Math.abs(hours) >= 1) return rtf.format(-hours, 'hour')
  return rtf.format(-Math.max(1, Math.round(diff / 60_000)), 'minute')
}

export function StatsPage() {
  const [range, setRange] = useState('30d')
  const { data, isLoading, isError, refetch } = useStats(range)
  const courses = useContent((s) => s.courses)
  const [showAll, setShowAll] = useState(false)

  const questions = useMemo(() => {
    const map = new Map<string, { q: Question; course: string }>()
    for (const c of Object.values(courses)) for (const q of c.quiz ?? []) map.set(q.id, { q, course: c.title })
    return map
  }, [courses])

  const header = (
    <>
      <Link to="/profile" className="flex items-center gap-1 font-extrabold text-ink-2 hover:text-ink"><ChevronLeft className="size-5" strokeWidth={3} /> Profile</Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-h1">My stats</h1>
        <div role="tablist" aria-label="Time range" className="flex rounded-button bg-surface p-1 shadow-soft">
          {RANGES.map((r) => (
            <button key={r.id} role="tab" aria-selected={range === r.id} onClick={() => setRange(r.id)}
              className={cn('h-9 rounded-[12px] px-3.5 text-caption font-extrabold', range === r.id ? 'bg-secondary text-white' : 'text-ink-2')}>
              {r.label}
            </button>
          ))}
        </div>
      </div>
    </>
  )

  if (isLoading) {
    return (
      <div className="mx-auto flex max-w-[760px] flex-col gap-4 pt-2" aria-busy="true">
        {header}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-24 !rounded-card" />)}</div>
        <Skeleton className="h-52 !rounded-card" />
      </div>
    )
  }
  if (isError || !data) {
    return (
      <div className="mx-auto flex max-w-[760px] flex-col gap-4 pt-2">
        {header}
        <EmptyState mood="sad" title="Couldn't load your stats" message="Check your connection and try again." action="Try again" onAction={() => refetch()} />
      </div>
    )
  }
  const life = data.lifetime
  if (!life.attempts && !life.lessons && !life.quizzes && !life.studyMs) {
    return (
      <div className="mx-auto flex max-w-[760px] flex-col gap-4 pt-2">
        {header}
        <EmptyState icon={BarChart3} title="Nothing here yet" message="Finish a lesson or a quiz and your stats will show up here." />
      </div>
    )
  }

  const t = data.totals
  const tiles = [
    { icon: Clock, label: 'Study time', value: studyTime(t.studyMs), color: 'var(--c-info)' },
    { icon: BookOpen, label: 'Lessons', value: t.lessons, color: 'var(--c-primary-text)' },
    { icon: ClipboardList, label: 'Quizzes', value: t.quizzes, color: 'var(--c-secondary)' },
    { icon: Target, label: 'Accuracy', value: t.accuracy === null ? '–' : `${Math.round(t.accuracy * (t.accuracy <= 1 ? 100 : 1))}%`, color: 'var(--c-coral)' },
    { icon: CalendarDays, label: 'Active days', value: t.activeDays, color: 'var(--c-info)' },
    { icon: Zap, label: 'XP earned', value: t.xp.toLocaleString(), color: 'var(--c-yellow-deep)' },
  ]
  const maxMin = Math.max(1, ...data.series.map((d) => d.studyMs / 60_000))
  const every = data.series.length <= 9 ? 1 : data.series.length <= 35 ? 5 : 14
  const mistakes = showAll ? data.mistakes : data.mistakes.slice(0, 5)

  return (
    <div className="mx-auto flex max-w-[760px] flex-col gap-5 pt-2">
      {header}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {tiles.map((tile) => (
          <Card key={tile.label} className="p-4">
            <tile.icon className="size-5" style={{ color: tile.color }} strokeWidth={2.4} />
            <p className="tabular mt-2 text-[1.375rem] leading-none font-black">{tile.value}</p>
            <p className="mt-1 text-caption font-bold text-ink-2">{tile.label}</p>
          </Card>
        ))}
      </div>

      <Card className="p-4">
        <SectionTitle icon={BarChart3} color="var(--c-primary-text)">Study time per day</SectionTitle>
        <div
          className="flex h-40 items-end gap-[3px]"
          role="img"
          aria-label={`Study minutes per day for the last ${data.series.length} days. Total ${studyTime(t.studyMs)}.`}
        >
          {data.series.map((d) => {
            const minutes = d.studyMs / 60_000
            return (
              <div key={d.dayKey} className="group relative flex h-full flex-1 items-end" title={`${d.dayKey}: ${studyTime(d.studyMs)}`}>
                <div className="w-full rounded-t-[4px] bg-primary transition-opacity group-hover:opacity-70" style={{ height: `${Math.max(minutes > 0 ? 4 : 1.5, (minutes / maxMin) * 100)}%`, opacity: minutes > 0 ? 1 : 0.25 }} />
              </div>
            )
          })}
        </div>
        <div className="mt-1.5 flex gap-[3px] text-[0.625rem] font-bold text-ink-3" aria-hidden>
          {data.series.map((d, i) => (
            <span key={d.dayKey} className="flex-1 overflow-visible text-center whitespace-nowrap">
              {i % every === 0 ? new Date(`${d.dayKey}T12:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: data.series.length > 9 ? 'short' : undefined, weekday: data.series.length <= 9 ? 'short' : undefined }) : ''}
            </span>
          ))}
        </div>
      </Card>

      {data.courses.length > 0 && (
        <Card className="p-4">
          <SectionTitle icon={LibraryBig} color="var(--c-secondary)">Courses</SectionTitle>
          <ul className="flex flex-col divide-y divide-stroke">
            {data.courses.map((c) => (
              <li key={c.courseId} className="py-2.5">
                <p className="font-extrabold">{c.title ?? courses[c.courseId]?.title ?? (c.courseId.startsWith('exam') ? 'Mixed exam' : 'A course you played')}</p>
                <p className="text-caption text-ink-2">
                  {[
                    c.lessonCount ? `${c.lessonsDone} of ${c.lessonCount} lessons` : c.lessonsDone ? `${c.lessonsDone} lessons` : null,
                    `${c.quizzes} ${c.quizzes === 1 ? 'quiz' : 'quizzes'}`,
                    typeof c.bestScore === 'number' ? `best ${c.bestScore}%` : null,
                    typeof c.lastScore === 'number' ? `last ${c.lastScore}%` : null,
                    studyTime(c.studyMs),
                  ].filter(Boolean).join(', ')}
                </p>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {(data.skills.strongest.length > 0 || data.skills.weakest.length > 0) && (
        <Card className="p-4">
          <SectionTitle icon={Brain} color="var(--c-info)">Skills</SectionTitle>
          <div className="grid gap-5 sm:grid-cols-2">
            {([['Strongest', data.skills.strongest, 'var(--c-primary)'], ['Needs practice', data.skills.weakest, 'var(--c-coral)']] as const).map(([title, list, color]) =>
              list.length ? (
                <div key={title}>
                  <h3 className="mb-2 text-caption font-black" style={{ color: title === 'Strongest' ? 'var(--c-primary-text)' : undefined }}>{title}</h3>
                  <ul className="flex flex-col gap-2.5">
                    {list.map((sk) => (
                      <li key={sk.skillTag}>
                        <div className="mb-1 flex justify-between text-caption font-bold">
                          <span className="truncate">{readableSkill(sk.skillTag)}</span>
                          <span className="tabular">{Math.round(sk.mastery * 100)}%</span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-stroke"><div className="h-full rounded-full" style={{ width: `${sk.mastery * 100}%`, background: color }} /></div>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null,
            )}
          </div>
        </Card>
      )}

      {data.recentQuizzes.length > 0 && (
        <Card className="p-4">
          <SectionTitle icon={History} color="var(--c-secondary)">Recent quizzes</SectionTitle>
          <ul className="flex flex-col divide-y divide-stroke">
            {data.recentQuizzes.slice(0, 10).map((q, i) => (
              <li key={i} className="flex items-center gap-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-extrabold">{q.courseTitle ?? courses[q.courseId]?.title ?? (q.courseId?.startsWith('exam') ? 'Mixed exam' : 'Quiz')}</p>
                  <p className="text-caption text-ink-2">{q.correct} of {q.asked}, {relative(q.endedAt)}</p>
                </div>
                <span className={cn('tabular font-black', q.perfect && 'text-primary-text')}>{Math.round(q.score)}%</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {data.mistakes.length > 0 && (
        <Card className="p-4">
          <SectionTitle icon={Undo2} color="var(--c-coral)">Review my mistakes</SectionTitle>
          <ul className="flex flex-col gap-3">
            {mistakes.map((m, i) => <MistakeRow key={`${m.questionId}-${i}`} mistake={m} found={questions.get(m.questionId)} />)}
          </ul>
          {data.mistakes.length > 5 && (
            <button onClick={() => setShowAll((v) => !v)} className="mt-3 font-extrabold text-secondary">
              {showAll ? 'Show fewer' : `Show all ${data.mistakes.length}`}
            </button>
          )}
        </Card>
      )}
    </div>
  )
}

function MistakeRow({ mistake, found }: { mistake: Mistake; found?: { q: Question; course: string } }) {
  const answer = found ? correctAnswerText(found.q) : ''
  return (
    <li className="rounded-button bg-surface-alt p-3.5">
      <p className="font-extrabold">{found?.q.prompt ?? 'This question is no longer saved in this browser.'}</p>
      {(mistake.chosen || found) && (
        <p className="mt-1 flex items-start gap-1.5 text-caption">
          <CircleX className="mt-0.5 size-4 shrink-0 text-coral" /> You chose: {mistake.chosen || (found ? chosenText(found.q, emptyResponse(found.q)) || 'no answer' : '')}
        </p>
      )}
      {answer && (
        <p className="mt-0.5 flex items-start gap-1.5 text-caption">
          <CircleCheck className="mt-0.5 size-4 shrink-0 text-primary-text" /> Answer: {answer}
        </p>
      )}
      <p className="mt-1 text-[0.75rem] font-bold text-ink-3">{[readableSkill(mistake.skillTag), found?.course].filter(Boolean).join(', ')}</p>
    </li>
  )
}
