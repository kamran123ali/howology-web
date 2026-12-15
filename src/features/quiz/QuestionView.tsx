// One question: prompt, picture, the answer controls for its type, then
// feedback. Behaviour follows the iOS Features/Quiz/QuestionView.swift.

import type { Question } from '@/api/types'
import { Diagram } from '@/content/Diagram'
import { Attribution, mediaUrl } from '@/content/Media'
import { SimBlock } from '@/content/Sims'
import { Button } from '@/design/Button'
import { Markdown } from '@/design/Markdown'
import { Pip } from '@/design/Pip'
import {
  BLANK, canCheck, chosenText, correctAnswerText, emptyResponse, fillBank, grade, isAnswerable, matchPairs, matchRights,
  orderAnswer, orderBank, shuffled, type Response,
} from '@/game/grading'
import type { SubmitInput } from '@/game/quizSession'
import { cn } from '@/lib/cn'
import { playCue } from '@/lib/sound'
import { ArrowRight, Check, Lightbulb, MessageCircleQuestion, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'

export interface QuestionViewProps {
  question: Question
  onDone: (result: SubmitInput) => void
  /**
   * Opens the tutor with this question as context. After a wrong answer it is
   * called with the option the learner chose, so the tutor can start from the
   * mix-up behind it.
   */
  onExplain?: (chosen?: string) => void
  /** Shown instead of "Continue" on the last step of a flow. */
  continueLabel?: string
}

type Phase = 'answering' | 'checked'

export function QuestionView({ question: q, onDone, onExplain, continueLabel = 'Continue' }: QuestionViewProps) {
  const [response, setResponse] = useState<Response>(() => emptyResponse(q))
  const [phase, setPhase] = useState<Phase>('answering')
  const [correct, setCorrect] = useState(false)
  const [hintsUsed, setHintsUsed] = useState(0)
  const [eliminated, setEliminated] = useState<number[]>([])
  const startedAt = useRef(Date.now())
  const answerable = isAnswerable(q)
  const checked = phase === 'checked'
  const ready = canCheck(q, response)

  const isChoice = q.type === 'mcq' || q.type === 'image'
  const optionCount = q.options?.length ?? 0
  const canHint = answerable && !checked && (isChoice ? eliminated.length < optionCount - 2 : hintsUsed === 0)

  function hint() {
    if (!canHint) return
    setHintsUsed((h) => h + 1)
    if (isChoice && typeof q.answer === 'number') {
      const wrong = (q.options ?? []).map((_, i) => i).filter((i) => i !== q.answer && !eliminated.includes(i))
      const pick = wrong[Math.floor(Math.random() * wrong.length)]
      if (pick === undefined) return
      setEliminated((e) => [...e, pick])
      if (response.type === 'choice' && response.index === pick) setResponse({ type: 'choice', index: null })
    }
  }

  function check() {
    if (!ready || checked) return
    const ok = grade(q, response)
    setCorrect(ok)
    setPhase('checked')
    playCue(ok ? 'correct' : 'wrong')
  }

  function finish(skipped = false) {
    onDone({
      correct: !skipped && correct,
      skipped,
      timeMs: Date.now() - startedAt.current,
      hintsUsed,
      chosen: skipped ? '' : chosenText(q, response),
    })
  }

  // Keyboard: number or letter keys pick an option, Enter checks or continues, H asks for a hint.
  const handlers = useRef({ check, finish, hint })
  handlers.current = { check, finish, hint }
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement
      const typing = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA'
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === 'Enter') {
        if (target.tagName === 'BUTTON' && !typing) return
        e.preventDefault()
        if (!answerable) handlers.current.finish(true)
        else if (checked) handlers.current.finish()
        else handlers.current.check()
        return
      }
      if (typing || checked) return
      const key = e.key.toLowerCase()
      if (key === 'h') handlers.current.hint()
      if (isChoice) {
        const idx = /^[1-9]$/.test(key) ? Number(key) - 1 : 'abcdef'.indexOf(key)
        if (idx >= 0 && idx < optionCount && !eliminated.includes(idx)) setResponse({ type: 'choice', index: idx })
      }
      if (q.type === 'trueFalse') {
        if (key === 't' || key === '1') setResponse({ type: 'bool', value: true })
        if (key === 'f' || key === '2') setResponse({ type: 'bool', value: false })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [answerable, checked, isChoice, optionCount, eliminated, q.type])

  const media = q.media
  const photo = mediaUrl(media?.imageUrl)

  return (
    <div className="flex flex-col gap-5">
      <h2 className="text-[1.5rem] leading-tight font-extrabold sm:text-[1.75rem]">
        {q.type === 'fill' ? 'Fill in the blanks' : q.prompt}
      </h2>

      {photo ? (
        <figure>
          <img src={photo} alt={media?.alt ?? ''} className="max-h-[260px] w-full rounded-card object-cover" loading="lazy" />
          {media && <Attribution media={media} className="mt-1.5" />}
        </figure>
      ) : media?.diagramPrompt ? (
        <Diagram prompt={media.diagramPrompt} alt={media.alt} height={180} labels={q.type !== 'label'} />
      ) : null}

      {!answerable ? (
        <p className="rounded-card bg-surface-alt p-4 text-ink-2">This question is missing its answer choices, so it won't count. Skip it to carry on.</p>
      ) : (
        <Body q={q} response={response} setResponse={setResponse} checked={checked} eliminated={eliminated} />
      )}

      <AnimatePresence>
        {checked && (
          <motion.div
            role="status"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className={cn('flex gap-3 rounded-card p-4', correct ? 'bg-primary-tint' : 'bg-coral-tint')}
          >
            <Pip size={56} mood={correct ? 'celebrate' : 'sad'} className="shrink-0" />
            <div className="min-w-0">
              <p className={cn('font-black', correct ? 'text-primary-text' : 'text-coral-deep dark:text-coral')}>
                {correct ? 'Nice, you got it!' : 'Not quite.'}
              </p>
              {!correct && correctAnswerText(q) && (
                <p className="text-[0.9375rem] font-bold">Answer: {correctAnswerText(q)}</p>
              )}
              {q.explanation && <Markdown text={q.explanation} className="mt-1 text-[0.9375rem] text-ink-2" />}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex flex-col gap-3">
        {!checked && answerable && (
          <div className="flex flex-wrap items-center gap-2">
            {canHint && (
              <button onClick={hint} className="flex h-9 items-center gap-1.5 rounded-full bg-yellow-tint px-3.5 text-caption font-extrabold text-[#8a6400] dark:text-yellow">
                <Lightbulb className="size-4" strokeWidth={2.6} /> Hint
                <kbd className="ml-1 hidden rounded bg-black/10 px-1 text-[0.625rem] md:inline">H</kbd>
              </button>
            )}
            {onExplain && (
              <button onClick={() => onExplain()} className="flex h-9 items-center gap-1.5 rounded-full bg-secondary-tint px-3.5 text-caption font-extrabold text-secondary">
                <MessageCircleQuestion className="size-4" strokeWidth={2.6} /> Explain this
              </button>
            )}
          </div>
        )}
        {checked && !correct && onExplain && (
          <button
            onClick={() => onExplain(chosenText(q, response))}
            className="flex h-9 items-center gap-1.5 self-start rounded-full bg-secondary-tint px-3.5 text-caption font-extrabold text-secondary"
          >
            <MessageCircleQuestion className="size-4" strokeWidth={2.6} /> Ask the tutor about this
          </button>
        )}
        {!answerable ? (
          <Button variant="soft" size="lg" full onClick={() => finish(true)}>Skip question</Button>
        ) : checked ? (
          <Button variant={correct ? 'primary' : 'coral'} size="lg" full onClick={() => finish()} autoFocus>
            {continueLabel}
          </Button>
        ) : (
          <Button size="lg" full disabled={!ready} onClick={check}>Check</Button>
        )}
      </div>
    </div>
  )
}

interface BodyProps {
  q: Question
  response: Response
  setResponse: (r: Response) => void
  checked: boolean
  eliminated: number[]
}

function Body({ q, response, setResponse, checked, eliminated }: BodyProps) {
  switch (response.type) {
    case 'choice':
      return (
        <div role="radiogroup" aria-label="Answer choices" className="flex flex-col gap-2.5">
          {(q.options ?? []).map((opt, i) => {
            if (eliminated.includes(i)) return null
            const state = checked ? (i === q.answer ? 'correct' : response.index === i ? 'incorrect' : 'disabled') : response.index === i ? 'selected' : 'idle'
            return (
              <AnswerButton key={i} letter={'ABCDEF'[i]} text={opt} state={state} onClick={() => !checked && setResponse({ type: 'choice', index: i })} />
            )
          })}
        </div>
      )
    case 'bool': {
      const truth = typeof q.answer === 'boolean' ? q.answer : q.answer === 0
      return (
        <div role="radiogroup" aria-label="True or false" className="grid grid-cols-2 gap-3">
          {[true, false].map((v) => {
            const state = checked ? (v === truth ? 'correct' : response.value === v ? 'incorrect' : 'disabled') : response.value === v ? 'selected' : 'idle'
            return <AnswerButton key={String(v)} text={v ? 'True' : 'False'} state={state} center onClick={() => !checked && setResponse({ type: 'bool', value: v })} />
          })}
        </div>
      )
    }
    case 'order':
      return <OrderBody q={q} sequence={response.sequence} onChange={(sequence) => setResponse({ type: 'order', sequence })} checked={checked} />
    case 'match':
      return <MatchBody q={q} assign={response.assign} onChange={(assign) => setResponse({ type: 'match', assign })} checked={checked} />
    case 'fill':
      return <FillBody q={q} slots={response.slots} onChange={(slots) => setResponse({ type: 'fill', slots })} checked={checked} />
    case 'equation':
      return <EquationBody text={response.text} onChange={(text) => setResponse({ type: 'equation', text })} checked={checked} />
    case 'sim':
      return (
        <div className="flex flex-col gap-3">
          <SimBlock simType="generic" params={{}} />
          <p className="text-ink-2">Explore the simulation, then continue.</p>
        </div>
      )
  }
}

type AnswerState = 'idle' | 'selected' | 'correct' | 'incorrect' | 'disabled'

function AnswerButton({ letter, text, state, onClick, center }: { letter?: string; text: string; state: AnswerState; onClick: () => void; center?: boolean }) {
  return (
    <motion.button
      role="radio"
      aria-checked={state === 'selected' || state === 'correct' || state === 'incorrect'}
      onClick={onClick}
      disabled={state === 'disabled'}
      animate={state === 'incorrect' ? { x: [0, -6, 6, -4, 4, 0] } : { x: 0 }}
      transition={{ duration: 0.35 }}
      whileTap={state === 'idle' || state === 'selected' ? { scale: 0.985 } : undefined}
      className={cn(
        'flex min-h-[60px] items-center gap-3 rounded-button border-2 bg-surface px-4 py-3 text-left font-bold shadow-soft transition-colors',
        center && 'justify-center text-center',
        state === 'idle' && 'border-stroke hover:border-secondary/50',
        state === 'selected' && 'border-primary bg-primary-tint',
        state === 'correct' && 'border-primary bg-primary-tint text-primary-text',
        state === 'incorrect' && 'border-coral bg-coral-tint text-coral-deep dark:text-coral',
        state === 'disabled' && 'border-stroke opacity-50',
      )}
    >
      {letter && (
        <span
          className={cn(
            'grid size-8 shrink-0 place-items-center rounded-full border-2 text-caption font-black',
            state === 'idle' && 'border-secondary/50 text-secondary',
            state === 'selected' && 'border-primary text-primary-text',
            state === 'correct' && 'border-primary bg-primary text-on-primary',
            state === 'incorrect' && 'border-coral bg-coral text-white',
            state === 'disabled' && 'border-stroke text-ink-3',
          )}
        >
          {state === 'correct' ? <Check className="size-4" strokeWidth={4} /> : state === 'incorrect' ? <X className="size-4" strokeWidth={4} /> : letter}
        </span>
      )}
      <span className={cn('min-w-0', !center && 'flex-1')}>{text}</span>
    </motion.button>
  )
}

function Banner({ children }: { children: React.ReactNode }) {
  return <p aria-live="polite" className="rounded-[14px] bg-secondary-tint px-3.5 py-2.5 text-caption font-bold text-secondary">{children}</p>
}

function ChipButton({ children, onClick, tone = 'secondary', disabled }: { children: React.ReactNode; onClick: () => void; tone?: 'secondary' | 'primary'; disabled?: boolean }) {
  return (
    <motion.button
      layout
      onClick={onClick}
      disabled={disabled}
      whileTap={{ scale: 0.95 }}
      className={cn(
        'rounded-full border-2 px-4 py-2 text-[0.9375rem] font-extrabold disabled:opacity-50',
        tone === 'secondary' ? 'border-secondary/40 bg-secondary-tint text-secondary' : 'border-primary/40 bg-primary-tint text-primary-text',
      )}
    >
      {children}
    </motion.button>
  )
}

function OrderBody({ q, sequence, onChange, checked }: { q: Question; sequence: string[]; onChange: (s: string[]) => void; checked: boolean }) {
  const bank = useMemo(() => orderBank(q), [q])
  const total = orderAnswer(q).length
  const remaining = bank.filter((item) => !sequence.includes(item))
  const full = sequence.length >= total
  return (
    <div className="flex flex-col gap-3">
      {!checked && <Banner>
        {sequence.length === 0
          ? 'Tap the items in the correct order, first one first.'
          : full
            ? 'All placed! Check your answer, or tap an item to remove it.'
            : `Now tap the item that comes next (${sequence.length} of ${total} placed).`}
      </Banner>}
      <div className={cn('min-h-[72px] rounded-card bg-surface-alt p-3', sequence.length === 0 && 'border-2 border-dashed border-stroke')}>
        <p className="mb-2 text-[0.75rem] font-extrabold text-ink-3">Your order</p>
        {sequence.length === 0 ? (
          <p className="text-caption text-ink-3">Tap the items below to build your answer</p>
        ) : (
          <ol className="flex flex-wrap gap-2">
            {sequence.map((item, i) => (
              <li key={item}>
                <ChipButton tone="primary" disabled={checked} onClick={() => onChange(sequence.filter((x) => x !== item))}>
                  {i + 1}. {item}
                </ChipButton>
              </li>
            ))}
          </ol>
        )}
      </div>
      {!checked && remaining.length > 0 && (
        <div>
          <p className="mb-2 text-[0.75rem] font-extrabold text-ink-3">Tap to add</p>
          <div className="flex flex-wrap gap-2">
            {remaining.map((item) => (
              <ChipButton key={item} disabled={full} onClick={() => onChange([...sequence, item])}>{item}</ChipButton>
            ))}
          </div>
        </div>
      )}
      {!checked && sequence.length > 0 && (
        <button onClick={() => onChange([])} className="self-start text-caption font-extrabold text-ink-2 underline underline-offset-2">Start over</button>
      )}
    </div>
  )
}

function MatchBody({ q, assign, onChange, checked }: { q: Question; assign: Record<string, string>; onChange: (a: Record<string, string>) => void; checked: boolean }) {
  const pairs = matchPairs(q)
  const rights = useMemo(() => shuffled(matchRights(q)), [q])
  const [selected, setSelected] = useState<string | null>(null)
  const used = new Set(Object.values(assign))
  const done = pairs.filter((p) => assign[p.left]).length
  const allDone = done === pairs.length

  function place(right: string) {
    const left = selected ?? pairs.find((p) => !assign[p.left])?.left
    if (!left) return
    onChange({ ...assign, [left]: right })
    setSelected(null)
  }
  function clear(left: string) {
    const next = { ...assign }
    delete next[left]
    onChange(next)
  }

  return (
    <div className="flex flex-col gap-3">
      {!checked && <Banner>
        {allDone
          ? 'All matched! Check your answer, or tap an answer to change it.'
          : selected
            ? `Now tap the answer for “${selected}”.`
            : `Tap an item on the left, then tap its answer below. (${done} of ${pairs.length} matched)`}
      </Banner>}
      <ul className="flex flex-col gap-2">
        {pairs.map((p) => {
          const right = assign[p.left]
          const ok = checked && right === p.right
          return (
            <li key={p.left} className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
              <button
                onClick={() => !checked && setSelected(selected === p.left ? null : p.left)}
                aria-pressed={selected === p.left}
                className={cn(
                  'min-h-12 rounded-[14px] border-2 px-3 py-2 text-left text-[0.9375rem] font-bold',
                  selected === p.left ? 'border-secondary bg-secondary-tint' : 'border-transparent bg-surface-alt',
                )}
              >
                {p.left}
              </button>
              <ArrowRight className="size-4 text-ink-3" strokeWidth={3} aria-hidden />
              <button
                onClick={() => !checked && right && clear(p.left)}
                aria-label={right ? `${p.left} is matched with ${right}. Tap to clear` : `No answer yet for ${p.left}`}
                className={cn(
                  'min-h-12 rounded-[14px] border-[1.5px] px-3 py-2 text-left text-[0.9375rem] font-bold',
                  !right && 'border-dashed border-stroke text-ink-3',
                  right && !checked && 'border-primary/40 bg-primary-tint',
                  checked && (ok ? 'border-primary bg-primary-tint text-primary-text' : 'border-coral bg-coral-tint text-coral-deep dark:text-coral'),
                )}
              >
                {right ?? '—'}
              </button>
            </li>
          )
        })}
      </ul>
      {!checked && (
        <div className="border-t border-stroke pt-3">
          <p className="mb-2 text-[0.75rem] font-extrabold text-ink-3">{selected ? 'Tap the match' : 'Answers'}</p>
          <div className="flex flex-wrap gap-2">
            {rights.filter((r) => !used.has(r)).map((r) => (
              <ChipButton key={r} tone="primary" onClick={() => place(r)}>{r}</ChipButton>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function FillBody({ q, slots, onChange, checked }: { q: Question; slots: string[]; onChange: (s: string[]) => void; checked: boolean }) {
  const bank = useMemo(() => fillBank(q), [q])
  const parts = q.prompt.split(BLANK)
  const hasGaps = parts.length > 1
  const firstEmpty = slots.indexOf('')

  function fill(word: string) {
    if (firstEmpty < 0) return
    const next = [...slots]
    next[firstEmpty] = word
    onChange(next)
  }
  function clear(i: number) {
    const next = [...slots]
    next[i] = ''
    onChange(next)
  }
  const slot = (i: number) => (
    <button
      key={`slot-${i}`}
      onClick={() => !checked && slots[i] && clear(i)}
      aria-label={slots[i] ? `Blank ${i + 1}: ${slots[i]}. Tap to clear` : `Blank ${i + 1}, empty`}
      className={cn(
        'mx-1 inline-flex min-w-[76px] items-center justify-center rounded-full px-3 py-0.5 align-baseline text-[0.95em] font-extrabold',
        slots[i] ? 'bg-secondary text-white' : 'bg-surface-alt text-ink-3',
      )}
    >
      {slots[i] || '_____'}
    </button>
  )

  return (
    <div className="flex flex-col gap-4">
      <p className="text-[1.25rem] leading-[2.2] font-bold">
        {hasGaps
          ? parts.map((part, i) => (
              <span key={i}>
                {part}
                {i < parts.length - 1 && slot(i)}
              </span>
            ))
          : (<>{q.prompt} {slots.map((_, i) => slot(i))}</>)}
      </p>
      {!checked && (
        <div className="flex flex-wrap gap-2">
          {bank.map((word) => (
            <ChipButton key={word} disabled={firstEmpty < 0 || slots.includes(word)} onClick={() => fill(word)}>{word}</ChipButton>
          ))}
        </div>
      )}
    </div>
  )
}

function EquationBody({ text, onChange, checked }: { text: string; onChange: (t: string) => void; checked: boolean }) {
  const ref = useRef<HTMLInputElement>(null)
  return (
    <div className="flex flex-col gap-3">
      <input
        ref={ref}
        value={text}
        onChange={(e) => onChange(e.target.value)}
        disabled={checked}
        aria-label="Your answer"
        placeholder="Type your answer (e.g. E=mc^2)"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        className="h-14 rounded-button border-2 border-stroke bg-surface-alt px-4 text-[1.125rem] font-bold outline-none focus:border-secondary"
      />
      {!checked && (
        <div className="flex gap-2">
          {['=', '^', '²', '×', '÷'].map((sym) => (
            <button
              key={sym}
              aria-label={`Insert ${sym}`}
              onClick={() => {
                onChange(text + sym)
                ref.current?.focus()
              }}
              className="grid h-10 w-11 place-items-center rounded-[12px] bg-surface text-[1.125rem] font-extrabold shadow-soft"
            >
              {sym}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
