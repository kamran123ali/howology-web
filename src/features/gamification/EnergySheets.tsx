// "Out of energy" and "How energy works". Copy follows the iOS
// Components/EnergyViews.swift; the rewarded-ad option is left out on the web.

import { useUI } from '@/app/ui'
import { ApiError, errorMessage } from '@/api/errors'
import { Button } from '@/design/Button'
import { ErrorNote } from '@/design/bits'
import { Sheet } from '@/design/Sheet'
import { ENERGY_REFILL_GEM_PRICE, ENERGY_REGEN_MINUTES, MAX_ENERGY } from '@/game/constants'
import { formatCountdown, hasUnlimited, refillHorizon, secondsToFull, secondsToNext } from '@/game/energy'
import { energyOf, useGame } from '@/game/store'
import { purchaseItem } from '@/game/sync'
import { useNow } from '@/lib/useNow'
import { BadgeCheck, BookOpen, Crown, Gem, MoonStar, Zap } from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'

export async function buyEnergyRefill(): Promise<void> {
  const ok = await purchaseItem({ id: 'refill-energy', kind: 'energyRefill', priceGems: ENERGY_REFILL_GEM_PRICE })
  if (!ok) throw new ApiError({ status: 400, message: 'Not enough gems. Keep learning to earn more.' })
}

export function EnergySheets() {
  const kind = useUI((u) => u.energy)
  const setUI = useUI((u) => u.set)
  return (
    <>
      <OutOfEnergySheet open={kind === 'out'} onClose={() => setUI({ energy: null })} />
      <ExplainerSheet open={kind === 'explain'} onClose={() => setUI({ energy: null })} />
    </>
  )
}

function OutOfEnergySheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const s = useGame()
  const now = useNow(1000)
  const openPaywall = useUI((u) => u.openPaywall)
  const openEnergy = useUI((u) => u.openEnergy)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const next = secondsToNext(energyOf(s), s.isPremium, now)
  const restored = hasUnlimited(energyOf(s), s.isPremium, now) || s.energy > 0

  // Close by itself as soon as there is energy to play with again.
  useEffect(() => {
    if (open && restored) onClose()
  }, [open, restored, onClose])

  async function refill() {
    setBusy(true)
    setMessage('')
    try {
      await buyEnergyRefill()
      toast.success(`Energy refilled to ${MAX_ENERGY}`)
    } catch (err) {
      setMessage(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()} title="Out of energy" hideTitle size="sm">
      <div className="flex flex-col items-center gap-4 pt-2 text-center">
        <span className="grid size-20 place-items-center rounded-full bg-yellow-tint">
          <Zap className="size-9 text-yellow-deep dark:text-yellow" fill="currentColor" strokeWidth={0} />
        </span>
        <div>
          <h3 className="text-h1">Out of energy</h3>
          <p className="mt-1 text-ink-2">
            You've used all {MAX_ENERGY}. Energy refills on its own, 1 every {ENERGY_REGEN_MINUTES} minutes.
          </p>
          {next !== null && <p className="tabular mt-2 font-black">Next question in {formatCountdown(next)}</p>}
        </div>
        <ErrorNote className="w-full">{message}</ErrorNote>
        <div className="flex w-full flex-col gap-2.5">
          <Button size="lg" full variant="secondary" loading={busy} disabled={s.gems < ENERGY_REFILL_GEM_PRICE} onClick={refill} icon={<Gem className="size-5" />}>
            Use {ENERGY_REFILL_GEM_PRICE} gems to refill to {MAX_ENERGY}
          </Button>
          {s.gems < ENERGY_REFILL_GEM_PRICE && (
            <p className="text-caption text-ink-3">You have {s.gems} gems. Quests and quizzes earn more.</p>
          )}
          {!s.isPremium && (
            <Button size="lg" full variant="outline" onClick={() => openPaywall('outOfEnergy')} icon={<Crown className="size-5 text-yellow-deep dark:text-yellow" fill="currentColor" />}>
              Go Plus and never run out
            </Button>
          )}
        </div>
        <button onClick={() => openEnergy('explain')} className="font-extrabold text-secondary">How energy works</button>
        <button onClick={onClose} className="font-extrabold text-ink-2">I'll come back later</button>
      </div>
    </Sheet>
  )
}

function ExplainerSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const s = useGame()
  const now = useNow(1000)
  const energy = energyOf(s)
  const unlimited = hasUnlimited(energy, s.isPremium, now)
  const next = secondsToNext(energy, s.isPremium, now)
  const full = secondsToFull(energy, s.isPremium, now)
  const boostLeft = s.unlimitedEnergyUntil ? Math.max(0, (s.unlimitedEnergyUntil - now) / 1000) : 0

  const row = (Icon: typeof Zap, text: string) => (
    <li className="flex items-center gap-3">
      <Icon className="size-5 shrink-0 text-secondary" strokeWidth={2.4} /> <span>{text}</span>
    </li>
  )

  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()} title="How energy works" size="sm">
      <div className="mt-4 flex flex-col gap-4">
        <div className="rounded-card bg-surface-alt p-4 text-center">
          {unlimited ? (
            <>
              <p className="text-h2">Unlimited energy</p>
              <p className="tabular text-ink-2">{s.isPremium ? 'You have Plus.' : `Unlimited for ${formatCountdown(boostLeft)} more`}</p>
            </>
          ) : (
            <>
              <p className="tabular text-[2.25rem] leading-none font-black">{s.energy}<span className="text-[1.25rem] text-ink-3"> / {MAX_ENERGY}</span></p>
              <p className="tabular mt-1 text-ink-2">
                {next === null ? 'Fully charged' : `Next +1 in ${formatCountdown(next)}${full ? `, ${refillHorizon(full)}` : ''}`}
              </p>
            </>
          )}
        </div>
        <ul className="flex flex-col gap-3">
          {s.isPremium ? (
            <>
              {row(Zap, 'Unlimited. You have Plus.')}
              {row(BadgeCheck, 'Energy never runs out.')}
            </>
          ) : (
            <>
              {row(Zap, `Each quiz question uses 1 energy, right or wrong.`)}
              {row(BadgeCheck, `You get 1 back every ${ENERGY_REGEN_MINUTES} minutes.`)}
              {row(BookOpen, 'A full battery is about 3 lessons.')}
              {row(MoonStar, 'Empty to full takes about 10 hours.')}
              {row(Crown, 'Plus members never run out.')}
            </>
          )}
        </ul>
        {!s.isPremium && (
          <p className="text-caption text-ink-2">
            Reading lessons and reviewing flashcards is always free. Energy counts questions, not mistakes, so getting one wrong never costs you extra.
          </p>
        )}
        <Button size="lg" full variant="soft" onClick={onClose}>Got it</Button>
      </div>
    </Sheet>
  )
}
