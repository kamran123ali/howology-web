import { fireEvent, render, screen } from '@testing-library/react'
import { MixUpsSection } from './MixUps'

const hooks = vi.hoisted(() => ({
  data: null as unknown,
  resolve: vi.fn(),
  remove: vi.fn(),
}))
vi.mock('@/api/queries', () => ({
  useMisconceptions: () => ({ data: hooks.data, isLoading: false }),
  useResolveMisconception: () => ({ mutate: hooks.resolve, isPending: false }),
  useRemoveMisconception: () => ({ mutate: hooks.remove, isPending: false }),
}))

const items = [
  { id: 'm1', label: 'heavier objects fall faster', topic: 'Gravity and Falling Objects', skillTag: 'gravity.falling', count: 3, firstSeenAt: '2026-12-10T10:00:00Z', lastSeenAt: new Date().toISOString(), resolvedAt: null, resolvedBy: null },
  { id: 'm2', label: 'the Moon has no gravity', topic: 'Gravity and Falling Objects', skillTag: 'gravity.mass-weight', count: 1, firstSeenAt: '2026-12-01T10:00:00Z', lastSeenAt: '2026-12-01T10:00:00Z', resolvedAt: '2026-12-02T10:00:00Z', resolvedBy: 'learner' },
]

describe('MixUpsSection', () => {
  beforeEach(() => { hooks.resolve.mockReset(); hooks.remove.mockReset() })

  it('lists active mix-ups with how often they were seen, and resolved ones under Sorted out', () => {
    hooks.data = { enabled: true, items }
    render(<MixUpsSection />)
    expect(screen.getByText('What I tend to mix up')).toBeInTheDocument()
    expect(screen.getByText('Heavier objects fall faster')).toBeInTheDocument()
    expect(screen.getByText(/Seen 3×/)).toBeInTheDocument()
    expect(screen.getByText('Sorted out')).toBeInTheDocument()
    expect(screen.getByText('The Moon has no gravity')).toBeInTheDocument()
  })

  it('"I get it now" resolves that item and "Remove" removes it', () => {
    hooks.data = { enabled: true, items }
    render(<MixUpsSection />)
    fireEvent.click(screen.getByRole('button', { name: /I get it now/ }))
    expect(hooks.resolve).toHaveBeenCalledWith('m1')
    fireEvent.click(screen.getAllByRole('button', { name: /^Remove/ })[0])
    expect(hooks.remove).toHaveBeenCalledWith('m1')
  })

  it('shows the empty state when nothing has been recorded', () => {
    hooks.data = { enabled: true, items: [] }
    render(<MixUpsSection />)
    expect(screen.getByText(/Nothing yet\. When a quiz answer is wrong/)).toBeInTheDocument()
  })

  it('renders nothing when the loop is off', () => {
    hooks.data = { enabled: false, items }
    const { container } = render(<MixUpsSection />)
    expect(container).toBeEmptyDOMElement()
  })
})
