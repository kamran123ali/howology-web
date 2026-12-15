import { clearTokens, saveTokens } from '@/auth/tokens'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { useMisconceptions, useRemoveMisconception, useResolveMisconception } from './queries'
import type { MisconceptionsResponse } from './types'

/** The profile's "what I tend to mix up" data: read it, mark one as understood, remove one. */
describe('misconception hooks', () => {
  const fetchMock = vi.fn()
  const pathOf = (call: unknown[]) => new URL(String(call[0])).pathname
  const methodOf = (call: unknown[]) => (call[1] as RequestInit).method
  const response: MisconceptionsResponse = {
    enabled: true,
    items: [{ id: 'm1', label: 'heavier objects fall faster', topic: 'Gravity', skillTag: 'gravity.falling', count: 2, firstSeenAt: 'a', lastSeenAt: 'b', resolvedAt: null, resolvedBy: null }],
  }

  beforeEach(() => {
    localStorage.clear()
    clearTokens()
    saveTokens({ accessToken: 'tok', refreshToken: 'r1', isGuest: true })
    fetchMock.mockReset()
    fetchMock.mockImplementation(async (url: string, init: RequestInit) => {
      const path = new URL(url).pathname
      if (path === '/v1/me/misconceptions' && init.method === 'GET') return new Response(JSON.stringify(response), { status: 200, headers: { 'Content-Type': 'application/json' } })
      return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { 'Content-Type': 'application/json' } })
    })
    vi.stubGlobal('fetch', fetchMock)
  })
  afterEach(() => vi.unstubAllGlobals())

  function wrapper() {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    return { client, Wrapper: ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider> }
  }

  it('reads the learner\'s mix-ups from me/misconceptions', async () => {
    const { Wrapper } = wrapper()
    const { result } = renderHook(() => useMisconceptions(), { wrapper: Wrapper })
    await waitFor(() => expect(result.current.data).toEqual(response))
    expect(fetchMock.mock.calls.map(pathOf)).toContain('/v1/me/misconceptions')
  })

  it('resolve posts to :id/resolve and refetches the list', async () => {
    const { Wrapper } = wrapper()
    const { result } = renderHook(() => ({ list: useMisconceptions(), resolve: useResolveMisconception() }), { wrapper: Wrapper })
    await waitFor(() => expect(result.current.list.data).toBeDefined())
    const before = fetchMock.mock.calls.filter((c) => pathOf(c) === '/v1/me/misconceptions').length
    await act(() => result.current.resolve.mutateAsync('m1'))
    const post = fetchMock.mock.calls.find((c) => pathOf(c) === '/v1/me/misconceptions/m1/resolve')
    expect(post && methodOf(post)).toBe('POST')
    await waitFor(() => expect(fetchMock.mock.calls.filter((c) => pathOf(c) === '/v1/me/misconceptions').length).toBe(before + 1))
  })

  it('remove sends DELETE :id', async () => {
    const { Wrapper } = wrapper()
    const { result } = renderHook(() => useRemoveMisconception(), { wrapper: Wrapper })
    await act(() => result.current.mutateAsync('m1'))
    const del = fetchMock.mock.calls.find((c) => pathOf(c) === '/v1/me/misconceptions/m1')
    expect(del && methodOf(del)).toBe('DELETE')
  })
})
