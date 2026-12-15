import { cn } from '@/lib/cn'
import type { LucideIcon } from 'lucide-react'
import { animate, useMotionValue, useTransform, motion } from 'motion/react'
import { useEffect, type ReactNode } from 'react'
import { Button } from './Button'
import { Pip, type PipMood } from './Pip'

/** A round or rounded tile holding an icon, tinted with one colour. */
export function IconTile({
  icon: Icon, color, size = 48, solid, rounded = 'full', className,
}: { icon: LucideIcon; color: string; size?: number; solid?: boolean; rounded?: 'full' | 'xl'; className?: string }) {
  return (
    <span
      className={cn('grid shrink-0 place-items-center', rounded === 'full' ? 'rounded-full' : 'rounded-[18px]', className)}
      style={{
        width: size,
        height: size,
        background: solid ? `linear-gradient(135deg, color-mix(in srgb, ${color} 86%, white), ${color})` : `color-mix(in srgb, ${color} 15%, transparent)`,
        color: solid ? '#fff' : color,
      }}
    >
      <Icon style={{ width: size * 0.44, height: size * 0.44 }} strokeWidth={2.4} />
    </span>
  )
}

export function EmptyState({
  title, message, action, onAction, mood = 'think', icon: Icon,
}: { title: string; message?: string; action?: string; onAction?: () => void; mood?: PipMood; icon?: LucideIcon }) {
  return (
    <div className="mx-auto flex max-w-sm flex-col items-center px-4 py-10 text-center">
      {Icon ? <IconTile icon={Icon} color="var(--c-secondary)" size={72} /> : <Pip size={96} mood={mood} />}
      <h2 className="mt-4 text-h2">{title}</h2>
      {message && <p className="mt-1.5 text-ink-2">{message}</p>}
      {action && onAction && (
        <Button className="mt-5" onClick={onAction}>{action}</Button>
      )}
    </div>
  )
}

/** A number that counts to its new value when it changes. */
export function CountUp({ value, className }: { value: number; className?: string }) {
  const mv = useMotionValue(value)
  const text = useTransform(mv, (v) => Math.round(v).toLocaleString())
  useEffect(() => {
    const controls = animate(mv, value, { duration: 0.6, ease: 'easeOut' })
    return () => controls.stop()
  }, [mv, value])
  return <motion.span className={cn('tabular', className)}>{text}</motion.span>
}

export function SectionTitle({ children, aside, icon: Icon, color }: { children: ReactNode; aside?: ReactNode; icon?: LucideIcon; color?: string }) {
  return (
    <div className="mb-3 flex items-center gap-2">
      {Icon && <Icon className="size-5" style={{ color }} strokeWidth={2.5} />}
      <h2 className="text-h3">{children}</h2>
      {aside && <div className="ml-auto text-caption font-bold text-ink-2">{aside}</div>}
    </div>
  )
}

export function ErrorNote({ children, className }: { children: ReactNode; className?: string }) {
  if (!children) return null
  return (
    <p role="alert" className={cn('rounded-[12px] bg-coral-tint px-3.5 py-2.5 text-caption font-bold text-coral-deep dark:text-coral', className)}>
      {children}
    </p>
  )
}
