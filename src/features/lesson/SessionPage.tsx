// The focused learning mode: read each lesson, then take the quiz.
// Step order and what gets recorded follow the iOS Features/Lesson/SessionView.swift.

import { useUI } from '@/app/ui'
import type { Course } from '@/api/types'
import { BlockView } from '@/content/BlockView'
import { EmptyState } from '@/design/bits'
import { Button } from '@/design/Button'
import { Skeleton } from '@/design/Card'
import { ProgressBar } from '@/design/Progress'
import { withAiConsent } from '@/features/ask/AIDisclosure'
import { useCourse } from '@/features/course/useCourse'
import { QuizRunner } from '@/features/quiz/QuizRunner'
import { LESSON_READING_XP, MAX_READ_MS, MIN_READ_MS } from '@/game/constants'
import { usePath } from '@/game/path'
import type { QuizKind } from '@/game/quizSession'
import { isLessonDone, useGame } from '@/game/store'
import { flushOutbox, sendSignal } from '@/game/sync'
import { playCue } from '@/lib/sound'
import { MessagesSquare, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { toast } from 'sonner'

/** Counts time the lesson is actually on screen. */
function useReadingTimer(key: string) {
  const total = useRef(0)
  const since = useRef<number | null>(null)
  useEffect(() => {
    total.current = 0
    since.current = document.visibilityState === 'visible' ? Date.now() : null
    const onVis = () => {
      if (document.visibilityState === 'visible') since.current = Date.now()
      else if (since.current) {
        total.current += Date.now() - since.current
        since.current = null
      }
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [key])
  return useCallback(() => {
    const ms = total.current + (since.current ? Date.now() - since.current : 0)
    total.current = 0
    since.current = null
    return ms
  }, [])
}

export function SessionPage() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const { course, loading, error, retry } = useCourse(id)
  const navigate = useNavigate()

  if (!course || (loading && !course.lessons?.length && !course.quiz?.length)) {
    if (error) {
      return (
        <div className="grid min-h-dvh place-items-center">
          <EmptyState mood="sad" title="Content unavailable" message="That topic could not be loaded. Check your connection and try again." action="Try again" onAction={retry} />
        </div>
      )
    }
    return (
      <div className="mx-auto flex min-h-dvh max-w-[720px] flex-col gap-4 px-4 pt-20" aria-busy="true" aria-label="Loading lesson">
        <Skeleton className="h-9 w-2/3" />
        <Skeleton className="h-28" />
        <Skeleton className="h-48" />
      </div>
    )
  }

  const kind = (params.get('kind') as QuizKind) || 'course'
  const quizOnly = params.get('mode') === 'quiz'
  return (
    <Session
      key={course.id}
      course={course}
      quizOnly={quizOnly}
      kind={kind}
      startIndex={Number(params.get('lesson') ?? 0) || 0}
      onLeave={() => (kind === 'daily' ? navigate('/', { replace: true }) : navigate(`/course/${encodeURIComponent(course.id)}`, { replace: true }))}
      onExplore={(next) => navigate(`/course/${encodeURIComponent(next.id)}/session?mode=quiz`, { replace: true })}
    />
  )
}

function Session({
  course, quizOnly, kind, startIndex, onLeave, onExplore,
}: { course: Course; quizOnly: boolean; kind: QuizKind; startIndex: number; onLeave: () => void; onExplore: (c: Course) => void }) {
  const lessons = course.lessons ?? []
  const quiz = course.quiz ?? []
  const skipLessons = quizOnly || lessons.length === 0
  const [phase, setPhase] = useState<'lesson' | 'quiz'>(skipLessons ? 'quiz' : 'lesson')
  const [index, setIndex] = useState(Math.min(Math.max(0, startIndex), Math.max(0, lessons.length - 1)))
  const openTutor = useUI((u) => u.openTutor)
  const lesson = lessons[index]
  const readMs = useReadingTimer(`${course.id}:${index}:${phase}`)
  const scroller = useRef<HTMLDivElement>(null)

  useEffect(() => {
    useGame.getState().enqueue('courseStarted', { courseId: course.id, mode: skipLessons ? 'quiz' : 'lesson' })
  }, [course.id, skipLessons])

  // Leaving a lesson part-way still records the time spent reading it.
  const lessonRef = useRef<{ id: string; active: boolean } | null>(null)
  lessonRef.current = phase === 'lesson' && lesson ? { id: lesson.id, active: true } : null
  const recordView = useCallback(
    (lessonId: string, completed: boolean) => {
      const ms = readMs()
      if (ms < MIN_READ_MS) return
      useGame.getState().enqueue('lessonViewed', { courseId: course.id, lessonId, durationMs: Math.min(MAX_READ_MS, Math.max(0, ms)), completed })
    },
    [course.id, readMs],
  )
  useEffect(
    () => () => {
      if (lessonRef.current?.active) recordView(lessonRef.current.id, false)
      void flushOutbox()
    },
    [recordView],
  )

  function next() {
    if (!lesson) return
    recordView(lesson.id, true)
    const g = useGame.getState()
    if (!isLessonDone(g, course.id, lesson.id)) {
      const gained = g.addXP(LESSON_READING_XP)
      g.completeLesson(lesson.id, course.id, lessons.map((l) => l.id), LESSON_READING_XP)
      sendSignal('lessonCompleted', course.id)
      if (lessons.every((l) => isLessonDone(useGame.getState(), course.id, l.id))) sendSignal('courseCompleted', course.id)
      toast.success(`Lesson complete: +${gained} XP`)
      playCue('correct')
      void usePath.getState().ensureCurrentReady()
      void flushOutbox()
    }
    if (index + 1 < lessons.length) {
      setIndex(index + 1)
      scroller.current?.scrollTo({ top: 0 })
      window.scrollTo({ top: 0 })
    } else if (quiz.length) {
      setPhase('quiz')
      window.scrollTo({ top: 0 })
    } else {
      toast.message("You've completed the available lessons. Quiz questions are coming soon.")
      onLeave()
    }
  }

  if (phase === 'quiz') {
    if (!quiz.length) {
      return (
        <div className="grid min-h-dvh place-items-center">
          <EmptyState mood="think" title="No quiz yet" message="This course has no quiz questions yet." action="Back" onAction={onLeave} />
        </div>
      )
    }
    return <QuizRunner course={course} kind={kind} onExit={onLeave} onDone={onLeave} onExplore={onExplore} />
  }

  const last = index === lessons.length - 1
  return (
    <div ref={scroller} className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-20 bg-bg/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-[720px] items-center gap-3 px-4">
          <button onClick={onLeave} aria-label="Close lesson" className="grid size-10 shrink-0 place-items-center rounded-full text-ink-2 hover:bg-surface">
            <X className="size-6" strokeWidth={2.8} />
          </button>
          <ProgressBar value={(index + 1) / (lessons.length + 1)} className="flex-1" label={`Lesson ${index + 1} of ${lessons.length}`} />
          <button
            onClick={() => withAiConsent(() => openTutor({ topic: course.title, level: course.level }))}
            className="flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-surface px-3.5 text-caption font-extrabold text-secondary shadow-soft"
          >
            <MessagesSquare className="size-4" strokeWidth={2.6} /> Ask Pip
          </button>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[720px] flex-1 flex-col px-5 pt-4">
        <AnimatePresence mode="wait">
          <motion.article
            key={lesson.id}
            initial={{ opacity: 0, x: 32 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -32 }}
            transition={{ type: 'spring', stiffness: 380, damping: 34 }}
            className="flex flex-col gap-5"
          >
            <div>
              <p className="font-extrabold text-secondary">Lesson {index + 1} of {lessons.length}</p>
              <h1 className="mt-1 text-[1.875rem] leading-tight font-black">{lesson.title}</h1>
            </div>
            {lesson.blocks.length === 0 ? (
              <p className="text-ink-2">This lesson is unavailable, but your other learning content is still ready.</p>
            ) : (
              lesson.blocks.map((block, i) => <BlockView key={block.id ?? i} block={block} />)
            )}
          </motion.article>
        </AnimatePresence>
        <div className="sticky bottom-0 -mx-5 mt-8 bg-linear-to-t from-bg from-70% to-transparent px-5 pt-8 pb-4">
          <Button size="lg" full onClick={next}>{last && quiz.length ? 'Start quiz' : last ? 'Finish' : 'Continue'}</Button>
        </div>
      </main>
    </div>
  )
}
