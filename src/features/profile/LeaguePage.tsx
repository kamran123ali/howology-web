import { useLeague } from '@/api/queries'
import { EmptyState } from '@/design/bits'
import { Card, Skeleton } from '@/design/Card'
import { LEAGUE_TIERS } from '@/game/constants'
import { useGame } from '@/game/store'
import { cn } from '@/lib/cn'
import { Trophy, Users, WifiOff } from 'lucide-react'
import { Fragment } from 'react'

export function LeaguePage() {
  const { data, isLoading, isError, refetch } = useLeague()
  const userId = useGame((s) => s.userId)

  if (isLoading) {
    return (
      <div className="mx-auto flex max-w-[640px] flex-col gap-3 pt-4" aria-busy="true" aria-label="Loading this week's league">
        <Skeleton className="h-32 !rounded-card" />
        {[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-14 !rounded-button" />)}
      </div>
    )
  }
  if (isError || !data) {
    return (
      <EmptyState
        icon={WifiOff}
        title="League needs a connection"
        message="Leagues are ranked on the server so everyone sees the same standings. Your XP is still being counted and will appear when you're back online."
        action="Try again"
        onAction={() => refetch()}
      />
    )
  }

  const tier = LEAGUE_TIERS[Math.max(0, Math.min(LEAGUE_TIERS.length - 1, data.tier))]
  const members = (data.members ?? []) as (typeof data.members[number] & { name?: string })[]
  const n = members.length
  const top = data.tier >= LEAGUE_TIERS.length - 1

  return (
    <div className="mx-auto flex max-w-[640px] flex-col gap-4 pt-2">
      <Card className="flex flex-col items-center gap-2 p-6 text-center">
        <Trophy className="size-11" style={{ color: tier.color }} fill="currentColor" strokeWidth={1.2} />
        <h1 className="text-h1">{data.tierName} League</h1>
        {!data.filling && data.yourRank !== null && <p className="font-extrabold">You're #{data.yourRank} of {n}</p>}
        <p className="text-caption text-ink-2">
          {top ? 'The top league. Hold your place.' : `Top ${data.promoteCount} move up${data.relegateCount ? `, bottom ${data.relegateCount} move down` : ''} when the week ends.`}
        </p>
      </Card>

      {data.filling && (
        <Card className="flex flex-col items-center gap-3 p-6 text-center">
          <span className="grid size-[88px] place-items-center rounded-full bg-secondary-tint text-secondary"><Users className="size-10" /></span>
          <h2 className="text-h2">Your league is still filling up</h2>
          <p className="max-w-[44ch] text-ink-2">
            Ranking starts once {data.minCohort} learners are competing this week. You're in. Keep earning XP and your place is saved.
          </p>
          <div className="grid w-full grid-cols-2 gap-2">
            <div className="rounded-button bg-surface-alt p-3"><p className="tabular text-[1.5rem] font-black">{n}</p><p className="text-caption text-ink-2">in your league</p></div>
            <div className="rounded-button bg-surface-alt p-3"><p className="tabular text-[1.5rem] font-black">{data.yourScore}</p><p className="text-caption text-ink-2">XP this week</p></div>
          </div>
        </Card>
      )}

      {n > 0 && (
        <ol className="flex flex-col gap-2">
          {members.map((m, i) => {
            const rank = m.rank ?? i + 1
            const promote = !data.filling && rank <= data.promoteCount
            const relegate = !data.filling && data.relegateCount > 0 && rank > n - data.relegateCount
            const you = m.isYou || (!!userId && m.userId === userId)
            return (
              <Fragment key={m.userId ?? i}>
                {!data.filling && data.relegateCount > 0 && rank === n - data.relegateCount + 1 && <Zone label="Relegation zone" tone="coral" />}
                <li className={cn('flex items-center gap-3 rounded-button border-[1.5px] bg-surface p-3.5', you ? 'border-secondary bg-secondary-tint' : 'border-transparent shadow-soft')}>
                  <span className={cn('tabular w-8 text-center font-black', promote ? 'text-primary-text' : relegate ? 'text-coral-deep dark:text-coral' : 'text-secondary')}>{rank}</span>
                  <span className="min-w-0 flex-1 truncate font-extrabold">{m.displayName ?? m.name ?? 'Learner'}{you && ' (you)'}</span>
                  <span className="tabular font-black">{m.score} <span className="text-caption font-bold text-ink-2">XP</span></span>
                </li>
                {!data.filling && data.promoteCount > 0 && rank === data.promoteCount && rank < n && <Zone label="Promotion zone" tone="primary" />}
              </Fragment>
            )
          })}
        </ol>
      )}
    </div>
  )
}

function Zone({ label, tone }: { label: string; tone: 'primary' | 'coral' }) {
  return (
    <li aria-hidden className={cn('flex items-center gap-3 py-1 text-[0.75rem] font-black', tone === 'primary' ? 'text-primary-text' : 'text-coral-deep dark:text-coral')}>
      <span className="h-px flex-1 bg-current opacity-30" /> {label} <span className="h-px flex-1 bg-current opacity-30" />
    </li>
  )
}
