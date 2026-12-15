import { useUI } from '@/app/ui'
import { continueAsGuest } from '@/auth/service'
import { Button } from '@/design/Button'
import { Pip } from '@/design/Pip'
import { Sheet } from '@/design/Sheet'
import { useGame } from '@/game/store'
import { Flame, Trophy, UserCheck, Zap } from 'lucide-react'
import { useState } from 'react'
import { AuthForm } from './AuthForm'

export function AuthSheet() {
  const auth = useUI((u) => u.auth)
  const setUI = useUI((u) => u.set)
  return (
    <Sheet open={!!auth} onOpenChange={(o) => !o && setUI({ auth: null })} title="Account" hideTitle size="sm">
      {auth && <AuthForm key={auth.mode} initialMode={auth.mode} onDone={() => setUI({ auth: null })} />}
    </Sheet>
  )
}

export function LoginNudgeSheet() {
  const open = useUI((u) => u.loginNudge)
  const setUI = useUI((u) => u.set)
  const openAuth = useUI((u) => u.openAuth)
  const xp = useGame((s) => s.totalXP)
  const streak = useGame((s) => s.streakCurrent)
  const achievements = useGame((s) => s.unlockedAchievements.length)
  const stats = [
    { icon: Zap, color: 'var(--c-yellow-deep)', value: xp, label: 'XP earned' },
    { icon: Flame, color: 'var(--c-coral)', value: streak, label: 'Day streak' },
    { icon: Trophy, color: 'var(--c-secondary)', value: achievements, label: 'Achievements' },
  ]
  return (
    <Sheet open={open} onOpenChange={(o) => setUI({ loginNudge: o })} title="Don't lose your progress!" hideTitle size="sm">
      <div className="flex flex-col items-center gap-4 pt-2 text-center">
        <Pip size={104} mood="wave" />
        <div>
          <h3 className="text-h2">Don't lose your progress!</h3>
          <p className="mt-1 text-ink-2">
            Your XP, streak and interests live only in this browser. A free account backs them up and follows you to any device.
          </p>
        </div>
        <div className="grid w-full grid-cols-3 gap-2">
          {stats.map((s) => (
            <div key={s.label} className="rounded-button bg-surface-alt p-3">
              <s.icon className="mx-auto size-5" style={{ color: s.color }} fill="currentColor" strokeWidth={1} />
              <p className="tabular mt-1 text-[1.25rem] font-black">{s.value}</p>
              <p className="text-[0.6875rem] font-bold text-ink-2">{s.label}</p>
            </div>
          ))}
        </div>
        <Button size="lg" full icon={<UserCheck className="size-5" />} onClick={() => openAuth('signup')}>Save my progress</Button>
        <button onClick={() => setUI({ loginNudge: false })} className="font-extrabold text-ink-2">Not now</button>
      </div>
    </Sheet>
  )
}

export function SessionExpiredDialog() {
  const open = useUI((u) => u.sessionExpired)
  const setUI = useUI((u) => u.set)
  const openAuth = useUI((u) => u.openAuth)
  const [busy, setBusy] = useState(false)
  return (
    <Sheet open={open} onOpenChange={() => {}} locked title="You've been signed out" size="sm"
      description="Your session ended, perhaps because you signed out on another device or changed your password. Your progress is safe in your account.">
      <div className="mt-5 flex flex-col gap-3">
        <Button
          size="lg"
          full
          loading={busy}
          onClick={async () => {
            setBusy(true)
            await continueAsGuest().catch(() => null)
            setBusy(false)
            setUI({ sessionExpired: false })
            openAuth('signin')
          }}
        >
          Sign in again
        </Button>
        <Button
          size="lg"
          full
          variant="soft"
          disabled={busy}
          onClick={async () => {
            setBusy(true)
            await continueAsGuest().catch(() => null)
            setBusy(false)
            setUI({ sessionExpired: false })
          }}
        >
          Continue as a guest
        </Button>
      </div>
    </Sheet>
  )
}
