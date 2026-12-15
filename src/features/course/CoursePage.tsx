import { useUI } from '@/app/ui'
import { api, AI_TIMEOUT_MS } from '@/api/client'
import { ApiError, errorMessage } from '@/api/errors'
import { useTopicLevels } from '@/api/queries'
import type { Course, Question, TopicLevels } from '@/api/types'
import { EmptyState, IconTile } from '@/design/bits'
import { Button } from '@/design/Button'
import { Card, Chip, Skeleton } from '@/design/Card'
import { LEVEL_COLORS, LEVEL_ICONS, sfIcon } from '@/design/icons'
import { ProgressRing } from '@/design/Progress'
import { withAiConsent } from '@/features/ask/AIDisclosure'
import { MAX_ENERGY, levelTitle } from '@/game/constants'
import { useContent } from '@/game/content'
import { hasUnlimited } from '@/game/energy'
import { domainColor } from '@/game/interests'
import { energyOf, isCourseCompleted, lessonKey, useGame } from '@/game/store'
import { flushOutbox } from '@/game/sync'
import { cn } from '@/lib/cn'
import { useQueryClient } from '@tanstack/react-query'
import {
  BadgeCheck, Bookmark, BookmarkCheck, Check, ChevronDown, ChevronLeft, ChevronRight, CircleCheck, CirclePlus, ClipboardList, Clock, Layers,
  MessagesSquare, Play, RotateCw, Sparkles, Zap,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { useCourse } from './useCourse'

function compact(n: number | undefined): string {
  const v = n ?? 0
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`
  if (v >= 1000) return `${(v / 1000).toFixed(1).replace(/\.0$/, '')}k`
  return String(v)
}

export function CoursePage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { course, loading, error, retry } = useCourse(id)
  const completedLessons = useGame((s) => s.completedLessons)
  const courseProgress = useGame((s) => s.courseProgress)
  const saved = useGame((s) => (id ? s.savedQuizzes.includes(id) : false))
  const openTutor = useUI((u) => u.openTutor)
  const opened = useRef<string | null>(null)
  const [adding, setAdding] = useState(false)

  // Count the visit once per course, like the app does.
  useEffect(() => {
    if (!course || opened.current === course.id) return
    opened.current = course.id
    useGame.getState().enqueue('courseOpened', { courseId: course.id })
    void flushOutbox()
  }, [course])

  if (!course && loading) return <CourseSkeleton />
  if (!course || (error && !course.lessons?.length && !course.quiz?.length)) {
    return (
      <EmptyState
        mood="sad"
        title="Content unavailable"
        message={error?.network ? "This course isn't saved on this device. Reconnect and try again." : (error?.message ?? 'That topic could not be loaded. Check your connection and try again.')}
        action="Try again"
        onAction={retry}
      />
    )
  }

  const lessons = course.lessons ?? []
  const quiz = course.quiz ?? []
  const flashcards = course.flashcards ?? []
  const color = domainColor(course.domain)
  const Icon = sfIcon(course.iconName)
  const isDoneLesson = (lessonId: string) => completedLessons.includes(lessonKey(course.id, lessonId))
  const done = lessons.filter((l) => isDoneLesson(l.id)).length
  const progress = lessons.length ? done / lessons.length : (courseProgress[course.id] ?? 0)
  const complete = isCourseCompleted({ completedLessons, courseProgress }, course.id, lessons.map((l) => l.id))
  const firstOpen = Math.max(0, lessons.findIndex((l) => !isDoneLesson(l.id)))
  const base = `/course/${encodeURIComponent(course.id)}`

  function addQuestions() {
    withAiConsent(async () => {
      setAdding(true)
      try {
        const res = await api.post<{ quiz: Question[] }>('ai/quiz', { topic: course!.title, level: course!.level, count: 5 }, { timeoutMs: AI_TIMEOUT_MS })
        const known = new Set(quiz.map((q) => q.id))
        const fresh = (res.quiz ?? []).filter((q) => q?.id && !known.has(q.id))
        if (!fresh.length) {
          toast.message('No new questions this time. Try again later.')
          return
        }
        useContent.getState().add({ ...course!, quiz: [...quiz, ...fresh] })
        toast.success(`Added ${fresh.length} questions`)
      } catch (err) {
        if (err instanceof ApiError && err.isLearnerLimit) useUI.getState().openPaywall('aiQuota')
        else toast.error(errorMessage(err))
      } finally {
        setAdding(false)
      }
    })
  }

  return (
    <div className="pt-2">
      <button onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/'))} className="mb-3 flex items-center gap-1 font-extrabold text-ink-2 hover:text-ink">
        <ChevronLeft className="size-5" strokeWidth={3} /> Back
      </button>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-4">
          <Card className="p-5">
            <div className="flex items-start gap-4">
              <IconTile icon={Icon} color={color} size={84} solid rounded="xl" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-full px-2.5 py-1 text-[0.75rem] font-black" style={{ background: `color-mix(in srgb, ${color} 15%, transparent)`, color: 'var(--c-ink)' }}>
                    {course.domain}
                  </span>
                  {course.source === 'ai' ? (
                    <Chip tone="primary"><Sparkles className="size-3.5" /> Made with AI</Chip>
                  ) : (
                    <Chip tone="primary"><BadgeCheck className="size-3.5" /> Reviewed</Chip>
                  )}
                </div>
                <h1 className="mt-2 text-[1.625rem] leading-tight font-black">{course.title}</h1>
              </div>
            </div>
            <p className="mt-3 text-ink-2">{course.summary}</p>
            <div className="mt-4 flex items-center gap-4">
              <ProgressRing value={progress} size={56} stroke={6} color={color} label={`Course progress ${Math.round(progress * 100)} percent`}>
                <span className="tabular text-[0.75rem] font-black">{Math.round(progress * 100)}%</span>
              </ProgressRing>
              <p className="flex items-center gap-1.5 text-caption font-bold text-ink-2">
                <Clock className="size-4" /> {course.estMinutes} min, {lessons.length} {lessons.length === 1 ? 'lesson' : 'lessons'}
              </p>
            </div>
            <LevelDropdown course={course} />
          </Card>

          <div className="flex flex-col gap-2.5">
            {lessons.length > 0 && (
              <Button size="lg" full icon={<Play className="size-5" fill="currentColor" />} onClick={() => navigate(`${base}/session?lesson=${complete ? 0 : firstOpen}`)}>
                {complete ? 'Review course' : progress > 0 ? 'Continue learning' : 'Start learning'}
              </Button>
            )}
            {quiz.length > 0 && (
              <Button size="lg" full variant={lessons.length ? 'outline' : 'primary'} icon={<ClipboardList className="size-5" />} onClick={() => navigate(`${base}/session?mode=quiz`)}>
                Practice quiz ({quiz.length} {quiz.length === 1 ? 'question' : 'questions'})
              </Button>
            )}
            {quiz.length > 0 && <EnergyCost questions={quiz.length} />}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-1">
              <button onClick={addQuestions} disabled={adding} className="flex items-center gap-1.5 text-caption font-extrabold text-secondary disabled:opacity-60">
                <CirclePlus className="size-4" /> {adding ? 'Adding…' : 'Add more questions'}
              </button>
              <button onClick={() => useGame.getState().toggleSavedQuiz(course.id)} aria-pressed={saved} className="flex items-center gap-1.5 text-caption font-extrabold text-ink-2">
                {saved ? <BookmarkCheck className="size-4 text-primary-text" /> : <Bookmark className="size-4" />} {saved ? 'Saved for later' : 'Save for later'}
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-2.5">
            {flashcards.length > 0 && (
              <RowLink to={`${base}/flashcards`} icon={<Layers className="size-5 text-secondary" />} label={`Flashcards (${flashcards.length})`} />
            )}
            <RowButton
              onClick={() => withAiConsent(() => openTutor({ topic: course.title, level: course.level }))}
              icon={<MessagesSquare className="size-5 text-primary-text" />}
              label="Ask Pip about this"
            />
          </div>
        </div>

        <section aria-label="Lessons">
          <h2 className="mb-3 text-h2">Lessons</h2>
          {lessons.length === 0 ? (
            <Card className="p-5 text-ink-2">This course is a quiz only. Start the practice quiz to play it.</Card>
          ) : (
            <ol className="flex flex-col gap-2.5">
              {lessons.map((l, i) => {
                const isDone = isDoneLesson(l.id)
                return (
                  <li key={l.id}>
                    <Link to={`${base}/session?lesson=${i}`} className="flex items-center gap-3 rounded-button bg-surface p-3.5 shadow-soft transition-transform hover:-translate-y-0.5">
                      <span
                        className="tabular grid size-9 shrink-0 place-items-center rounded-full text-caption font-black"
                        style={isDone ? { background: color, color: '#fff' } : { background: `color-mix(in srgb, ${color} 15%, transparent)`, color: 'var(--c-ink)' }}
                      >
                        {isDone ? <Check className="size-4" strokeWidth={4} aria-label="Completed" /> : i + 1}
                      </span>
                      <span className="min-w-0 flex-1 font-extrabold">{l.title}</span>
                      <ChevronRight className="size-5 shrink-0 text-ink-3" />
                    </Link>
                  </li>
                )
              })}
            </ol>
          )}
        </section>
      </div>
    </div>
  )
}

function RowLink({ to, icon, label }: { to: string; icon: React.ReactNode; label: string }) {
  return (
    <Link to={to} className="flex items-center gap-3 rounded-button bg-surface p-3.5 font-extrabold shadow-soft transition-transform hover:-translate-y-0.5">
      {icon} <span className="flex-1">{label}</span> <ChevronRight className="size-5 text-ink-3" />
    </Link>
  )
}
function RowButton({ onClick, icon, label }: { onClick: () => void; icon: React.ReactNode; label: string }) {
  return (
    <button onClick={onClick} className="flex items-center gap-3 rounded-button bg-surface p-3.5 text-left font-extrabold shadow-soft transition-transform hover:-translate-y-0.5">
      {icon} <span className="flex-1">{label}</span> <ChevronRight className="size-5 text-ink-3" />
    </button>
  )
}

/** Says up front what a quiz will cost, so the energy wall is never a surprise. */
export function EnergyCost({ questions }: { questions: number }) {
  const s = useGame()
  if (hasUnlimited(energyOf(s), s.isPremium, Date.now())) return null
  const enough = s.energy >= questions
  return (
    <p className={cn('flex items-center gap-1.5 px-1 text-caption font-bold', enough ? 'text-ink-2' : 'text-coral-deep dark:text-coral')}>
      <Zap className="size-4" fill="currentColor" strokeWidth={0} />
      {enough
        ? `Uses up to ${questions} energy. You have ${s.energy} of ${MAX_ENERGY}.`
        : s.energy === 0
          ? 'You are out of energy. It refills 1 every 20 minutes.'
          : `You have ${s.energy} energy, enough for ${s.energy} of the ${questions} questions.`}
    </p>
  )
}

function LevelDropdown({ course }: { course: Course }) {
  const { data, isError } = useTopicLevels(course.topicId ? course.id : undefined)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState<number | null>(null)
  const [error, setError] = useState('')
  const navigate = useNavigate()
  const qc = useQueryClient()
  if (!course.topicId || isError || !data?.levels?.length) return null
  const levels = [...data.levels].sort((a, b) => a.level - b.level)
  const CurrentIcon = LEVEL_ICONS[course.level - 1]

  async function pick(entry: TopicLevels['levels'][number]) {
    setError('')
    if (entry.level === course.level) return
    if (entry.status === 'ready' && entry.courseId) {
      setBusy(entry.level)
      try {
        await useContent.getState().hydrate(entry.courseId)
        navigate(`/course/${encodeURIComponent(entry.courseId)}`, { replace: true })
        setOpen(false)
      } catch {
        setError('That level could not be loaded. Check your connection and try again.')
      } finally {
        setBusy(null)
      }
      return
    }
    if (entry.status === 'failed') {
      setBusy(entry.level)
      try {
        const res = await api.post<{ status?: string; course?: Course }>(
          `courses/${encodeURIComponent(course.id)}/levels/${entry.level}/materialize`, {}, { timeoutMs: AI_TIMEOUT_MS },
        )
        if (res.course) {
          useContent.getState().add(res.course)
          navigate(`/course/${encodeURIComponent(res.course.id)}`, { replace: true })
        }
        await qc.invalidateQueries({ queryKey: ['levels', course.id] })
      } catch (err) {
        if (err instanceof ApiError && err.isLearnerLimit) useUI.getState().openPaywall('aiQuota')
        else setError(errorMessage(err))
      } finally {
        setBusy(null)
      }
    }
  }

  return (
    <div className="mt-4 rounded-card bg-surface-alt">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center gap-3 p-3.5 text-left">
        <CurrentIcon className="size-5" style={{ color: LEVEL_COLORS[course.level - 1] }} strokeWidth={2.6} />
        <span className="flex-1">
          <span className="block text-[0.75rem] font-bold text-ink-3">Level</span>
          <span className="block font-extrabold">{levelTitle(course.level)}</span>
        </span>
        <ChevronDown className={cn('size-5 text-ink-2 transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <ul className="flex flex-col gap-1.5 px-2 pb-2">
          {levels.map((entry) => {
            const LIcon = LEVEL_ICONS[entry.level - 1]
            const lcolor = LEVEL_COLORS[entry.level - 1]
            const current = entry.level === course.level
            const unavailable = !['ready', 'building', 'failed'].includes(entry.status)
            return (
              <li key={entry.level}>
                <button
                  onClick={() => pick(entry)}
                  disabled={current || unavailable || entry.status === 'building' || busy !== null}
                  className={cn('flex w-full items-center gap-3 rounded-[14px] border-2 p-2.5 text-left', unavailable && 'opacity-50')}
                  style={current ? { borderColor: lcolor, background: `color-mix(in srgb, ${lcolor} 8%, transparent)` } : { borderColor: 'transparent' }}
                >
                  <span className="grid size-[30px] shrink-0 place-items-center rounded-full" style={{ background: `color-mix(in srgb, ${lcolor} 16%, transparent)`, color: lcolor }}>
                    <LIcon className="size-4" strokeWidth={2.6} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-caption font-black" style={{ color: lcolor }}>{levelTitle(entry.level)}</span>
                    <span className="block truncate text-caption font-bold">{entry.title}</span>
                    <span className="block text-[0.6875rem] text-ink-3">{compact(entry.openCount)} views, {compact(entry.playCount)} plays</span>
                  </span>
                  <span className="shrink-0 text-[0.75rem] font-extrabold text-ink-2">
                    {busy === entry.level ? 'Loading…'
                      : current ? <span className="flex items-center gap-1 text-primary-text"><CircleCheck className="size-4" /> You're here</span>
                        : entry.status === 'ready' ? <ChevronRight className="size-4" />
                          : entry.status === 'building' ? 'Writing…'
                            : entry.status === 'failed' ? <span className="flex items-center gap-1 text-secondary"><RotateCw className="size-3.5" /> Retry</span>
                              : 'Coming soon'}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {error && <p role="alert" className="px-3.5 pb-3 text-caption font-bold text-coral-deep dark:text-coral">{error}</p>}
    </div>
  )
}

function CourseSkeleton() {
  return (
    <div className="grid gap-5 pt-4 lg:grid-cols-2" aria-busy="true" aria-label="Loading course">
      <div className="flex flex-col gap-4">
        <Skeleton className="h-56 !rounded-card" />
        <Skeleton className="h-14 !rounded-button" />
        <Skeleton className="h-14 !rounded-button" />
      </div>
      <div className="flex flex-col gap-2.5">
        {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-16 !rounded-button" />)}
      </div>
    </div>
  )
}
