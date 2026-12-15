import { useUI } from '@/app/ui'
import { ENERGY_LOW_WARN, MAX_ENERGY } from '@/game/constants'
import { formatCountdown, hasUnlimited, secondsToNext } from '@/game/energy'
import { energyOf, useGame } from '@/game/store'
import { cn } from '@/lib/cn'
import { useNow } from '@/lib/useNow'
import { Flame, Gem, Infinity as InfinityIcon, Zap } from 'lucide-react'
import { useNavigate } from 'react-router'
import { CountUp } from '@/design/bits'

function Pill({ onClick, label, children, className }: { onClick: () => void; label: string; children: React.ReactNode; className?: string }) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      className={cn(
        'flex h-10 items-center gap-1.5 rounded-full bg-surface px-3 text-[0.9375rem] font-extrabold shadow-soft transition-transform hover:-translate-y-0.5 active:translate-y-0',
        className,
      )}
    >
      {children}
    </button>
  )
}

export function EnergyPill() {
  const s = useGame()
  const now = useNow(1000)
  const openEnergy = useUI((u) => u.openEnergy)
  const energy = energyOf(s)
  const unlimited = hasUnlimited(energy, s.isPremium, now)
  const next = secondsToNext(energy, s.isPremium, now)
  const low = !unlimited && s.energy <= ENERGY_LOW_WARN
  const boostLeft = !s.isPremium && s.unlimitedEnergyUntil ? Math.max(0, (s.unlimitedEnergyUntil - now) / 1000) : 0

  const label = unlimited
    ? s.isPremium ? 'Energy: unlimited with Plus' : `Energy boost active, ${formatCountdown(boostLeft)} left`
    : `Energy: ${s.energy} of ${MAX_ENERGY}${next ? `, next in ${formatCountdown(next)}` : ''}`

  return (
    <Pill
      label={label}
      onClick={() => openEnergy(!unlimited && s.energy === 0 ? 'out' : 'explain')}
      className={cn(low && 'ring-2 ring-coral/60')}
    >
      <Zap className={cn('size-[18px]', low ? 'text-coral' : 'text-yellow-deep dark:text-yellow')} fill="currentColor" strokeWidth={0} />
      {unlimited ? (
        s.isPremium ? <InfinityIcon className="size-[18px]" strokeWidth={3} /> : <span className="tabular">{formatCountdown(boostLeft)}</span>
      ) : (
        <span className="tabular">{s.energy}{low && s.energy > 0 ? '!' : ''}</span>
      )}
      {!unlimited && next !== null && (
        <span className="tabular hidden text-caption font-bold text-ink-3 sm:inline">{formatCountdown(next)}</span>
      )}
    </Pill>
  )
}

export function StatusStrip() {
  const streak = useGame((s) => s.streakCurrent)
  const gems = useGame((s) => s.gems)
  const setUI = useUI((u) => u.set)
  const navigate = useNavigate()
  return (
    <div className="flex items-center gap-2">
      <Pill label={`${streak} day streak`} onClick={() => setUI({ streak: true })}>
        <Flame className={cn('size-[18px]', streak > 0 ? 'text-coral' : 'text-ink-3')} fill="currentColor" strokeWidth={0} />
        <span className="tabular">{streak}</span>
      </Pill>
      <Pill label={`${gems} gems. Open the shop`} onClick={() => navigate('/shop')}>
        <Gem className="size-[18px] text-primary-text" strokeWidth={2.6} />
        <CountUp value={gems} />
      </Pill>
      <EnergyPill />
    </div>
  )
}
