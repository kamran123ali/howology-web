import { cn } from '@/lib/cn'
import type { LucideIcon } from 'lucide-react'
import { useId, type InputHTMLAttributes } from 'react'

export function Field({
  label, icon: Icon, hint, className, ...rest
}: InputHTMLAttributes<HTMLInputElement> & { label: string; icon?: LucideIcon; hint?: string }) {
  const id = useId()
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-caption font-extrabold text-ink-2">{label}</label>
      <div className="flex h-[52px] items-center gap-2.5 rounded-button border-2 border-transparent bg-surface-alt px-4 focus-within:border-secondary">
        {Icon && <Icon className="size-[18px] shrink-0 text-ink-3" strokeWidth={2.6} />}
        <input
          id={id}
          aria-describedby={hint ? `${id}-hint` : undefined}
          className={cn('min-w-0 flex-1 bg-transparent font-bold outline-none placeholder:font-semibold placeholder:text-ink-3')}
          {...rest}
        />
      </div>
      {hint && <p id={`${id}-hint`} className="mt-1 text-[0.75rem] text-ink-3">{hint}</p>}
    </div>
  )
}
