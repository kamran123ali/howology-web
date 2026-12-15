// Server-sent events over POST, used by /ai/topics and /ai/tutor.
// `EventSource` only does GET, so this reads the fetch body stream directly.

import { apiUrl, baseHeaders, recoverSession } from './client'
import { ApiError, parseErrorBody } from './errors'

const STREAM_TIMEOUT_MS = 120_000

/**
 * Splits a text stream into SSE `data:` payloads. Exactly one leading space
 * is stripped: tutor tokens carry their own spacing and must keep it.
 * Exported for tests.
 */
export function createSseParser(onData: (data: string) => void) {
  let buffer = ''
  const handleLine = (line: string) => {
    if (!line.startsWith('data:')) return
    let data = line.slice(5)
    if (data.startsWith(' ')) data = data.slice(1)
    onData(data)
  }
  return {
    push(chunk: string) {
      buffer += chunk
      let idx: number
      while ((idx = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, idx).replace(/\r$/, '')
        buffer = buffer.slice(idx + 1)
        handleLine(line)
      }
    },
    flush() {
      if (buffer) handleLine(buffer.replace(/\r$/, ''))
      buffer = ''
    },
  }
}

async function open(path: string, body: unknown, signal: AbortSignal): Promise<Response> {
  try {
    return await fetch(apiUrl(path), {
      method: 'POST',
      headers: { ...baseHeaders(), 'Content-Type': 'application/json', Accept: 'text/event-stream' },
      body: JSON.stringify(body ?? {}),
      signal,
    })
  } catch (err) {
    if (signal.aborted && (err as Error).name !== 'TimeoutError') throw err
    throw new ApiError({ status: 0, network: true })
  }
}

/**
 * POSTs `body` and calls `onData` for each event until `[DONE]`.
 * Unlike the iOS client this also reads error bodies on a non-2xx response
 * and refreshes an expired token once before giving up.
 */
export async function streamSse(
  path: string,
  body: unknown,
  onData: (data: string) => void,
  signal?: AbortSignal,
): Promise<void> {
  const timeout = AbortSignal.timeout(STREAM_TIMEOUT_MS)
  const combined = signal ? AbortSignal.any([signal, timeout]) : timeout

  let res = await open(path, body, combined)
  if (res.status === 401 && (await recoverSession())) res = await open(path, body, combined)
  if (!res.ok) throw parseErrorBody(res.status, await res.text())
  if (!res.body) throw new ApiError({ status: 0, network: true })

  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let done = false
  const parser = createSseParser((data) => {
    if (done) return
    if (data === '[DONE]') {
      done = true
      return
    }
    onData(data)
  })
  try {
    while (!done) {
      const chunk = await reader.read()
      if (chunk.done) break
      parser.push(decoder.decode(chunk.value, { stream: true }))
    }
    parser.flush()
  } catch (err) {
    if (signal?.aborted) throw err
    throw new ApiError({ status: 0, network: true })
  } finally {
    reader.cancel().catch(() => {})
  }
}
