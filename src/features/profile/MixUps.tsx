// "What I tend to mix up": the open learner model behind the tutor. Everything
// the tutor is told about this learner's quiz answers, and the controls to
// correct it. Follows the proposal's MAFL design (Bull & Kay, 2010).

import { useMisconceptions, useRemoveMisconception, useResolveMisconception } from '@/api/queries'
import type { MisconceptionItem } from '@/api/types'
import { SectionTitle } from '@/design/bits'
import { Button } from '@/design/Button'
import { Card, Chip } from '@/design/Card'
import { Check, Lightbulb } from 'lucide-react'

const sentence = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s)

export function relativeDay(iso: string, now = new Date()): string {
  const then = new Date(iso)
  const days = Math.floor((now.getTime() - then.getTime()) / 86_400_000)
  if (days <= 0) return 'today'
  if (days === 1) return 'yesterday'
  if (days < 14) return `${days} days ago`
  return `on ${then.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}`
}

export function MixUpsSection() {
  const { data } = useMisconceptions()
  const resolve = useResolveMisconception()
  const remove = useRemoveMisconception()
  if (!data || !data.enabled) return null

  const active = data.items.filter((i) => !i.resolvedAt)
  const sorted = data.items.filter((i) => i.resolvedAt)

  return (
    <Card className="p-4">
      <SectionTitle icon={Lightbulb} color="var(--c-yellow-deep)" aside={active.length ? `${active.length} to work on` : undefined}>What I tend to mix up</SectionTitle>
      {data.items.length === 0 ? (
        <p className="text-caption text-ink-2">Nothing yet. When a quiz answer is wrong, the idea you mixed up shows up here so the tutor can help with it.</p>
      ) : (
        <>
          <p className="mb-3 text-caption text-ink-2">The tutor keeps these in mind when you ask for help. Tell it when you have sorted one out.</p>
          <ul className="flex flex-col gap-3">
            {active.map((item) => (
              <MixUpRow key={item.id} item={item} onResolve={() => resolve.mutate(item.id)} onRemove={() => remove.mutate(item.id)} busy={resolve.isPending || remove.isPending} />
            ))}
          </ul>
          {sorted.length > 0 && (
            <div className="mt-4 border-t border-stroke pt-3">
              <h3 className="mb-2 text-caption font-extrabold text-ink-2">Sorted out</h3>
              <ul className="flex flex-col gap-2">
                {sorted.map((item) => (
                  <li key={item.id} className="flex items-center gap-2 text-caption text-ink-2">
                    <Check className="size-4 shrink-0 text-primary-text" strokeWidth={3} aria-hidden />
                    <span className="flex-1 line-through decoration-ink-3/60">{sentence(item.label)}</span>
                    <button onClick={() => remove.mutate(item.id)} className="font-extrabold underline underline-offset-2" aria-label={`Remove ${item.label}`}>Remove</button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </Card>
  )
}

function MixUpRow({ item, onResolve, onRemove, busy }: { item: MisconceptionItem; onResolve: () => void; onRemove: () => void; busy: boolean }) {
  return (
    <li className="rounded-button bg-surface-alt p-3">
      <p className="font-extrabold">{sentence(item.label)}</p>
      <p className="mt-0.5 text-caption text-ink-2">Seen {item.count}× · most recently {relativeDay(item.lastSeenAt)}</p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {item.topic && <Chip tone="secondary">{item.topic}</Chip>}
        <span className="ml-auto flex gap-2">
          <Button size="sm" variant="primary" disabled={busy} onClick={onResolve} icon={<Check className="size-4" strokeWidth={3} />}>I get it now</Button>
          <Button size="sm" variant="ghost" disabled={busy} onClick={onRemove} aria-label={`Remove ${item.label}`}>Remove</Button>
        </span>
      </div>
    </li>
  )
}
