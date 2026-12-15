import type { Question } from '@/api/types'
import { fireEvent, render, screen } from '@testing-library/react'
import { QuestionView } from './QuestionView'
import { afterSync, tutorContext } from './tutorContext'

vi.mock('@/lib/sound', () => ({ playCue: vi.fn() }))

const q: Question = {
  id: 'g1', type: 'mcq', prompt: 'Which lands first?',
  options: ['Same time', 'Heavier first', 'Lighter first', 'Depends on colour'], answer: 0, explanation: 'They fall together.',
}

describe('QuestionView and the tutor', () => {
  it('offers the tutor after a wrong answer and passes the chosen option', () => {
    const onExplain = vi.fn()
    render(<QuestionView question={q} onDone={vi.fn()} onExplain={onExplain} />)
    fireEvent.click(screen.getByRole('radio', { name: /Heavier first/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Check' }))
    fireEvent.click(screen.getByRole('button', { name: /Ask the tutor about this/ }))
    expect(onExplain).toHaveBeenCalledTimes(1)
    expect(onExplain).toHaveBeenCalledWith('Heavier first')
    expect(screen.getByRole('button', { name: 'Continue' })).toBeInTheDocument()
  })

  it('before checking, "Explain this" opens the tutor with no chosen option', () => {
    const onExplain = vi.fn()
    render(<QuestionView question={q} onDone={vi.fn()} onExplain={onExplain} />)
    fireEvent.click(screen.getByRole('button', { name: /Explain this/ }))
    expect(onExplain).toHaveBeenCalledTimes(1)
    expect(onExplain.mock.calls[0]).toEqual([])
  })

  it('shows no tutor button after a correct answer', () => {
    render(<QuestionView question={q} onDone={vi.fn()} onExplain={vi.fn()} />)
    fireEvent.click(screen.getByRole('radio', { name: /Same time/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Check' }))
    expect(screen.queryByRole('button', { name: /Ask the tutor about this/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /Explain this/ })).toBeNull()
  })
})

describe('tutorContext', () => {
  it('lists the question and choices', () => {
    expect(tutorContext(q)).toBe('Question: Which lands first?\nChoices:\n  A. Same time\n  B. Heavier first\n  C. Lighter first\n  D. Depends on colour')
  })
  it('tells the tutor which mix-up the chosen option is tagged with', () => {
    const labelled = { ...q, misconceptions: [null, 'heavier things fall faster', null, null] }
    const out = tutorContext(labelled, 'Heavier first')
    expect(out).toContain('Course note: this choice is tagged with the mix-up "heavier things fall faster".')
    expect(out.indexOf('I chose: Heavier first')).toBeLessThan(out.indexOf('Course note'))
  })
  it('adds no course note when the chosen option carries no label', () => {
    const labelled = { ...q, misconceptions: [null, 'heavier things fall faster', null, null] }
    expect(tutorContext(labelled, 'Lighter first')).not.toContain('Course note')
    expect(tutorContext(q, 'Heavier first')).not.toContain('Course note')
  })
  it('adds what was chosen and asks for help without the answer', () => {
    const out = tutorContext(q, 'Heavier first')
    expect(out).toContain('I chose: Heavier first')
    expect(out.endsWith('It was marked wrong. Help me see why, without telling me the answer.')).toBe(true)
  })
})

describe('afterSync', () => {
  it('runs the action only after the pending sync settles', async () => {
    let release!: () => void
    const pending = new Promise<void>((r) => { release = r })
    const then = vi.fn()
    const done = afterSync(pending, then)
    await Promise.resolve()
    expect(then).not.toHaveBeenCalled()
    release()
    await done
    expect(then).toHaveBeenCalledTimes(1)
  })
  it('still runs the action when the sync fails', async () => {
    const then = vi.fn()
    await afterSync(Promise.reject(new Error('offline')), then)
    expect(then).toHaveBeenCalledTimes(1)
  })
})
