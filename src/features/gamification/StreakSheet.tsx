import { useUI } from '@/app/ui'
import { Button } from '@/design/Button'
import { ProgressBar } from '@/design/Progress'
import { Sheet } from '@/design/Sheet'
import { STREAK_AUTO_REPAIRS_PER_MONTH } from '@/game/constants'
import { dailyGoalProgress, useGame } from '@/game/store'
import { cn } from '@/lib/cn'
import { CircleDashed, Flame, Snowflake, Trophy } from 'lucide-react'

export function StreakSheet() {
  const open = useUI((u) => u.streak)
  const setUI = useUI((u) => u.set)
  const s = useGame()
  const pct = dailyGoalProgress(s)
  const left = Math.max(0, s.dailyGoal - s.todayXP)
  const repairsLeft = Math.max(0, STREAK_AUTO_REPAIRS_PER_MONTH - s.streakAutoRepairsUsed)

  // Last seven days, today on the right. A day is lit if the streak covers it.
  const coveredThrough = s.streakCountedToday ? 0 : 1
  const days = Array.from({ length: 7 }, (_, i) => {
    const ago = 6 - i
    const lit = s.streakCurrent > 0 && ago >= coveredThrough && ago < coveredThrough + s.streakCurrent
    const d = new Date(Date.now() - ago * 86_400_000)
    return { ago, lit, label: d.toLocaleDateString(undefined, { weekday: 'narrow' }) }
  })

  const rules: [string, string][] = [
    ['Grow it daily', `Earn your daily goal (${s.dailyGoal} XP) any way you like, through lessons, quizzes or challenges, and your streak grows by 1 that day.`],
    ['Freezes protect you', `Miss a day and a Streak Freeze is used automatically, one per missed day. You have ${s.streakFreezes} right now.`],
    ...(s.isPremium ? [['Plus repairs it for you', `${STREAK_AUTO_REPAIRS_PER_MONTH} automatic repairs a month, used before your freezes. ${repairsLeft} left this month.`] as [string, string]] : []),
    ['Missing more resets it', 'Skip more days than you have cover for and the streak resets to 0. Your longest streak is always remembered.'],
    ['Stock up in the Shop', 'Buy extra Streak Freezes with gems before a busy day or a holiday.'],
    ['Tune your goal', 'Change your daily XP goal in Settings. A smaller goal is easier to keep; a bigger one earns XP faster.'],
  ]

  return (
    <Sheet open={open} onOpenChange={(o) => setUI({ streak: o })} title={`${s.streakCurrent} day streak`} hideTitle>
      <div className="flex flex-col gap-5 pt-1">
        <div className="flex flex-col items-center gap-1 text-center">
          <Flame className={cn('size-16', s.streakCurrent > 0 ? 'text-coral' : 'text-ink-3')} fill="currentColor" strokeWidth={0} />
          <h3 className="text-h1">{s.streakCurrent} day streak</h3>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {[
            { icon: Flame, color: 'var(--c-coral)', value: s.streakCurrent, label: 'Current' },
            { icon: Trophy, color: 'var(--c-yellow-deep)', value: s.streakLongest, label: 'Longest' },
            { icon: Snowflake, color: 'var(--c-info)', value: s.streakFreezes, label: 'Freezes' },
          ].map((t) => (
            <div key={t.label} className="rounded-button bg-surface-alt p-3 text-center">
              <t.icon className="mx-auto size-5" style={{ color: t.color }} strokeWidth={2.6} />
              <p className="tabular mt-1 text-[1.25rem] font-black">{t.value}</p>
              <p className="text-[0.75rem] font-bold text-ink-2">{t.label}</p>
            </div>
          ))}
        </div>
        <ol aria-label="Last seven days" className="flex justify-between">
          {days.map((d) => (
            <li key={d.ago} className="flex flex-col items-center gap-1">
              <span
                className={cn('grid size-[34px] place-items-center rounded-full', d.lit ? 'bg-coral-tint text-coral' : 'bg-surface-alt text-ink-3')}
                aria-label={`${d.ago === 0 ? 'Today' : `${d.ago} days ago`}: ${d.lit ? 'goal met' : 'not met'}`}
              >
                {d.lit ? <Flame className="size-4" fill="currentColor" strokeWidth={0} /> : d.ago === 0 ? <CircleDashed className="size-4" /> : null}
              </span>
              <span className="text-[0.6875rem] font-bold text-ink-3">{d.label}</span>
            </li>
          ))}
        </ol>
        <div className="rounded-button bg-surface-alt p-3.5">
          <p className="mb-2 font-extrabold">{left === 0 ? 'Goal hit. Your streak is safe! 🎉' : `${left} XP to secure today`}</p>
          <ProgressBar value={pct} tone="coral" label="Today's goal" />
        </div>
        <section>
          <h4 className="mb-2 text-h3">How your streak works</h4>
          <dl className="flex flex-col gap-2.5">
            {rules.map(([title, body]) => (
              <div key={title}>
                <dt className="font-extrabold">{title}</dt>
                <dd className="text-caption text-ink-2">{body}</dd>
              </div>
            ))}
          </dl>
        </section>
        <Button size="lg" full onClick={() => setUI({ streak: false })}>Keep it going</Button>
      </div>
    </Sheet>
  )
}
