// Asking Pip for a new mini-course. The server streams progress lines and
// then the course as JSON (possibly split across events).
// Ported from the iOS Services/TopicService.swift.

import { ApiError } from '@/api/errors'
import { streamSse } from '@/api/sse'
import type { Course } from '@/api/types'

export const DEFAULT_SUGGESTIONS = ['Black holes', 'How vaccines work', 'The water cycle', 'Quantum entanglement', 'Photosynthesis', 'Volcanoes']

export class OffTopicError extends Error {
  suggestions: string[]
  constructor(message: string, suggestions: string[]) {
    super(message)
    this.name = 'OffTopicError'
    this.suggestions = suggestions
  }
}

interface Refusal {
  error?: string
  message?: string
  suggestions?: string[]
  code?: string
  resetsAt?: string
}

/** Splits stream events into progress lines and the trailing JSON document. Exported for tests. */
export function createTopicCollector(onProgress: (line: string) => void) {
  let json = ''
  const seen = new Set<string>()
  return {
    push(data: string) {
      // Once the JSON starts, everything after it belongs to it.
      if (json || data.trimStart().startsWith('{')) {
        json += data
        return
      }
      const line = data.trim()
      if (line && !seen.has(line)) {
        seen.add(line)
        onProgress(line)
      }
    },
    result(): Course {
      let body: (Course & Refusal) | null = null
      try {
        body = json ? JSON.parse(json) : null
      } catch {
        body = null
      }
      if (!body) throw new ApiError({ status: 0, code: 'ai.unavailable', message: 'Pip could not finish that course. Try again in a moment.' })
      if (body.id && body.title) return body
      const code = body.code
      const message = body.message ?? body.error ?? "Let's pick a science topic!"
      if (code && /^ai\.[a-z_]+_limit$/.test(code)) throw new ApiError({ status: 403, code, message, resetsAt: body.resetsAt })
      if (code === 'ai.budget_exhausted' || code === 'ai.unavailable') {
        throw new ApiError({ status: 503, code, message: body.message ?? 'Pip is busy right now. Try again in a little while.' })
      }
      throw new OffTopicError(message, body.suggestions?.length ? body.suggestions : DEFAULT_SUGGESTIONS)
    },
  }
}

export async function generateTopic(
  query: string, level: number, force: boolean, onProgress: (line: string) => void, signal?: AbortSignal,
): Promise<Course> {
  const collector = createTopicCollector(onProgress)
  await streamSse('ai/topics', { query: query.trim(), level, ...(force ? { force: true } : {}) }, (d) => collector.push(d), signal)
  return collector.result()
}
