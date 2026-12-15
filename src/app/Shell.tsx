// The frame around every main screen. Phones get the app's four-tab bar;
// wider screens get a side rail and, with room to spare, a right-hand column
// for the daily goal, quests and league.

import { useUI } from '@/app/ui'
import { Pip } from '@/design/Pip'
import { useGame } from '@/game/store'
import { cn } from '@/lib/cn'
import { useIsPhone, useIsWide } from '@/lib/useMediaQuery'
import { BookOpen, ClipboardList, Search, Settings, ShoppingBag, Smile, Sparkles, type LucideIcon } from 'lucide-react'
import { motion } from 'motion/react'
import { Suspense } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { RightRail } from './RightRail'
import { StatusStrip } from './StatusStrip'

const TABS: { to: string; label: string; icon: LucideIcon; color: string }[] = [
  { to: '/', label: 'Learn', icon: BookOpen, color: 'var(--c-primary-text)' },
  { to: '/quizzes', label: 'Quizzes', icon: ClipboardList, color: 'var(--c-secondary)' },
  { to: '/profile', label: 'Profile', icon: Smile, color: 'var(--c-info)' },
  { to: '/shop', label: 'Shop', icon: ShoppingBag, color: 'var(--c-coral)' },
]

function isActive(pathname: string, to: string): boolean {
  if (to === '/') return pathname === '/' || pathname.startsWith('/course')
  return pathname === to || pathname.startsWith(`${to}/`)
}

export function Shell() {
  const phone = useIsPhone()
  const wide = useIsWide()
  const galaxy = useGame((s) => s.enabledCosmetics.includes('cosmetic-galaxy') && s.purchasedItems.includes('cosmetic-galaxy'))

  return (
    <div className={cn('min-h-dvh', galaxy && 'starfield')}>
      {!phone && <SideRail />}
      <div className={cn(!phone && 'md:pl-[84px] lg:pl-[248px]')}>
        <header className="sticky top-0 z-30 border-b border-transparent bg-bg/85 backdrop-blur-md">
          <div className="mx-auto flex h-16 max-w-[1120px] items-center justify-between gap-3 px-4 sm:px-6">
            {phone ? <Wordmark /> : <SearchButton />}
            <StatusStrip />
          </div>
        </header>
        <div className="mx-auto flex max-w-[1120px] gap-8 px-4 pb-28 sm:px-6 md:pb-12">
          <main id="main" className="min-w-0 flex-1">
            <Suspense fallback={null}>
              <Outlet />
            </Suspense>
          </main>
          {wide && <RightRail />}
        </div>
      </div>
      {phone && <TabBar />}
    </div>
  )
}

function Wordmark() {
  return (
    <NavLink to="/" className="flex items-center gap-2" aria-label="Howology home">
      <Pip size={30} />
      <span className="hidden text-[1.15rem] font-black tracking-tight min-[400px]:inline">Howology</span>
    </NavLink>
  )
}

function SearchButton() {
  const setUI = useUI((u) => u.set)
  return (
    <button
      onClick={() => setUI({ palette: true })}
      className="flex h-10 w-full max-w-[320px] items-center gap-2.5 rounded-full bg-surface px-4 text-left text-[0.9375rem] font-semibold text-ink-3 shadow-soft transition-colors hover:text-ink-2"
    >
      <Search className="size-[18px]" strokeWidth={2.6} />
      <span className="flex-1 truncate">Search courses or ask anything</span>
      <kbd className="rounded-md bg-surface-alt px-1.5 py-0.5 text-[0.6875rem] font-extrabold text-ink-2">⌘K</kbd>
    </button>
  )
}

function SideRail() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  return (
    <aside className="fixed inset-y-0 left-0 z-40 flex w-[84px] flex-col border-r border-stroke bg-surface px-3 py-5 lg:w-[248px] lg:px-4">
      <NavLink to="/" className="mb-7 flex items-center gap-2.5 px-2" aria-label="Howology home">
        <Pip size={40} />
        <span className="hidden text-[1.35rem] font-black tracking-tight lg:inline">Howology</span>
      </NavLink>
      <nav aria-label="Main" className="flex flex-col gap-1.5">
        {TABS.map((tab) => {
          const active = isActive(pathname, tab.to)
          return (
            <NavLink
              key={tab.to}
              to={tab.to}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'relative flex h-12 items-center justify-center gap-3 rounded-[14px] px-3 font-extrabold transition-colors lg:justify-start',
                active ? 'text-ink' : 'text-ink-2 hover:bg-surface-alt hover:text-ink',
              )}
            >
              {active && (
                <motion.span
                  layoutId="rail-active"
                  className="absolute inset-0 rounded-[14px] border-2"
                  style={{ borderColor: `color-mix(in srgb, ${tab.color} 45%, transparent)`, background: `color-mix(in srgb, ${tab.color} 10%, transparent)` }}
                  transition={{ type: 'spring', stiffness: 500, damping: 38 }}
                />
              )}
              <tab.icon className="relative size-6 shrink-0" style={{ color: tab.color }} strokeWidth={2.5} />
              <span className="relative hidden lg:inline">{tab.label}</span>
              <span className="sr-only lg:hidden">{tab.label}</span>
            </NavLink>
          )
        })}
      </nav>
      <button
        onClick={() => navigate('/ask')}
        className="mt-5 flex h-12 items-center justify-center gap-2.5 rounded-[14px] bg-secondary-tint px-3 font-extrabold text-secondary transition-transform hover:-translate-y-0.5 lg:justify-start"
      >
        <Sparkles className="size-6 shrink-0" strokeWidth={2.5} />
        <span className="hidden lg:inline">Ask anything</span>
        <span className="sr-only lg:hidden">Ask anything</span>
      </button>
      <NavLink
        to="/settings"
        className={({ isActive: a }) =>
          cn('mt-auto flex h-12 items-center justify-center gap-3 rounded-[14px] px-3 font-extrabold lg:justify-start', a ? 'bg-surface-alt text-ink' : 'text-ink-2 hover:bg-surface-alt hover:text-ink')
        }
      >
        <Settings className="size-6 shrink-0" strokeWidth={2.4} />
        <span className="hidden lg:inline">Settings</span>
        <span className="sr-only lg:hidden">Settings</span>
      </NavLink>
    </aside>
  )
}

function TabBar() {
  const { pathname } = useLocation()
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-stroke bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md"
    >
      <div className="mx-auto grid max-w-md grid-cols-4">
        {TABS.map((tab) => {
          const active = isActive(pathname, tab.to)
          return (
            <NavLink
              key={tab.to}
              to={tab.to}
              aria-current={active ? 'page' : undefined}
              className="relative flex h-16 flex-col items-center justify-center gap-0.5"
            >
              {active && (
                <motion.span
                  layoutId="tab-active"
                  className="absolute top-0 h-1 w-10 rounded-b-full"
                  style={{ background: tab.color }}
                  transition={{ type: 'spring', stiffness: 500, damping: 38 }}
                />
              )}
              <tab.icon className="size-6" style={{ color: active ? tab.color : 'var(--c-ink-3)' }} strokeWidth={2.5} />
              <span className={cn('text-[0.6875rem] font-extrabold', active ? 'text-ink' : 'text-ink-3')}>{tab.label}</span>
            </NavLink>
          )
        })}
      </div>
    </nav>
  )
}
