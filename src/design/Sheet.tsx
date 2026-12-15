// One overlay primitive for the app's many sheets. On a phone it is a
// bottom drawer you can drag away; on larger screens a centred dialog.

import { cn } from '@/lib/cn'
import { useIsPhone } from '@/lib/useMediaQuery'
import * as Dialog from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import type { ReactNode } from 'react'
import { Drawer } from 'vaul'

export interface SheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  /** Hide the visible title but keep it for screen readers. */
  hideTitle?: boolean
  children: ReactNode
  size?: 'sm' | 'md' | 'lg'
  /** Block dismissal by backdrop, Escape or drag (for required steps). */
  locked?: boolean
  className?: string
}

const WIDTH = { sm: 'max-w-[420px]', md: 'max-w-[520px]', lg: 'max-w-[720px]' }

export function Sheet({ open, onOpenChange, title, description, hideTitle, children, size = 'md', locked, className }: SheetProps) {
  const phone = useIsPhone()

  if (phone) {
    return (
      <Drawer.Root open={open} onOpenChange={onOpenChange} dismissible={!locked}>
        <Drawer.Portal>
          <Drawer.Overlay className="fixed inset-0 z-50 bg-black/45" />
          <Drawer.Content
            className={cn(
              'fixed inset-x-0 bottom-0 z-50 flex max-h-[92dvh] flex-col rounded-t-[28px] bg-surface outline-none',
              className,
            )}
          >
            {!locked && <div aria-hidden className="mx-auto mt-2.5 h-1.5 w-11 shrink-0 rounded-full bg-stroke" />}
            <div className="overflow-y-auto px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
              <Drawer.Title className={cn('text-h2', hideTitle && 'sr-only')}>{title}</Drawer.Title>
              {description ? (
                <Drawer.Description className="mt-1 text-ink-2">{description}</Drawer.Description>
              ) : (
                <Drawer.Description className="sr-only">{title}</Drawer.Description>
              )}
              {children}
            </div>
          </Drawer.Content>
        </Drawer.Portal>
      </Drawer.Root>
    )
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild>
              <motion.div
                className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px]"
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              />
            </Dialog.Overlay>
            <div className="pointer-events-none fixed inset-0 z-50 grid place-items-center p-6">
              <Dialog.Content
                asChild
                onInteractOutside={(e) => locked && e.preventDefault()}
                onEscapeKeyDown={(e) => locked && e.preventDefault()}
              >
                <motion.div
                  className={cn(
                    'pointer-events-auto relative max-h-[88dvh] w-full overflow-y-auto rounded-[28px] bg-surface p-7 shadow-pop outline-none',
                    WIDTH[size], className,
                  )}
                  initial={{ opacity: 0, y: 18, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 10, scale: 0.98 }}
                  transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                >
                  <Dialog.Title className={cn('pr-10 text-h2', hideTitle && 'sr-only')}>{title}</Dialog.Title>
                  {description ? (
                    <Dialog.Description className="mt-1 text-ink-2">{description}</Dialog.Description>
                  ) : (
                    <Dialog.Description className="sr-only">{title}</Dialog.Description>
                  )}
                  {!locked && (
                    <Dialog.Close
                      aria-label="Close"
                      className="absolute top-5 right-5 grid size-9 place-items-center rounded-full text-ink-2 hover:bg-surface-alt hover:text-ink"
                    >
                      <X className="size-5" />
                    </Dialog.Close>
                  )}
                  {children}
                </motion.div>
              </Dialog.Content>
            </div>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  )
}
