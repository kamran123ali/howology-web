import { useUI } from '@/app/ui'
import { useLeague } from '@/api/queries'
import { MixUpsSection } from './MixUps'
import { SectionTitle } from '@/design/bits'
import { Card, Chip } from '@/design/Card'
import { LEVEL_ICONS } from '@/design/icons'
import { Pip } from '@/design/Pip'
import { ProgressBar, ProgressRing } from '@/design/Progress'
import { LEAGUE_TIERS, XP_PER_LEVEL, levelTitle } from '@/game/constants'
import { useContent } from '@/game/content'
import { canonicalDomain, domainColor } from '@/game/interests'
import { useGame, userLevel, xpIntoLevel } from '@/game/store'
import { cn } from '@/lib/cn'
import {
  Award, BadgeCheck, BarChart3, BookOpen, CalendarDays, ChevronRight, CircleHelp, Flame, Footprints, Gem, Globe, GraduationCap, LayoutGrid,
  Orbit, Search, Settings, Shell, Star, Trophy, UserPlus, Zap, type LucideIcon,
} from 'lucide-react'
import { useMemo } from 'react'
import { Link } from 'react-router'

const ACHIEVEMENT_ICON: Record<string, LucideIcon> = {
  'first-steps': Footprints, 'curious-five': BookOpen, flawless: Star, 'perfect-streak': Star, 'xp-500': Zap,
  'xp-2000': GraduationCap, 'streak-3': Flame, 'streak-7': Flame, 'sharp-50': BadgeCheck, explorer: Search,
}
const COLLECTIBLE: Record<string, { icon?: LucideIcon; glyph?: string; color: string }> = {
  'el-hydrogen': { glyph: 'H', color: '#4DB6FF' }, 'el-oxygen': { glyph: 'O', color: '#FF6B4A' }, 'el-carbon': { glyph: 'C', color: '#5A6072' },
  'pl-earth': { icon: Globe, color: '#00C7A7' }, 'pl-mars': { icon: Orbit, color: '#FF6B4A' }, 'pl-jupiter': { icon: Orbit, color: '#F2994A' },
  'sp-paramecium': { icon: CircleHelp, color: '#3FB984' }, 'sp-octopus': { icon: Shell, color: '#6B5CFF' },
}

export function ProfilePage() {
  const s = useGame()
  const openAuth = useUI((u) => u.openAuth)
  const setUI = useUI((u) => u.set)
  const { data: league } = useLeague()
  const courses = useContent((c) => c.courses)
  const level = userLevel(s.totalXP)
  const LevelIcon = LEVEL_ICONS[s.level - 1]

  // Mastery is tracked per skill; group skills by the domain of a course that teaches them.
  const mastery = useMemo(() => {
    const skillDomain = new Map<string, string>()
    for (const c of Object.values(courses)) for (const tag of c.skillTags ?? []) skillDomain.set(tag, c.domain)
    const sums = new Map<string, { total: number; n: number; name: string }>()
    for (const [tag, value] of Object.entries(s.skillMastery)) {
      const domain = skillDomain.get(tag) ?? skillDomain.get(tag.split('.')[0])
      if (!domain) continue
      const key = canonicalDomain(domain)
      const row = sums.get(key) ?? { total: 0, n: 0, name: domain }
      row.total += value
      row.n += 1
      sums.set(key, row)
    }
    return [...sums.values()].map((r) => ({ name: r.name, value: r.total / r.n })).sort((a, b) => b.value - a.value)
  }, [courses, s.skillMastery])

  const attempts = Object.values(s.skillAttemptCount).reduce((a, b) => a + b, 0)
  const week = s.quizResults.filter((r) => Date.now() - r.date < 7 * 86_400_000)
  const weekAccuracy = week.length ? week.reduce((a, r) => a + (r.total ? r.correct / r.total : 0), 0) / week.length : null
  const tier = LEAGUE_TIERS[Math.max(0, Math.min(LEAGUE_TIERS.length - 1, league?.tier ?? 0))]

  const stats = [
    { icon: Flame, color: 'var(--c-coral)', value: s.streakCurrent, label: 'Day streak', onClick: () => setUI({ streak: true }) },
    { icon: Zap, color: 'var(--c-yellow-deep)', value: s.totalXP.toLocaleString(), label: 'Total XP' },
    { icon: Gem, color: 'var(--c-primary-text)', value: s.gems.toLocaleString(), label: 'Gems' },
    { icon: BadgeCheck, color: 'var(--c-secondary)', value: s.completedLessons.length, label: 'Lessons' },
  ]

  return (
    <div className="mx-auto flex max-w-[720px] flex-col gap-5 pt-2">
      <header className="flex items-center gap-4">
        <Pip size={104} mood="wave" />
        <div className="min-w-0 flex-1">
          <h1 className="line-clamp-2 text-[1.5rem] leading-tight font-extrabold break-words sm:text-h1">{s.displayName}</h1>
          {!s.isGuest && s.email && (
            <p className="flex items-center gap-1.5 truncate text-caption text-ink-2">
              {s.email} {s.emailVerified && <BadgeCheck className="size-4 shrink-0 text-primary-text" aria-label="Email confirmed" />}
            </p>
          )}
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Chip tone="secondary"><LevelIcon className="size-3.5" /> {levelTitle(s.level)}</Chip>
            <Chip tone="primary"><Star className="size-3.5" fill="currentColor" strokeWidth={0} /> Level {level}</Chip>
          </div>
        </div>
        <Link to="/settings" aria-label="Settings" className="grid size-11 shrink-0 place-items-center rounded-full bg-surface text-ink-2 shadow-soft md:hidden">
          <Settings className="size-5" />
        </Link>
      </header>

      {s.isGuest && (
        <button onClick={() => openAuth('signup')} className="flex items-center gap-3.5 rounded-card border-[1.5px] border-secondary/40 bg-secondary-tint p-4 text-left">
          <UserPlus className="size-7 shrink-0 text-secondary" />
          <span className="flex-1">
            <span className="block font-extrabold">Create a free account</span>
            <span className="block text-caption text-ink-2">Back up your XP and streak, and sync to any device</span>
          </span>
          <ChevronRight className="size-5 text-ink-3" />
        </button>
      )}

      <Card className="p-4">
        <div className="mb-2 flex justify-between text-caption font-extrabold">
          <span>Level {level}</span>
          <span className="tabular text-ink-2">{xpIntoLevel(s.totalXP)} / {XP_PER_LEVEL} XP</span>
        </div>
        <ProgressBar value={xpIntoLevel(s.totalXP) / XP_PER_LEVEL} label={`Progress to level ${level + 1}`} />
      </Card>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map((t) => {
          const body = (
            <>
              <t.icon className="size-6" style={{ color: t.color }} strokeWidth={2.4} />
              <p className="tabular mt-2 text-[1.5rem] leading-none font-black">{t.value}</p>
              <p className="mt-1 text-caption font-bold text-ink-2">{t.label}</p>
            </>
          )
          return t.onClick ? (
            <button key={t.label} onClick={t.onClick} className="rounded-card bg-surface p-4 text-left shadow-soft transition-transform hover:-translate-y-0.5">{body}</button>
          ) : (
            <div key={t.label} className="rounded-card bg-surface p-4 shadow-soft">{body}</div>
          )
        })}
      </div>

      <Link to="/profile/stats" className="flex items-center gap-3.5 rounded-card bg-surface p-4 shadow-soft transition-transform hover:-translate-y-0.5">
        <BarChart3 className="size-6 text-info" />
        <span className="flex-1">
          <span className="block font-extrabold">My stats</span>
          <span className="block text-caption text-ink-2">Study time, quizzes and mistakes to review</span>
        </span>
        <ChevronRight className="size-5 text-ink-3" />
      </Link>

      <div className="grid gap-5 sm:grid-cols-2">
        <Card className="p-4">
          <SectionTitle icon={BarChart3} color="var(--c-primary-text)">Mastery by domain</SectionTitle>
          {mastery.length === 0 ? (
            <p className="text-caption text-ink-2">Complete a few lessons to see your mastery grow.</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {mastery.map((m) => (
                <li key={m.name}>
                  <div className="mb-1 flex justify-between text-caption font-extrabold">
                    <span>{m.name}</span>
                    <span className="tabular">{Math.round(m.value * 100)}%</span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-stroke">
                    <div className="h-full rounded-full" style={{ width: `${m.value * 100}%`, background: domainColor(m.name) }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card className="flex items-center gap-4 p-4">
          <ProgressRing value={attempts ? s.correctAnswers / Math.max(attempts, s.correctAnswers) : 0} size={92} stroke={9}>
            <span className="text-center">
              <span className="tabular block text-[1.125rem] leading-none font-black">
                {attempts ? `${Math.round((s.correctAnswers / Math.max(attempts, s.correctAnswers)) * 100)}%` : '–'}
              </span>
              <span className="text-[0.625rem] font-bold text-ink-2">accuracy</span>
            </span>
          </ProgressRing>
          <div>
            <p className="text-caption font-bold text-ink-2">Answered</p>
            <p className="tabular text-h2">{attempts} questions</p>
            <p className="tabular text-caption text-ink-2">{s.correctAnswers} correct on this device</p>
          </div>
        </Card>
      </div>

      <MixUpsSection />

      <Link to="/league" className="flex items-center gap-3.5 rounded-card bg-surface p-4 shadow-soft transition-transform hover:-translate-y-0.5">
        <Trophy className="size-7" style={{ color: tier.color }} fill="currentColor" strokeWidth={1.4} />
        <span className="flex-1">
          <span className="block font-extrabold">{league?.tierName ?? tier.name} League</span>
          <span className="tabular block text-caption text-ink-2">{league?.yourScore ?? 0} points this week</span>
        </span>
        <ChevronRight className="size-5 text-ink-3" />
      </Link>

      <Card className="p-4">
        <SectionTitle icon={Award} color="var(--c-yellow-deep)" aside={`${s.unlockedAchievements.length}/${s.achievementCatalog.length}`}>Achievements</SectionTitle>
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(92px,1fr))] gap-3">
          {s.achievementCatalog.map((a) => {
            const on = s.unlockedAchievements.includes(a.id)
            const Icon = ACHIEVEMENT_ICON[a.id] ?? Award
            return (
              <li key={a.id} className={cn('flex flex-col items-center gap-1.5 text-center', !on && 'opacity-55')} title={a.detail}>
                <span className={cn('grid size-14 place-items-center rounded-full', on ? 'bg-yellow-tint text-yellow-deep dark:text-yellow' : 'bg-surface-alt text-ink-3')}>
                  <Icon className="size-6" strokeWidth={2.4} />
                </span>
                <span className="text-[0.75rem] leading-tight font-extrabold">{a.title}</span>
                <span className="sr-only">{on ? 'Unlocked' : 'Locked'}: {a.detail}</span>
              </li>
            )
          })}
        </ul>
      </Card>

      <Card className="p-4">
        <SectionTitle icon={LayoutGrid} color="var(--c-secondary)" aside={`${s.unlockedCollectibles.length}/${s.collectibleCatalog.length}`}>Collection</SectionTitle>
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(92px,1fr))] gap-3">
          {s.collectibleCatalog.map((c) => {
            const on = s.unlockedCollectibles.includes(c.id)
            const art = COLLECTIBLE[c.id] ?? { icon: CircleHelp, color: 'var(--c-secondary)' }
            return (
              <li key={c.id} className="flex flex-col items-center gap-1.5 text-center" title={on ? c.fact : 'Keep learning to discover this'}>
                <span
                  className="grid size-14 place-items-center rounded-[16px] text-[1.25rem] font-black"
                  style={on ? { background: `color-mix(in srgb, ${art.color} 18%, transparent)`, color: art.color } : { background: 'var(--c-surface-alt)', color: 'var(--c-ink-3)' }}
                >
                  {!on ? '?' : art.icon ? <art.icon className="size-6" /> : art.glyph}
                </span>
                <span className="text-[0.75rem] leading-tight font-extrabold">{on ? c.name : '???'}</span>
              </li>
            )
          })}
        </ul>
      </Card>

      <Card className="p-4">
        <SectionTitle icon={CalendarDays} color="var(--c-info)">This week</SectionTitle>
        <dl className="grid grid-cols-3 gap-2 text-center">
          {[
            ['XP earned', week.reduce((a, r) => a + r.xpEarned, 0).toLocaleString()],
            ['Avg accuracy', weekAccuracy === null ? '–' : `${Math.round(weekAccuracy * 100)}%`],
            ['Quizzes', String(week.length)],
          ].map(([label, value]) => (
            <div key={label} className="rounded-button bg-surface-alt p-3">
              <dd className="tabular text-[1.25rem] font-black">{value}</dd>
              <dt className="text-[0.75rem] font-bold text-ink-2">{label}</dt>
            </div>
          ))}
        </dl>
      </Card>
    </div>
  )
}
