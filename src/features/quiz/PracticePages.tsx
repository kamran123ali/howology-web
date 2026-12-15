// Quizzes that aren't tied to one course: weak-spot practice and exam mode.

import { api } from '@/api/client'
import { useWeakPractice } from '@/api/queries'
import type { Course, Question } from '@/api/types'
import { EmptyState } from '@/design/bits'
import { Skeleton } from '@/design/Card'
import { isStub, useContent } from '@/game/content'
import { shuffled } from '@/game/grading'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { QuizRunner } from './QuizRunner'

function virtualCourse(id: string, title: string, summary: string, quiz: Question[]): Course {
  return { id, title, summary, domain: 'Science', level: 2, estMinutes: 5, source: 'authored', skillTags: [], lessons: [], quiz, flashcards: [] }
}

function Loading() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-[720px] flex-col gap-4 px-4 pt-20" aria-busy="true" aria-label="Preparing quiz">
      <Skeleton className="h-9 w-2/3" />
      {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-16 !rounded-button" />)}
    </div>
  )
}

export function PracticePage() {
  const { data, isLoading } = useWeakPractice()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const leave = () => {
    void qc.invalidateQueries({ queryKey: ['practice-weak'] })
    navigate('/', { replace: true })
  }
  // Freeze the question set once loaded so a background refetch can't swap it mid-quiz.
  const [questions, setQuestions] = useState<Question[] | null>(null)
  useEffect(() => {
    if (!questions && data?.questions?.length) setQuestions(data.questions)
  }, [data, questions])

  if (isLoading && !questions) return <Loading />
  if (!questions?.length) {
    return (
      <div className="grid min-h-dvh place-items-center">
        <EmptyState mood="thumbsUp" title="No weak spots right now" message="Answer a few more quiz questions and Pip will find what to practise." action="Back to Learn" onAction={leave} />
      </div>
    )
  }
  return (
    <QuizRunner
      course={virtualCourse('practice-weak', 'Weak spots practice', 'Practice like this is what moves mastery.', questions)}
      kind="weakSkills"
      onExit={leave}
      onDone={leave}
    />
  )
}

export function ExamPage() {
  const navigate = useNavigate()
  const [questions, setQuestions] = useState<Question[] | null>(null)
  const [failed, setFailed] = useState(false)
  const leave = () => navigate('/quizzes', { replace: true })

  useEffect(() => {
    let cancelled = false
    async function build() {
      const content = useContent.getState()
      const pool = () => Object.values(useContent.getState().courses).flatMap((c) => c.quiz ?? [])
      if (pool().length < 10) {
        // Pull in a handful of courses so the exam has a real mix.
        const stubs = shuffled(Object.values(content.courses).filter((c) => isStub(c) && (c.quizCount ?? 1) > 0)).slice(0, 6)
        if (stubs.length) {
          const full = await api.get<Course[] | { courses: Course[] }>('courses', { ids: stubs.map((c) => c.id).join(',') }).catch(() => [])
          content.addMany(Array.isArray(full) ? full : (full.courses ?? []))
        }
      }
      const picked = shuffled(pool()).slice(0, 10)
      if (cancelled) return
      if (picked.length) setQuestions(picked)
      else setFailed(true)
    }
    void build()
    return () => {
      cancelled = true
    }
  }, [])

  if (failed) {
    return (
      <div className="grid min-h-dvh place-items-center">
        <EmptyState mood="sad" title="The exam could not be prepared" message="Check your connection and try again." action="Back to quizzes" onAction={leave} />
      </div>
    )
  }
  if (!questions) return <Loading />
  return <QuizRunner course={virtualCourse('exam-mixed', 'Exam mode', 'A mixed exam across science.', questions)} onExit={leave} onDone={leave} />
}
