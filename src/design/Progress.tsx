import { cn } from '@/lib/cn'
import { motion } from 'motion/react'
import type { ReactNode } from 'react'

export function ProgressBar({
  value, className, tone = 'primary', label,
}: { value: number; className?: string; tone?: 'primary' | 'secondary' | 'yellow' | 'coral'; label?: string }) {
  const pct = Math.max(0, Math.min(1, value)) * 100
  const fill = { primary: 'bg-primary', secondary: 'bg-secondary', yellow: 'bg-yellow', coral: 'bg-coral' }[tone]
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      className={cn('h-3 overflow-hidden rounded-full bg-stroke', className)}
    >
      <motion.div
        className={cn('h-full rounded-full', fill)}
        initial={false}
        animate={{ width: `${pct}%` }}
        transition={{ type: 'spring', stiffness: 140, damping: 22 }}
      />
    </div>
  )
}

export function ProgressRing({
  value, size = 64, stroke = 7, color = 'var(--c-primary)', children, label,
}: { value: number; size?: number; stroke?: number; color?: string; children?: ReactNode; label?: string }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const pct = Math.max(0, Math.min(1, value))
  return (
    <div
      className="relative grid shrink-0 place-items-center"
      style={{ width: size, height: size }}
      role="img"
      aria-label={label ?? `${Math.round(pct * 100)} percent`}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--c-stroke)" strokeWidth={stroke} />
        <motion.circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c}
          initial={false}
          animate={{ strokeDashoffset: c * (1 - pct) }}
          transition={{ type: 'spring', stiffness: 90, damping: 20 }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  )
}
