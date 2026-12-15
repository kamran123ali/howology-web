import { api } from '@/api/client'
import { errorMessage } from '@/api/errors'
import { useQuests } from '@/api/queries'
import type { Quest } from '@/api/types'
import { Card } from '@/design/Card'
import { ProgressBar } from '@/design/Progress'
import { useGame } from '@/game/store'
import { cn } from '@/lib/cn'
import { celebrate } from '@/lib/confetti'
import { useQueryClient } from '@tanstack/react-query'
import { BadgeCheck, BookOpen, CircleCheck, Flame, Gem, Search, Star, Target, Zap, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

const METRIC_ICON: Record<string, LucideIcon> = {
  lessonsCompleted: BookOpen,
  correctAnswers: CircleCheck,
  perfectLessons: Star,
  totalXP: Zap,
  topicsAsked: Search,
  streakDays: Flame,
}

export function QuestsCard({ compact }: { compact?: boolean }) {
  const { data } = useQuests()
  const qc = useQueryClient()
  const [claiming, setClaiming] = useState<string | null>(null)
  const quests = [...(data?.daily ?? []), ...(data?.weekly ?? [])]
  if (!quests.length) return null
  const done = quests.filter((q) => q.complete).length

  async function claim(quest: Quest) {
    setClaiming(quest.id)
    try {
      const res = await api.post<{ ok: boolean; rewardGems: number; rewardXp: number; balance: number }>(`quests/${encodeURIComponent(quest.id)}/claim`)
      useGame.setState({ gems: res.balance })
      if (res.rewardXp > 0) useGame.getState().addXP(res.rewardXp)
      celebrate()
      toast.success(`Quest claimed: +${res.rewardGems} gems${res.rewardXp ? ` and +${res.rewardXp} XP` : ''}`)
      await qc.invalidateQueries({ queryKey: ['quests'] })
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setClaiming(null)
    }
  }

  return (
    <Card className="p-4">
      <div className="mb-3 flex items-center gap-2">
        <Target className="size-5 text-yellow-deep dark:text-yellow" strokeWidth={2.6} />
        <h2 className="text-h3">Daily quests</h2>
        <span className="tabular ml-auto text-caption font-extrabold text-ink-2">{done}/{quests.length}</span>
      </div>
      <ul className="flex flex-col gap-3.5">
        {quests.map((q) => {
          const Icon = q.claimed ? BadgeCheck : (METRIC_ICON[q.metric] ?? Target)
          const tone = q.complete ? 'var(--c-primary)' : 'var(--c-secondary)'
          return (
            <li key={q.id} className="flex items-center gap-3">
              <span
                className="grid size-[38px] shrink-0 place-items-center rounded-full"
                style={{ background: `color-mix(in srgb, ${tone} 14%, transparent)`, color: q.complete ? 'var(--c-primary-text)' : tone }}
              >
                <Icon className="size-[18px]" strokeWidth={2.6} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 text-[0.9375rem] font-extrabold leading-tight">
                  <span className="truncate">{q.title}</span>
                  {q.cadence === 'weekly' && (
                    <span className="shrink-0 rounded-md bg-yellow-tint px-1.5 py-px text-[0.625rem] font-black text-[#8a6400] dark:text-yellow">Weekly</span>
                  )}
                </p>
                {!compact && <p className="truncate text-caption text-ink-2">{q.detail}</p>}
                <div className="mt-1.5 flex items-center gap-2">
                  <ProgressBar value={q.goal ? q.progress / q.goal : 0} className="h-2 flex-1" tone={q.complete ? 'primary' : 'secondary'} label={`${q.title} progress`} />
                  <span className="tabular text-[0.6875rem] font-extrabold text-ink-2">{Math.min(q.progress, q.goal)} / {q.goal}</span>
                </div>
              </div>
              {q.claimed ? (
                <CircleCheck className="size-6 shrink-0 text-primary-text" aria-label="Claimed" />
              ) : q.complete ? (
                <button
                  onClick={() => claim(q)}
                  disabled={claiming === q.id}
                  aria-label={`Claim ${q.rewardGems} gems for ${q.title}`}
                  className="flex h-9 shrink-0 items-center gap-1 rounded-full bg-primary px-3 text-caption font-black text-on-primary shadow-[0_3px_0_var(--c-primary-deep)] transition-transform active:translate-y-0.5 disabled:opacity-60"
                >
                  <Gem className="size-4" strokeWidth={2.8} /> {q.rewardGems}
                </button>
              ) : (
                <span className={cn('flex shrink-0 items-center gap-1 text-caption font-extrabold text-ink-3')}>
                  <Gem className="size-4" strokeWidth={2.6} /> {q.rewardGems}
                </span>
              )}
            </li>
          )
        })}
      </ul>
    </Card>
  )
}
