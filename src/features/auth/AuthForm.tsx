// Sign in, create an account, or reset a password. Copy follows the iOS
// Features/Profile/AuthSheet.swift.

import { useBoot } from '@/app/boot'
import { ApiError, errorMessage } from '@/api/errors'
import type { SessionTokens } from '@/api/types'
import { forgotPassword, login, mergeIsMeaningful, register, socialSignIn } from '@/auth/service'
import { Button } from '@/design/Button'
import { ErrorNote } from '@/design/bits'
import { Field } from '@/design/Field'
import { Pip } from '@/design/Pip'
import { cn } from '@/lib/cn'
import { Lock, Mail, MailCheck, User } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { GoogleButton, googleConfigured } from './GoogleButton'

type Mode = 'signin' | 'signup' | 'forgot'

function friendly(err: unknown, mode: Mode): string {
  if (err instanceof ApiError) {
    if (err.network) return err.message
    if (err.status === 401 && mode === 'signin') return 'That email and password don\'t match. Check them and try again.'
    if (err.status === 409) return 'An account with that email already exists. Sign in instead.'
    if (err.status === 429) return 'Too many tries. Wait a few minutes, then try again.'
  }
  return errorMessage(err)
}

export function AuthForm({ initialMode = 'signup', onDone }: { initialMode?: 'signin' | 'signup'; onDone: () => void }) {
  const config = useBoot((s) => s.config)
  const [mode, setMode] = useState<Mode>(initialMode)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)

  const emailOk = /\S+@\S+\.\S+/.test(email)
  const valid = mode === 'forgot' ? emailOk : emailOk && (mode === 'signup' ? password.length >= 8 : password.length > 0)

  function finish(session: SessionTokens) {
    if (mergeIsMeaningful(session.merged)) {
      const m = session.merged!
      const parts = [m.lessons && `${m.lessons} lessons`, m.gemsAdded && `${m.gemsAdded} gems`, m.achievements && `${m.achievements} achievements`].filter(Boolean)
      toast.success('Progress added to your account', { description: parts.length ? `Brought over ${parts.join(', ')}.` : undefined })
    } else {
      toast.success(mode === 'signup' ? 'Account created. Your progress is backed up.' : 'Signed in. Welcome back!')
    }
    onDone()
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!valid || busy) return
    setBusy(true)
    setError('')
    try {
      if (mode === 'forgot') {
        await forgotPassword(email)
        setSent(true)
      } else if (mode === 'signup') {
        finish(await register(email, password, name))
      } else {
        finish(await login(email, password))
      }
    } catch (err) {
      setError(mode === 'forgot' ? 'Could not send the email right now. Try again shortly.' : friendly(err, mode))
    } finally {
      setBusy(false)
    }
  }

  async function google(idToken: string) {
    setBusy(true)
    setError('')
    try {
      finish(await socialSignIn('google', idToken))
    } catch (err) {
      setError(friendly(err, mode))
    } finally {
      setBusy(false)
    }
  }

  if (mode === 'forgot') {
    return (
      <div className="mt-4 flex flex-col gap-4">
        {sent ? (
          <div className="flex flex-col items-center gap-3 py-4 text-center">
            <MailCheck className="size-12 text-primary-text" strokeWidth={2} />
            <h3 className="text-h2">Check your inbox</h3>
            <p className="text-ink-2">
              If there's an account for {email}, we've sent a link to reset the password. It works once and expires in 30 minutes.
            </p>
            <Button variant="soft" onClick={() => { setMode('signin'); setSent(false) }}>Back to sign in</Button>
          </div>
        ) : (
          <form onSubmit={submit} className="flex flex-col gap-4">
            <Field label="Email" icon={Mail} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} hint="We'll send a link to choose a new password." required />
            <ErrorNote>{error}</ErrorNote>
            <Button type="submit" size="lg" full disabled={!valid} loading={busy}>{busy ? 'Sending…' : 'Send reset link'}</Button>
            <button type="button" onClick={() => setMode('signin')} className="font-extrabold text-ink-2">Back to sign in</button>
          </form>
        )}
      </div>
    )
  }

  return (
    <div className="mt-2 flex flex-col gap-4">
      <div className="flex flex-col items-center text-center">
        <Pip size={84} mood="wave" />
        <h3 className="mt-2 text-h2">Save your science journey</h3>
        <p className="text-ink-2">XP, streak and interests, on every device.</p>
      </div>

      <div role="tablist" aria-label="Sign in or create an account" className="grid grid-cols-2 rounded-button bg-surface-alt p-1">
        {(['signin', 'signup'] as const).map((m) => (
          <button
            key={m}
            role="tab"
            aria-selected={mode === m}
            onClick={() => { setMode(m); setError('') }}
            className={cn('h-10 rounded-[12px] font-extrabold transition-colors', mode === m ? 'bg-surface text-ink shadow-soft' : 'text-ink-2')}
          >
            {m === 'signin' ? 'Sign in' : 'Create account'}
          </button>
        ))}
      </div>

      <form onSubmit={submit} className="flex flex-col gap-3">
        {mode === 'signup' && (
          <Field label="Name (optional)" icon={User} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
        )}
        <Field label="Email" icon={Mail} type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <Field
          label="Password"
          icon={Lock}
          type="password"
          autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          hint={mode === 'signup' ? 'At least 8 characters.' : undefined}
          minLength={mode === 'signup' ? 8 : undefined}
          required
        />
        <ErrorNote>{error}</ErrorNote>
        <Button type="submit" size="lg" full disabled={!valid} loading={busy} className="mt-1">
          {busy ? 'One moment…' : mode === 'signin' ? 'Sign in' : 'Create account'}
        </Button>
      </form>

      {mode === 'signin' && config?.features.passwordReset && (
        <button onClick={() => { setMode('forgot'); setError('') }} className="self-center font-extrabold text-secondary">Forgot password?</button>
      )}

      {googleConfigured && config?.features.googleSignIn !== false && (
        <>
          <div className="flex items-center gap-3 text-caption font-bold text-ink-3">
            <span className="h-px flex-1 bg-stroke" /> or <span className="h-px flex-1 bg-stroke" />
          </div>
          <GoogleButton onToken={google} />
        </>
      )}

      <p className="text-center text-[0.75rem] text-ink-3">
        An account backs up your XP, streak and progress, and brings them to any device you sign in on.{' '}
        {config?.legal && (
          <>
            <a href={config.legal.termsUrl} target="_blank" rel="noreferrer noopener" className="font-bold underline">Terms</a>{' and '}
            <a href={config.legal.privacyUrl} target="_blank" rel="noreferrer noopener" className="font-bold underline">Privacy</a>.
          </>
        )}
      </p>
    </div>
  )
}
