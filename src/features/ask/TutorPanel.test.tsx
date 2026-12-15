import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { StrictMode } from 'react'
import { TutorChat } from './TutorPanel'

vi.mock('@/api/sse', () => ({
  streamSse: vi.fn(async (_path: string, _body: unknown, onData: (d: string) => void, signal?: AbortSignal) => {
    await new Promise((r) => setTimeout(r, 20))
    if (signal?.aborted) throw new DOMException('aborted', 'AbortError')
    onData('Think about what mass actually measures.')
  }),
}))

describe('TutorChat primed from a quiz question', () => {
  it('still delivers the first reply when StrictMode unmounts and remounts the panel', async () => {
    const qc = new QueryClient()
    render(
      <StrictMode>
        <QueryClientProvider client={qc}>
          <TutorChat context={{ question: 'Question: Which lands first?', topic: 'Gravity' }} onClose={() => {}} />
        </QueryClientProvider>
      </StrictMode>,
    )
    expect(await screen.findByText('Think about what mass actually measures.', {}, { timeout: 1500 })).toBeInTheDocument()
    // The aborted first attempt leaves no trace: one question bubble, one reply, no spinner.
    expect(screen.getAllByText('Help me with this question')).toHaveLength(1)
    expect(screen.queryByLabelText('Pip is thinking')).toBeNull()
  })
})
