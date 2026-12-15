// Manage the signed-in account. Copy follows the iOS Features/Profile/AccountView.swift.

import { ApiError, errorMessage } from '@/api/errors'
import { useAccount } from '@/api/queries'
import { changeEmail, changePassword, deleteAccount, exportData, resendVerification, signOut, unlinkProvider } from '@/auth/service'
import { Button } from '@/design/Button'
import { ErrorNote } from '@/design/bits'
import { Card, Skeleton } from '@/design/Card'
import { Field } from '@/design/Field'
import { Sheet } from '@/design/Sheet'
import { useGame } from '@/game/store'
import { useQueryClient } from '@tanstack/react-query'
import { ChevronLeft, CircleCheck, Download, MailWarning, TriangleAlert } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import { toast } from 'sonner'

type Banner = { ok: boolean; text: string } | null

export function AccountPage() {
  const isGuest = useGame((s) => s.isGuest)
  const { data: me, isLoading } = useAccount(!isGuest)
  const qc = useQueryClient()
  const navigate = useNavigate()
  const [banner, setBanner] = useState<Banner>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [sheet, setSheet] = useState<'password' | 'email' | 'delete' | 'signoutAll' | null>(null)

  if (isGuest) return <Navigate to="/settings" replace />

  async function act(key: string, fn: () => Promise<Banner | void>) {
    setBusy(key)
    try {
      const result = await fn()
      if (result) setBanner(result)
    } catch (err) {
      setBanner({ ok: false, text: errorMessage(err) })
    } finally {
      setBusy(null)
    }
  }

  const resend = () =>
    act('resend', async () => {
      try {
        const res = await resendVerification()
        return res.emailSent === false
          ? { ok: false, text: "Email isn't set up on this server yet. Contact support." }
          : { ok: true, text: 'Confirmation email sent. Check your inbox.' }
      } catch {
        return { ok: false, text: 'Could not send it. Try again shortly.' }
      }
    })

  const download = () =>
    act('export', async () => {
      try {
        const data = await exportData()
        const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
        const a = document.createElement('a')
        a.href = url
        a.download = 'howology-data.json'
        a.click()
        setTimeout(() => URL.revokeObjectURL(url), 5000)
        return { ok: true, text: 'Your data was downloaded as howology-data.json.' }
      } catch {
        return { ok: false, text: 'Could not prepare your data. Try again.' }
      }
    })

  return (
    <div className="mx-auto flex max-w-[640px] flex-col gap-5 pt-2">
      <Link to="/settings" className="flex items-center gap-1 font-extrabold text-ink-2 hover:text-ink"><ChevronLeft className="size-5" strokeWidth={3} /> Settings</Link>
      <h1 className="text-h1">Account</h1>

      {banner && (
        <p role="status" className={`flex items-start gap-2.5 rounded-button p-3.5 font-bold ${banner.ok ? 'bg-primary-tint' : 'bg-yellow-tint'}`}>
          {banner.ok ? <CircleCheck className="mt-0.5 size-5 shrink-0 text-primary-text" /> : <TriangleAlert className="mt-0.5 size-5 shrink-0 text-yellow-deep" />}
          {banner.text}
        </p>
      )}

      <Card className="divide-y divide-stroke">
        {isLoading || !me ? (
          <div className="p-4"><Skeleton className="h-12" /></div>
        ) : (
          <>
            <div className="flex items-center justify-between gap-3 p-4">
              <div className="min-w-0">
                <p className="text-caption font-bold text-ink-2">Email</p>
                <p className="truncate font-extrabold">{me.email ?? 'None'}</p>
              </div>
              {me.hasPassword && <Button variant="soft" size="sm" onClick={() => setSheet('email')}>Change</Button>}
            </div>
            <div className="p-4">
              <p className="text-caption font-bold text-ink-2">Sign-in methods</p>
              <ul className="mt-1 flex flex-col gap-1.5">
                {(me.providers.length ? me.providers : ['email']).map((p) => (
                  <li key={p} className="flex items-center justify-between">
                    <span className="font-extrabold capitalize">{p === 'password' ? 'Email and password' : p}</span>
                    {p !== 'password' && p !== 'email' && (me.hasPassword || me.providers.length > 1) && (
                      <button
                        disabled={busy === p}
                        onClick={() => act(p, async () => { await unlinkProvider(p); await qc.invalidateQueries({ queryKey: ['account'] }); return { ok: true, text: `${p[0].toUpperCase()}${p.slice(1)} sign-in removed.` } })}
                        className="text-caption font-extrabold text-coral-deep dark:text-coral"
                      >
                        Remove
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
            {me.deletionScheduledAt && (
              <p className="p-4 font-bold text-coral-deep dark:text-coral">Deletion scheduled for {new Date(me.deletionScheduledAt).toLocaleDateString()}</p>
            )}
          </>
        )}
      </Card>

      {me && !me.emailVerified && me.email && (
        <Card className="flex flex-col gap-3 p-4">
          <p className="flex items-center gap-2 font-extrabold"><MailWarning className="size-5 text-yellow-deep dark:text-yellow" /> Your email isn't confirmed yet</p>
          <p className="text-caption text-ink-2">Confirming your address is what lets you reset your password if you forget it.</p>
          <Button variant="soft" loading={busy === 'resend'} onClick={resend}>Send confirmation email again</Button>
        </Card>
      )}

      <section>
        <h2 className="mb-2 px-1 text-caption font-extrabold text-ink-2">Security</h2>
        <Card className="divide-y divide-stroke overflow-hidden">
          {me?.hasPassword && <button onClick={() => setSheet('password')} className="flex min-h-14 w-full items-center px-4 text-left font-bold hover:bg-surface-alt">Change password</button>}
          <button onClick={() => setSheet('signoutAll')} className="flex min-h-14 w-full items-center px-4 text-left font-bold hover:bg-surface-alt">Sign out on all devices</button>
        </Card>
      </section>

      <section>
        <h2 className="mb-2 px-1 text-caption font-extrabold text-ink-2">Your data</h2>
        <Card className="overflow-hidden">
          <button onClick={download} disabled={busy === 'export'} className="flex min-h-14 w-full items-center gap-3 px-4 text-left font-bold hover:bg-surface-alt disabled:opacity-60">
            <Download className="size-5 text-ink-2" /> {busy === 'export' ? 'Preparing…' : 'Download my data'}
          </button>
        </Card>
        <p className="mt-1.5 px-1 text-[0.75rem] text-ink-3">A JSON file with everything we store about you.</p>
      </section>

      <section>
        <Card className="overflow-hidden">
          <button onClick={() => setSheet('delete')} className="flex min-h-14 w-full items-center px-4 text-left font-bold text-coral-deep hover:bg-coral-tint dark:text-coral">Delete account</button>
        </Card>
        <p className="mt-1.5 px-1 text-[0.75rem] text-ink-3">Your account and all its data are permanently erased after 7 days.</p>
      </section>

      <ChangePasswordSheet open={sheet === 'password'} onClose={() => setSheet(null)} onDone={(text) => setBanner({ ok: true, text })} />
      <ChangeEmailSheet open={sheet === 'email'} onClose={() => setSheet(null)} onDone={(text) => { setBanner({ ok: true, text }); void qc.invalidateQueries({ queryKey: ['account'] }) }} />
      <DeleteSheet open={sheet === 'delete'} hasPassword={!!me?.hasPassword} onClose={() => setSheet(null)} onDeleted={(message) => { toast.success(message); navigate('/') }} />
      <Sheet open={sheet === 'signoutAll'} onOpenChange={(o) => !o && setSheet(null)} title="Sign out on all devices?" description="Every phone, tablet and browser signed in to this account will need to sign in again, including this one." size="sm">
        <div className="mt-5 flex flex-col gap-2.5">
          <Button size="lg" full variant="coral" loading={busy === 'all'} onClick={() => act('all', async () => { await signOut(true); toast.success('Signed out everywhere'); navigate('/') })}>Sign out everywhere</Button>
          <Button size="lg" full variant="soft" onClick={() => setSheet(null)}>Cancel</Button>
        </div>
      </Sheet>
    </div>
  )
}

function ChangePasswordSheet({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: (text: string) => void }) {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [again, setAgain] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const valid = current.length > 0 && next.length >= 8 && next === again

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!valid) return
    setBusy(true)
    setError('')
    try {
      await changePassword(current, next)
      onDone('Password updated. Other devices were signed out.')
      setCurrent(''); setNext(''); setAgain('')
      onClose()
    } catch (err) {
      setError(err instanceof ApiError && err.status === 401 ? 'The current password is not right.' : errorMessage(err) || 'Could not update your password.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()} title="Change password" size="sm">
      <form onSubmit={submit} className="mt-4 flex flex-col gap-3">
        <Field label="Current password" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} required />
        <Field label="New password" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} hint="At least 8 characters." minLength={8} required />
        <Field label="Confirm new password" type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} required />
        {again && next !== again && <ErrorNote>The two new passwords don't match.</ErrorNote>}
        <ErrorNote>{error}</ErrorNote>
        <Button type="submit" size="lg" full disabled={!valid} loading={busy}>Update password</Button>
      </form>
    </Sheet>
  )
}

function ChangeEmailSheet({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: (text: string) => void }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const valid = /\S+@\S+\.\S+/.test(email) && password.length > 0

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!valid) return
    setBusy(true)
    setError('')
    try {
      const res = await changeEmail(email, password)
      onDone(res.message ?? 'Email updated. Check your inbox to confirm the new address.')
      setEmail(''); setPassword('')
      onClose()
    } catch (err) {
      setError(err instanceof ApiError && err.status === 409 ? 'Another account already uses that email.' : errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()} title="Change email" size="sm">
      <form onSubmit={submit} className="mt-4 flex flex-col gap-3">
        <Field label="New email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <Field label="Your password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} hint="To confirm it's you." required />
        <ErrorNote>{error}</ErrorNote>
        <Button type="submit" size="lg" full disabled={!valid} loading={busy}>Update email</Button>
      </form>
    </Sheet>
  )
}

function DeleteSheet({ open, hasPassword, onClose, onDeleted }: { open: boolean; hasPassword: boolean; onClose: () => void; onDeleted: (message: string) => void }) {
  const [step, setStep] = useState<1 | 2>(1)
  const [value, setValue] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const valid = hasPassword ? value.length > 0 : value === 'DELETE'

  function close() {
    setStep(1); setValue(''); setError('')
    onClose()
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!valid) return
    setBusy(true)
    setError('')
    try {
      const res = await deleteAccount(hasPassword ? { password: value } : { confirm: 'DELETE' })
      close()
      onDeleted(res?.message ?? 'Your account is scheduled for deletion. Sign in within 7 days to keep it.')
    } catch (err) {
      setError(err instanceof ApiError && err.status === 401 ? 'That password is not right.' : errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet
      open={open}
      onOpenChange={(o) => !o && close()}
      title={step === 1 ? 'Delete your account?' : 'Confirm deletion'}
      description={step === 1 ? 'This removes your XP, streak, progress, gems and purchases. You have 7 days to change your mind by signing in again, then it is permanent.' : undefined}
      size="sm"
    >
      {step === 1 ? (
        <div className="mt-5 flex flex-col gap-2.5">
          <Button size="lg" full variant="coral" onClick={() => setStep(2)}>Continue</Button>
          <Button size="lg" full variant="soft" onClick={close}>Cancel</Button>
        </div>
      ) : (
        <form onSubmit={submit} className="mt-4 flex flex-col gap-3">
          {hasPassword ? (
            <Field label="Your password" type="password" autoComplete="current-password" value={value} onChange={(e) => setValue(e.target.value)} hint="Enter your password to confirm." required />
          ) : (
            <Field label="Type DELETE" value={value} onChange={(e) => setValue(e.target.value)} hint="Type DELETE to confirm." autoCapitalize="characters" required />
          )}
          <ErrorNote>{error}</ErrorNote>
          <Button type="submit" size="lg" full variant="coral" disabled={!valid} loading={busy}>Delete account</Button>
          <Button size="lg" full variant="soft" onClick={close}>Cancel</Button>
        </form>
      )}
    </Sheet>
  )
}
