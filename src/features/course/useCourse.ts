import { ApiError } from '@/api/errors'
import type { Course } from '@/api/types'
import { isStub, useContent } from '@/game/content'
import { useEffect, useState } from 'react'

/** A course with its content, fetched if the library only has its catalog row. */
export function useCourse(id: string | undefined): { course: Course | undefined; loading: boolean; error: ApiError | null; retry: () => void } {
  const course = useContent((s) => (id ? s.courses[id] : undefined))
  const [error, setError] = useState<ApiError | null>(null)
  const [attempt, setAttempt] = useState(0)
  const stub = isStub(course)

  useEffect(() => {
    if (!id || !stub) return
    let cancelled = false
    setError(null)
    useContent
      .getState()
      .hydrate(id)
      .then((c) => {
        if (!cancelled && isStub(c)) setError(new ApiError({ status: 404, message: 'This course has no lessons or quiz questions yet.' }))
      })
      .catch((e) => !cancelled && setError(e instanceof ApiError ? e : new ApiError({ status: 0, network: true })))
    return () => {
      cancelled = true
    }
  }, [id, stub, attempt])

  return { course, loading: stub && !error, error, retry: () => setAttempt((a) => a + 1) }
}
