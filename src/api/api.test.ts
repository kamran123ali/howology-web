import { clearTokens, loadTokens, saveTokens } from '@/auth/tokens'
import { createTopicCollector, OffTopicError } from '@/features/ask/askTopic'
import { api, onSessionEvent } from './client'
import { ApiError, parseErrorBody } from './errors'
import { createSseParser } from './sse'

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

describe('SSE parser', () => {
  function collect(chunks: string[]): string[] {
    const out: string[] = []
    const parser = createSseParser((d) => out.push(d))
    chunks.forEach((c) => parser.push(c))
    parser.flush()
    return out
  }

  it('strips exactly one leading space so tokens keep their own spacing', () => {
    expect(collect(['data: Hello\n\n', 'data:  world\n\n'])).toEqual(['Hello', ' world'])
  })

  it('joins events split across network chunks', () => {
    expect(collect(['data: Hel', 'lo\n\nda', 'ta: [DONE]\n\n'])).toEqual(['Hello', '[DONE]'])
  })

  it('ignores comments and handles CRLF', () => {
    expect(collect([': keep-alive\r\n', 'data: a\r\n\r\n'])).toEqual(['a'])
  })
})

describe('topic stream collector', () => {
  it('reports progress lines once and reassembles a course split across events', () => {
    const progress: string[] = []
    const c = createTopicCollector((l) => progress.push(l))
    c.push('Checking the topic…')
    c.push('Checking the topic…')
    c.push('Writing lessons…')
    c.push('{"id":"c1","title":"Stars",')
    c.push('"lessons":[],"quiz":[]}')
    expect(progress).toEqual(['Checking the topic…', 'Writing lessons…'])
    expect(c.result()).toMatchObject({ id: 'c1', title: 'Stars' })
  })

  it('turns a quota refusal into a limit error', () => {
    const c = createTopicCollector(() => {})
    c.push('{"code":"ai.topic_limit","message":"Daily limit reached"}')
    try {
      c.result()
      throw new Error('should have thrown')
    } catch (e) {
      expect(e).toBeInstanceOf(ApiError)
      expect((e as ApiError).isLearnerLimit).toBe(true)
    }
  })

  it('treats a busy service as retryable, not as a paywall moment', () => {
    const c = createTopicCollector(() => {})
    c.push('{"code":"ai.budget_exhausted"}')
    try {
      c.result()
      throw new Error('should have thrown')
    } catch (e) {
      expect((e as ApiError).isLearnerLimit).toBe(false)
      expect((e as ApiError).isBusy).toBe(true)
    }
  })

  it('offers science topics when the question is off-topic', () => {
    const c = createTopicCollector(() => {})
    c.push('{"error":"Not science","suggestions":["Volcanoes"]}')
    expect(() => c.result()).toThrow(OffTopicError)
  })
})

describe('error envelope', () => {
  it('reads code, message and quota detail', () => {
    const e = parseErrorBody(403, JSON.stringify({ code: 'ai.tutor_limit', message: 'Done for today', limit: 20, used: 20 }))
    expect(e).toMatchObject({ status: 403, code: 'ai.tutor_limit', message: 'Done for today', limit: 20, used: 20 })
    expect(e.isLearnerLimit).toBe(true)
  })

  it('joins validation messages and survives a non-JSON body', () => {
    expect(parseErrorBody(400, JSON.stringify({ message: ['a must be a string', 'b is required'] })).message).toBe('a must be a string. b is required')
    expect(parseErrorBody(502, '<html>Bad gateway</html>').code).toBe('http.502')
  })
})

describe('session recovery', () => {
  const fetchMock = vi.fn()

  beforeEach(() => {
    localStorage.clear()
    clearTokens()
    fetchMock.mockReset()
    vi.stubGlobal('fetch', fetchMock)
  })
  afterEach(() => vi.unstubAllGlobals())

  const pathOf = (call: unknown[]) => new URL(String(call[0])).pathname
  const authOf = (call: unknown[]) => (call[1] as RequestInit).headers as Record<string, string>

  it('refreshes once and retries when the access token is rejected', async () => {
    saveTokens({ accessToken: 'old', refreshToken: 'r1', isGuest: false })
    fetchMock
      .mockResolvedValueOnce(json(401, { code: 'auth.invalid_token' }))
      .mockResolvedValueOnce(json(200, { userId: 'u', accessToken: 'new', refreshToken: 'r2', isGuest: false }))
      .mockResolvedValueOnce(json(200, { ok: true }))

    await expect(api.get('me/state')).resolves.toEqual({ ok: true })
    expect(fetchMock.mock.calls.map(pathOf)).toEqual(['/v1/me/state', '/v1/auth/refresh', '/v1/me/state'])
    expect(authOf(fetchMock.mock.calls[2]).Authorization).toBe('Bearer new')
    expect(loadTokens()).toMatchObject({ accessToken: 'new', refreshToken: 'r2' })
  })

  it('shares one refresh between requests that fail together', async () => {
    saveTokens({ accessToken: 'old', refreshToken: 'r1', isGuest: false })
    fetchMock.mockImplementation(async (url: string, init: RequestInit) => {
      const path = new URL(String(url)).pathname
      if (path === '/v1/auth/refresh') return json(200, { userId: 'u', accessToken: 'new', refreshToken: 'r2', isGuest: false })
      const auth = (init.headers as Record<string, string>).Authorization
      return auth === 'Bearer new' ? json(200, { path }) : json(401, { code: 'auth.invalid_token' })
    })
    await Promise.all([api.get('quests'), api.get('wallet'), api.get('path')])
    expect(fetchMock.mock.calls.filter((c) => pathOf(c) === '/v1/auth/refresh')).toHaveLength(1)
  })

  it('quietly starts a new guest when a guest session can no longer be refreshed', async () => {
    saveTokens({ accessToken: 'old', refreshToken: 'r1', isGuest: true })
    const events: string[] = []
    const off = onSessionEvent((e) => events.push(e))
    fetchMock
      .mockResolvedValueOnce(json(401, { code: 'auth.invalid_token' }))
      .mockResolvedValueOnce(json(401, { code: 'auth.invalid_token' }))
      .mockResolvedValueOnce(json(201, { userId: 'g2', accessToken: 'guest2', refreshToken: 'gr2', isGuest: true }))
      .mockResolvedValueOnce(json(200, { ok: true }))
    await expect(api.get('me/state')).resolves.toEqual({ ok: true })
    expect(fetchMock.mock.calls.map(pathOf)).toEqual(['/v1/me/state', '/v1/auth/refresh', '/v1/session/anonymous', '/v1/me/state'])
    expect(events).toEqual(['guest-renewed'])
    off()
  })

  it('signs an account out, and tells the app, when its refresh token is refused', async () => {
    saveTokens({ accessToken: 'old', refreshToken: 'r1', isGuest: false })
    const events: string[] = []
    const off = onSessionEvent((e) => events.push(e))
    fetchMock.mockResolvedValue(json(401, { code: 'auth.invalid_token', message: 'Session expired' }))
    await expect(api.get('me/state')).rejects.toMatchObject({ status: 401 })
    expect(events).toEqual(['expired'])
    expect(loadTokens()).toBeNull()
    off()
  })

  it('does not treat a network failure as a rejected session', async () => {
    saveTokens({ accessToken: 'tok', refreshToken: 'r1', isGuest: false })
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))
    await expect(api.get('me/state')).rejects.toMatchObject({ network: true })
    expect(loadTokens()).toMatchObject({ accessToken: 'tok' })
  })

  it('never tries to refresh for the sign-in calls themselves', async () => {
    fetchMock.mockResolvedValueOnce(json(401, { message: 'Invalid credentials' }))
    await expect(api.post('auth/login', { email: 'a@b.c', password: 'x' })).rejects.toMatchObject({ status: 401 })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('always sends a JSON body on writes, and identifies itself as the web client', async () => {
    fetchMock.mockResolvedValueOnce(json(200, {}))
    await api.post('auth/email/resend')
    const init = fetchMock.mock.calls[0][1] as RequestInit
    expect(init.body).toBe('{}')
    expect(authOf(fetchMock.mock.calls[0])['X-Platform']).toBe('web')
    expect(authOf(fetchMock.mock.calls[0])['X-Device-Id'].length).toBeGreaterThanOrEqual(8)
  })
})
