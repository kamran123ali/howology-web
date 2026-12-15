import { api } from '@/api/client'
import type { Flashcard } from '@/api/types'
import { EmptyState } from '@/design/bits'
import { Button } from '@/design/Button'
import { domainColor } from '@/game/interests'
import { cn } from '@/lib/cn'
import { BadgeCheck, X } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { useCourse } from './useCourse'

/** Grades sent to the spaced-repetition scheduler (0 to 5 scale). */
const RATINGS = [
  { label: 'Again', grade: 1, key: '1', tone: 'var(--c-coral)' },
  { label: 'Good', grade: 4, key: '2', tone: 'var(--c-info)' },
  { label: 'Easy', grade: 5, key: '3', tone: 'var(--c-primary)' },
]

export function FlashcardsPage() {
  const { id } = useParams()
  const { course } = useCourse(id)
  const navigate = useNavigate()
  const cards: Flashcard[] = course?.flashcards ?? []
  const [index, setIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const color = domainColor(course?.domain)
  const card = cards[index]
  const leave = () => navigate(id ? `/course/${encodeURIComponent(id)}` : '/', { replace: true })

  function rate(grade: number) {
    if (!card) return
    // Schedules the card for review; the session carries on if this fails.
    api.post('srs/review', { flashcardId: card.id, grade }).catch(() => {})
    setFlipped(false)
    setIndex((i) => i + 1)
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!card) return
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault()
        setFlipped((f) => !f)
      } else if (flipped) {
        const r = RATINGS.find((x) => x.key === e.key)
        if (r) rate(r.grade)
        if (e.key === 'ArrowRight') rate(4)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }) // re-bound each render so it sees the current card

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[640px] flex-col px-4">
      <header className="flex h-16 items-center gap-3">
        <button onClick={leave} aria-label="Close flashcards" className="grid size-10 place-items-center rounded-full text-ink-2 hover:bg-surface">
          <X className="size-6" strokeWidth={2.8} />
        </button>
        <h1 className="flex-1 text-h2">Flashcards</h1>
        {card && <span className="tabular font-extrabold text-ink-2">{index + 1} / {cards.length}</span>}
      </header>

      {!card ? (
        <div className="grid flex-1 place-items-center">
          <EmptyState icon={BadgeCheck} title={cards.length ? 'All done!' : 'No flashcards here'} message={cards.length ? 'You reviewed every card.' : 'This course has no flashcards yet.'} action="Back to the course" onAction={leave} />
        </div>
      ) : (
        <div className="flex flex-1 flex-col justify-center gap-5 pb-10">
          <button
            onClick={() => setFlipped((f) => !f)}
            aria-label={flipped ? `Answer: ${card.back}. Tap to see the question` : `Question: ${card.front}. Tap to see the answer`}
            className="relative aspect-[3/2] max-h-[340px] w-full [perspective:1200px]"
          >
            <motion.div
              className="absolute inset-0 [transform-style:preserve-3d]"
              animate={{ rotateY: flipped ? 180 : 0 }}
              transition={{ type: 'spring', stiffness: 260, damping: 26 }}
            >
              {[false, true].map((back) => (
                <div
                  key={String(back)}
                  className={cn('absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-[28px] border-2 p-6 text-center shadow-card [backface-visibility:hidden]')}
                  style={{
                    borderColor: `color-mix(in srgb, ${color} 35%, transparent)`,
                    background: back ? `color-mix(in srgb, ${color} 12%, var(--c-surface))` : 'var(--c-surface)',
                    transform: back ? 'rotateY(180deg)' : undefined,
                  }}
                >
                  <span className="text-caption font-black text-ink-3">{back ? 'Answer' : 'Question'}</span>
                  <span className="text-[1.5rem] leading-snug font-extrabold">{back ? card.back : card.front}</span>
                </div>
              ))}
            </motion.div>
          </button>

          {flipped ? (
            <div className="grid grid-cols-3 gap-2.5">
              {RATINGS.map((r) => (
                <button
                  key={r.label}
                  onClick={() => rate(r.grade)}
                  className="h-14 rounded-button border-2 font-extrabold transition-transform active:scale-95"
                  style={{ background: `color-mix(in srgb, ${r.tone} 12%, transparent)`, borderColor: `color-mix(in srgb, ${r.tone} 40%, transparent)` }}
                >
                  {r.label} <kbd className="ml-1 hidden text-[0.6875rem] text-ink-3 md:inline">{r.key}</kbd>
                </button>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3">
              <p className="text-caption font-bold text-ink-3">Tap the card to flip it<span className="hidden md:inline">, or press Space</span></p>
              <Button variant="soft" onClick={() => setFlipped(true)}>Show answer</Button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
