import { cn } from '@/lib/cn'
import { motion, type HTMLMotionProps } from 'motion/react'
import type { ReactNode } from 'react'

type Variant = 'primary' | 'secondary' | 'coral' | 'soft' | 'ghost' | 'outline'
type Size = 'sm' | 'md' | 'lg'

const VARIANT: Record<Variant, string> = {
  // A solid colour sitting on a darker "edge" of itself; pressing sinks it.
  primary: 'bg-primary text-on-primary shadow-[0_4px_0_var(--c-primary-deep)] active:shadow-[0_1px_0_var(--c-primary-deep)]',
  secondary: 'bg-secondary text-white shadow-[0_4px_0_var(--c-secondary-deep)] active:shadow-[0_1px_0_var(--c-secondary-deep)]',
  coral: 'bg-coral text-[#3d0f05] shadow-[0_4px_0_var(--c-coral-deep)] active:shadow-[0_1px_0_var(--c-coral-deep)]',
  soft: 'bg-surface-alt text-ink hover:bg-stroke/70',
  ghost: 'bg-transparent text-ink-2 hover:bg-surface-alt hover:text-ink',
  outline: 'bg-surface text-ink border-2 border-stroke hover:border-ink-3',
}

const SIZE: Record<Size, string> = {
  sm: 'h-9 px-3.5 text-caption rounded-[12px] gap-1.5',
  md: 'h-12 px-5 text-base rounded-button gap-2',
  lg: 'h-14 px-6 text-[1.0625rem] rounded-button gap-2.5',
}

export interface ButtonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  variant?: Variant
  size?: Size
  full?: boolean
  loading?: boolean
  icon?: ReactNode
  children?: ReactNode
}

export function Button({
  variant = 'primary', size = 'md', full, loading, icon, children, className, disabled, type = 'button', ...rest
}: ButtonProps) {
  const solid = variant === 'primary' || variant === 'secondary' || variant === 'coral'
  return (
    <motion.button
      type={type}
      disabled={disabled || loading}
      whileTap={disabled || loading ? undefined : { y: solid ? 3 : 0, scale: solid ? 1 : 0.97 }}
      transition={{ type: 'spring', stiffness: 700, damping: 30 }}
      className={cn(
        'inline-flex select-none items-center justify-center font-extrabold transition-[background-color,border-color,box-shadow,opacity] duration-150',
        'disabled:opacity-50 disabled:shadow-none',
        VARIANT[variant], SIZE[size], full && 'w-full', className,
      )}
      {...rest}
    >
      {loading ? <Spinner /> : icon}
      {children}
    </motion.button>
  )
}

function Spinner() {
  return (
    <span
      aria-hidden
      className="size-4 animate-spin rounded-full border-[2.5px] border-current border-r-transparent"
    />
  )
}
