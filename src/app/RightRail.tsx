import { useLeague } from '@/api/queries'
import { Card } from '@/design/Card'
import { ProgressRing } from '@/design/Progress'
import { QuestsCard } from '@/features/gamification/QuestsCard'
import { LEAGUE_TIERS } from '@/game/constants'
import { dailyGoalProgress, useGame } from '@/game/store'
import { ChevronRight, Trophy } from 'lucide-react'
import { Link } from 'react-router'

export function DailyGoalCard() {
  const todayXP = useGame((s) => s.todayXP)
  const dailyGoal = useGame((s) => s.dailyGoal)
  const pct = dailyGoalProgress({ todayXP, dailyGoal })
  const left = Math.max(0, dailyGoal - todayXP)
  return (
    <Card className="flex items-center gap-4 p-4">
      <ProgressRing value={pct} size={68} label={`Daily goal ${Math.round(pct * 100)} percent`}>
        <span className="tabular text-[0.9375rem] font-black">{Math.round(pct * 100)}%</span>
      </ProgressRing>
      <div className="min-w-0">
        <h2 className="text-h3">Today's goal</h2>
        <p className="text-caption text-ink-2">
          {left === 0 ? 'Done. Your streak is safe.' : `${left} XP to go of ${dailyGoal}`}
        </p>
      </div>
    </Card>
  )
}

export function LeagueMini() {
  const { data } = useLeague()
  if (!data) return null
  const tier = LEAGUE_TIERS[Math.max(0, Math.min(LEAGUE_TIERS.length - 1, data.tier))]
  return (
    <Link to="/league" className="block">
      <Card className="flex items-center gap-3 p-4 transition-transform hover:-translate-y-0.5">
        <span className="grid size-11 shrink-0 place-items-center rounded-full" style={{ background: `color-mix(in srgb, ${tier.color} 22%, transparent)` }}>
          <Trophy className="size-5" style={{ color: tier.color }} fill="currentColor" strokeWidth={1.5} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-h3">{data.tierName} League</h2>
          <p className="truncate text-caption text-ink-2">
            {data.filling || data.yourRank === null ? 'Earn XP this week to take a place' : `You're #${data.yourRank} with ${data.yourScore} XP`}
          </p>
        </div>
        <ChevronRight className="size-5 text-ink-3" />
      </Card>
    </Link>
  )
}

export function RightRail() {
  return (
    <aside aria-label="Today" className="sticky top-20 hidden h-fit w-[320px] shrink-0 flex-col gap-4 pt-2 min-[1180px]:flex">
      <DailyGoalCard />
      <QuestsCard compact />
      <LeagueMini />
    </aside>
  )
}
