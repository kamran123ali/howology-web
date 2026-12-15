import { useBoot } from '@/app/boot'
import { useUI, type PaywallContext } from '@/app/ui'
import { ApiError, errorMessage } from '@/api/errors'
import { Button } from '@/design/Button'
import { ErrorNote } from '@/design/bits'
import { Sheet } from '@/design/Sheet'
import { useGame } from '@/game/store'
import { cn } from '@/lib/cn'
import { celebrate } from '@/lib/confetti'
import { CircleCheck, Crown, FlaskConical, Hand, Images, MessageCircle, Shield, Sparkles, Zap, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { PLANS, subscribeTest, type PlanId } from './billing'

const HEADLINE: Record<PaywallContext, string> = {
  outOfEnergy: 'Never wait for energy again',
  aiQuota: 'Ask Pip as much as you like',
  aiTutor: 'Unlimited tutoring with Pip',
  gallery: 'See the real photos behind every topic',
  lessonPhoto: 'See the real photo behind this topic',
  narration: 'Listen to any lesson',
  perfectRun: "You're on a roll. Keep it going",
  settings: 'Every course stays free. Plus removes the limits',
  shop: 'Every course stays free. Plus removes the limits',
}

const BENEFITS: { icon: LucideIcon; title: string; detail: string }[] = [
  { icon: Zap, title: 'Unlimited energy', detail: 'Never stop mid-lesson waiting to refill' },
  { icon: Hand, title: 'No ads', detail: 'On any device you sign in on' },
  { icon: Sparkles, title: 'Unlimited Ask Pip', detail: 'Free is 5 new topics a day' },
  { icon: MessageCircle, title: 'Unlimited Pip Tutor', detail: 'Step-by-step hints with no daily cap' },
  { icon: Images, title: 'Rich photo galleries', detail: 'Real Wikipedia and NASA imagery on every topic' },
  { icon: Shield, title: 'Streak insurance', detail: 'Up to 3 missed days repaired a month' },
]

export function PaywallSheet() {
  const context = useUI((u) => u.paywall)
  const setUI = useUI((u) => u.set)
  const openAuth = useUI((u) => u.openAuth)
  const isGuest = useGame((s) => s.isGuest)
  const isPremium = useGame((s) => s.isPremium)
  const legal = useBoot((s) => s.config?.legal)
  const [plan, setPlan] = useState<PlanId>('howology_yearly')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const close = () => setUI({ paywall: null })

  async function subscribe() {
    if (isGuest) {
      close()
      openAuth('signup')
      toast.message('Create an account first, so your subscription has somewhere to live.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const ent = await subscribeTest(plan)
      if (!ent.isPremium) throw new ApiError({ status: 0, message: 'The subscription did not activate. Try again.' })
      celebrate('big')
      toast.success('Howology Plus is on. Enjoy unlimited energy!')
      close()
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 404
          ? "Test subscriptions aren't switched on for this server yet."
          : err instanceof ApiError && err.status === 403
            ? "This account isn't on the list of test subscribers."
            : errorMessage(err),
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet open={!!context} onOpenChange={(o) => !o && close()} title="Howology Plus" hideTitle>
      <div className="flex flex-col gap-5 pt-1">
        <div className="flex flex-col items-center gap-2 text-center">
          <span className="grid size-[88px] place-items-center rounded-full bg-linear-to-br from-yellow/40 to-primary/25">
            <Crown className="size-11 text-yellow-deep dark:text-yellow" fill="currentColor" strokeWidth={1.2} />
          </span>
          <p className="font-black text-primary-text">Howology Plus</p>
          <h3 className="text-h1">{context ? HEADLINE[context] : ''}</h3>
        </div>

        <ul className="flex flex-col gap-3">
          {BENEFITS.map((b) => (
            <li key={b.title} className="flex items-center gap-3">
              <span className="grid size-[38px] shrink-0 place-items-center rounded-full bg-primary-tint text-primary-text">
                <b.icon className="size-[18px]" strokeWidth={2.6} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-extrabold leading-tight">{b.title}</span>
                <span className="block text-caption text-ink-2">{b.detail}</span>
              </span>
              <CircleCheck className="size-5 shrink-0 text-primary-text" />
            </li>
          ))}
        </ul>

        {isPremium ? (
          <p className="rounded-card bg-primary-tint p-4 text-center font-extrabold text-primary-text">You already have Howology Plus.</p>
        ) : (
          <>
            <div role="radiogroup" aria-label="Plan" className="flex flex-col gap-2.5">
              {PLANS.map((p) => {
                const on = plan === p.id
                return (
                  <button
                    key={p.id}
                    role="radio"
                    aria-checked={on}
                    onClick={() => setPlan(p.id)}
                    className={cn(
                      'flex items-center gap-3 rounded-button border-2 p-3.5 text-left transition-colors',
                      on ? 'border-primary bg-primary-tint' : 'border-stroke bg-surface',
                    )}
                  >
                    <span className={cn('grid size-5 shrink-0 place-items-center rounded-full border-2', on ? 'border-primary' : 'border-ink-3')}>
                      {on && <span className="size-2.5 rounded-full bg-primary" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2 font-extrabold">
                        {p.name}
                        {p.best && <span className="rounded-md bg-coral px-1.5 py-px text-[0.625rem] font-black text-[#3d0f05]">Best value</span>}
                      </span>
                      <span className="block text-caption text-ink-2">{p.note}</span>
                    </span>
                    <span className="tabular text-right font-black">
                      {p.price}
                      <span className="text-caption font-bold text-ink-2">{p.period}</span>
                    </span>
                  </button>
                )
              })}
            </div>

            <p className="flex items-start gap-2.5 rounded-button bg-info-tint p-3 text-caption font-bold">
              <FlaskConical className="mt-0.5 size-4 shrink-0 text-[#1272b8] dark:text-info" />
              Test mode: no payment is taken. Subscribing switches Plus on for this account so the features can be tried.
            </p>

            <ErrorNote>{error}</ErrorNote>
            <Button size="lg" full loading={busy} onClick={subscribe}>
              {isGuest ? 'Create an account to subscribe' : 'Subscribe (test mode)'}
            </Button>
          </>
        )}

        <button onClick={close} className="self-center font-extrabold text-ink-2">Not now</button>
        {legal && (
          <p className="text-center text-[0.75rem] text-ink-3">
            <a href={legal.termsUrl} target="_blank" rel="noreferrer noopener" className="font-bold underline">Terms of Service</a>{' and '}
            <a href={legal.privacyUrl} target="_blank" rel="noreferrer noopener" className="font-bold underline">Privacy Policy</a>
          </p>
        )}
      </div>
    </Sheet>
  )
}
