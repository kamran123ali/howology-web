import { useBoot } from '@/app/boot'
import { useUI } from '@/app/ui'
import { api } from '@/api/client'
import { errorMessage } from '@/api/errors'
import { signOut } from '@/auth/service'
import { Button } from '@/design/Button'
import { Sheet } from '@/design/Sheet'
import { AIDisclosureBody } from '@/features/ask/AIDisclosure'
import { canConsentToAnalytics } from '@/features/onboarding/AgeGate'
import { cancelTest } from '@/features/shop/billing'
import { APP_VERSION } from '@/api/client'
import { COSMETIC_GALAXY, DAILY_GOALS, LEVELS, MAX_ENERGY } from '@/game/constants'
import { hasUnlimited } from '@/game/energy'
import { usePath } from '@/game/path'
import type { ThemePref } from '@/game/state'
import { energyOf, useGame } from '@/game/store'
import { hydrate, pushPreferencesNow, recordConsent } from '@/game/sync'
import { cn } from '@/lib/cn'
import * as Switch from '@radix-ui/react-switch'
import { ChevronRight, Crown, LogOut, Trash2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'

function Section({ title, footer, children }: { title: string; footer?: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 px-1 text-caption font-extrabold text-ink-2">{title}</h2>
      <div className="divide-y divide-stroke overflow-hidden rounded-card bg-surface shadow-soft">{children}</div>
      {footer && <p className="mt-1.5 px-1 text-[0.75rem] text-ink-3">{footer}</p>}
    </section>
  )
}

function Row({ label, detail, children, onClick, danger }: { label: string; detail?: string; children?: ReactNode; onClick?: () => void; danger?: boolean }) {
  const body = (
    <>
      <span className="min-w-0 flex-1">
        <span className={cn('block font-bold', danger && 'text-coral-deep dark:text-coral')}>{label}</span>
        {detail && <span className="block text-caption text-ink-2">{detail}</span>}
      </span>
      {children ?? (onClick && <ChevronRight className="size-5 shrink-0 text-ink-3" />)}
    </>
  )
  const cls = 'flex min-h-[56px] w-full items-center gap-3 px-4 py-2.5 text-left'
  return onClick ? <button onClick={onClick} className={cn(cls, 'hover:bg-surface-alt')}>{body}</button> : <div className={cls}>{body}</div>
}

function Toggle({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <Switch.Root
      checked={checked}
      onCheckedChange={onChange}
      disabled={disabled}
      aria-label={label}
      className="relative h-7 w-12 shrink-0 rounded-full bg-stroke transition-colors data-[state=checked]:bg-primary disabled:opacity-50"
    >
      <Switch.Thumb className="block size-[22px] translate-x-[3px] rounded-full bg-white shadow-soft transition-transform data-[state=checked]:translate-x-[23px]" />
    </Switch.Root>
  )
}

const selectCls = 'h-10 max-w-[60%] rounded-[12px] bg-surface-alt px-3 font-bold outline-none focus:ring-2 focus:ring-secondary'

export function SettingsPage() {
  const s = useGame()
  const config = useBoot((b) => b.config)
  const setUI = useUI((u) => u.set)
  const openAuth = useUI((u) => u.openAuth)
  const openPaywall = useUI((u) => u.openPaywall)
  const openEnergy = useUI((u) => u.openEnergy)
  const navigate = useNavigate()
  const [name, setName] = useState(s.displayName)
  const [confirm, setConfirm] = useState<'signout' | 'reset' | 'cancel' | null>(null)
  const [aiInfo, setAiInfo] = useState(false)
  const [busy, setBusy] = useState(false)
  const unlimited = hasUnlimited(energyOf(s), s.isPremium, Date.now())
  const ownedCosmetics = s.purchasedItems.filter((id) => id.startsWith('cosmetic-'))
  const canShare = canConsentToAnalytics(s.ageBracket)
  const webSub = s.entitlement?.isPremium && s.entitlement.productId?.startsWith('howology_') && s.entitlement.environment === 'Sandbox'

  function commitName() {
    const next = name.trim() || 'Curious Mind'
    setName(next)
    if (next !== s.displayName) s.setDisplayName(next)
  }

  async function run(action: () => Promise<unknown>, done: string) {
    setBusy(true)
    try {
      await action()
      toast.success(done)
      setConfirm(null)
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  function setPush(patch: Partial<typeof s.push>) {
    s.setPush(patch)
    api.put('notifications/preferences', patch).catch(() => {})
  }

  return (
    <div className="mx-auto flex max-w-[640px] flex-col gap-6 pt-2">
      <h1 className="text-h1">Settings</h1>

      <Section title="Profile">
        <Row label="Display name">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={commitName}
            onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
            maxLength={40}
            aria-label="Display name"
            className={cn(selectCls, 'w-[55%] text-right')}
          />
        </Row>
      </Section>

      <Section title="Learning">
        <Row label="Expertise level" detail={LEVELS[s.level - 1]?.subtitle}>
          <select
            aria-label="Expertise level"
            value={s.level}
            onChange={async (e) => {
              s.setLevel(Number(e.target.value))
              await pushPreferencesNow().catch(() => {})
              void usePath.getState().refresh().catch(() => {})
            }}
            className={selectCls}
          >
            {LEVELS.map((l) => <option key={l.level} value={l.level}>{l.title}</option>)}
          </select>
        </Row>
        <Row label="Your topics" detail={`${s.interests.length + s.customInterests.length} picked`} onClick={() => setUI({ interests: true })} />
        <Row label="Daily goal">
          <select aria-label="Daily goal" value={s.dailyGoal} onChange={(e) => s.setDailyGoal(Number(e.target.value))} className={selectCls}>
            {DAILY_GOALS.map((g) => <option key={g.xp} value={g.xp}>{g.title}, {g.xp} XP</option>)}
          </select>
        </Row>
      </Section>

      <Section title="Sound and appearance" footer={s.enabledCosmetics.includes(COSMETIC_GALAXY) ? 'Galaxy uses a dark look, so it overrides the theme while it is on.' : undefined}>
        <Row label="Sound effects"><Toggle label="Sound effects" checked={s.soundEnabled} onChange={s.setSound} /></Row>
        <Row label="Theme">
          <div role="radiogroup" aria-label="Theme" className="flex rounded-[12px] bg-surface-alt p-1">
            {(['system', 'light', 'dark'] as ThemePref[]).map((t) => (
              <button key={t} role="radio" aria-checked={s.theme === t} onClick={() => s.setTheme(t)}
                className={cn('h-8 rounded-[9px] px-3 text-caption font-extrabold capitalize', s.theme === t ? 'bg-surface text-ink shadow-soft' : 'text-ink-2')}>
                {t}
              </button>
            ))}
          </div>
        </Row>
        {ownedCosmetics.map((id) => (
          <Row key={id} label={id === COSMETIC_GALAXY ? 'Galaxy theme' : 'Golden Pip'}>
            <Toggle label={id} checked={s.enabledCosmetics.includes(id)} onChange={(v) => s.setCosmeticEnabled(id, v)} />
          </Row>
        ))}
      </Section>

      <Section title="Notifications on your phone" footer="These control the Howology app on your phone or tablet. The web version doesn't send notifications.">
        <Row label="Streak reminders"><Toggle label="Streak reminders" checked={s.push.streak} onChange={(v) => setPush({ streak: v })} /></Row>
        <Row label="League results"><Toggle label="League results" checked={s.push.league} onChange={(v) => setPush({ league: v })} /></Row>
        <Row label="Quest reminders"><Toggle label="Quest reminders" checked={s.push.quests} onChange={(v) => setPush({ quests: v })} /></Row>
        <Row label="Weekly recap"><Toggle label="Weekly recap" checked={s.push.digest} onChange={(v) => setPush({ digest: v })} /></Row>
      </Section>

      <Section title="Energy">
        <Row label="Energy"><span className="tabular font-extrabold text-ink-2">{unlimited ? 'Unlimited' : `${s.energy} / ${MAX_ENERGY}`}</span></Row>
        <Row label="How energy works" onClick={() => openEnergy('explain')} />
      </Section>

      <Section title="Howology Plus">
        {s.isPremium ? (
          <>
            <Row label="Howology Plus is active" detail={s.entitlement?.expiresAt ? `Renews ${new Date(s.entitlement.expiresAt).toLocaleDateString()}` : undefined}>
              <Crown className="size-6 text-yellow-deep dark:text-yellow" fill="currentColor" strokeWidth={1.4} />
            </Row>
            {webSub && <Row label="Cancel test subscription" danger onClick={() => setConfirm('cancel')} />}
          </>
        ) : (
          <Row label="Upgrade to Howology Plus" detail="Unlimited energy, unlimited Pip, real photos" onClick={() => openPaywall('settings')} />
        )}
      </Section>

      <Section title="Account">
        {s.isGuest ? (
          <Row label="Sign in or create an account" detail="Back up progress and sync to other devices" onClick={() => openAuth('signin')} />
        ) : (
          <>
            <Row label={s.email ?? 'Signed in'} detail="Progress and preferences synced" />
            <Row label="Manage account" onClick={() => navigate('/settings/account')} />
            <Row label="Sign out" danger onClick={() => setConfirm('signout')}><LogOut className="size-5 text-coral" /></Row>
          </>
        )}
      </Section>

      <Section title="Privacy" footer={canShare ? 'Anonymous usage data helps us work out which features actually help. Never sold.' : 'Usage data is never collected for learners under the age of consent.'}>
        <Row label="Share usage data">
          <Toggle
            label="Share usage data"
            checked={!!s.analyticsConsent && canShare}
            disabled={!canShare}
            onChange={(v) => {
              s.setAnalyticsConsent(v)
              recordConsent('analytics', config?.legal.privacyVersion ?? '1', v).catch(() => {})
            }}
          />
        </Row>
      </Section>

      <Section title="About">
        <Row label="Version"><span className="tabular text-ink-2">{APP_VERSION} (web)</span></Row>
        <Row label="How topics are made" onClick={() => setAiInfo(true)} />
        {config?.legal && (
          <>
            <a href={config.legal.termsUrl} target="_blank" rel="noreferrer noopener" className="flex min-h-[56px] items-center px-4 font-bold hover:bg-surface-alt">Terms of Service</a>
            <a href={config.legal.privacyUrl} target="_blank" rel="noreferrer noopener" className="flex min-h-[56px] items-center px-4 font-bold hover:bg-surface-alt">Privacy Policy</a>
            <a href={config.legal.supportUrl} target="_blank" rel="noreferrer noopener" className="flex min-h-[56px] items-center px-4 font-bold hover:bg-surface-alt">Help and contact</a>
          </>
        )}
      </Section>

      <Section title="Danger zone">
        <Row label="Reset all progress" danger onClick={() => setConfirm('reset')}><Trash2 className="size-5 text-coral" /></Row>
      </Section>

      <p className="pb-4 text-center text-caption text-ink-3"><Link to="/" className="font-bold underline">Back to Learn</Link></p>

      <Sheet open={confirm === 'signout'} onOpenChange={(o) => !o && setConfirm(null)} title="Sign out?" description="Your progress is saved to your account. Sign back in on any device to pick up where you left off." size="sm">
        <div className="mt-5 flex flex-col gap-2.5">
          <Button size="lg" full variant="coral" loading={busy} onClick={() => run(async () => { await signOut(); navigate('/') }, 'Signed out')}>Sign out</Button>
          <Button size="lg" full variant="soft" onClick={() => setConfirm(null)}>Cancel</Button>
        </div>
      </Sheet>
      <Sheet open={confirm === 'reset'} onOpenChange={(o) => !o && setConfirm(null)} title="Reset your progress?" description="This clears your XP, streak, completed lessons and mastery. Your gems and purchases are kept." size="sm">
        <div className="mt-5 flex flex-col gap-2.5">
          <Button size="lg" full variant="coral" loading={busy}
            onClick={() => run(async () => { await api.post('me/reset'); useGame.setState({ quizResults: [], correctAnswers: 0, todayXP: 0, outbox: [] }); await hydrate() }, 'Progress reset')}>
            Reset
          </Button>
          <Button size="lg" full variant="soft" onClick={() => setConfirm(null)}>Cancel</Button>
        </div>
      </Sheet>
      <Sheet open={confirm === 'cancel'} onOpenChange={(o) => !o && setConfirm(null)} title="Cancel the test subscription?" description="Plus features switch off straight away. No payment was taken, so there is nothing to refund." size="sm">
        <div className="mt-5 flex flex-col gap-2.5">
          <Button size="lg" full variant="coral" loading={busy} onClick={() => run(cancelTest, 'Test subscription cancelled')}>Cancel subscription</Button>
          <Button size="lg" full variant="soft" onClick={() => setConfirm(null)}>Keep Plus</Button>
        </div>
      </Sheet>
      <Sheet open={aiInfo} onOpenChange={setAiInfo} title="How answers are made" size="sm">
        <div className="mt-4 flex flex-col gap-4">
          <AIDisclosureBody />
          <Button size="lg" full variant="soft" onClick={() => setAiInfo(false)}>Done</Button>
        </div>
      </Sheet>
    </div>
  )
}
