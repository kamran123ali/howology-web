import { cn } from '@/lib/cn'
import type { HTMLAttributes } from 'react'

export function Card({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('rounded-card bg-surface shadow-soft', className)} {...rest} />
}

export function Chip({
  className, tone = 'neutral', ...rest
}: HTMLAttributes<HTMLSpanElement> & { tone?: 'neutral' | 'primary' | 'secondary' | 'coral' | 'yellow' | 'info' }) {
  const tones = {
    neutral: 'bg-surface-alt text-ink-2',
    primary: 'bg-primary-tint text-primary-text',
    secondary: 'bg-secondary-tint text-secondary',
    coral: 'bg-coral-tint text-coral-deep dark:text-coral',
    yellow: 'bg-yellow-tint text-[#8a6400] dark:text-yellow',
    info: 'bg-info-tint text-[#1272b8] dark:text-info',
  }
  return (
    <span
      className={cn('inline-flex items-center gap-1 rounded-chip px-2.5 py-1 text-caption font-bold', tones[tone], className)}
      {...rest}
    />
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn('skeleton', className)} />
}
