import { api } from '@/api/client'
import { ApiError } from '@/api/errors'
import { Button } from '@/design/Button'
import { ErrorNote } from '@/design/bits'
import { Pip } from '@/design/Pip'
import { useGame } from '@/game/store'
import { hydrate, recordConsent } from '@/game/sync'
import { useState } from 'react'

export function canConsentToAnalytics(band: string): boolean {
  return band === '16to17' || band === 'adult'
}

export function AgeStep({ onDone }: { onDone: () => void }) {
  const [year, setYear] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const thisYear = new Date().getFullYear()

  async function submit() {
    if (!year) return
    setBusy(true)
    setError(false)
    try {
      const res = await api.put<{ ageBracket: string }>('me/age', { birthYear: Number(year) })
      useGame.getState().setAgeBracket(res.ageBracket)
      onDone()
    } catch (err) {
      if (err instanceof ApiError && err.code === 'age.locked') {
        // The age was already set on another device; take the server's answer.
        await hydrate().catch(() => null)
        onDone()
      } else setError(true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col items-center gap-5 text-center">
      <Pip size={104} />
      <div>
        <h1 className="text-h1">What year were you born?</h1>
        <p className="mt-1 text-ink-2">Just the year.</p>
      </div>
      <select
        value={year}
        onChange={(e) => setYear(e.target.value)}
        aria-label="Birth year"
        className="h-14 w-full max-w-[240px] rounded-button border-2 border-stroke bg-surface px-4 text-center text-[1.25rem] font-extrabold outline-none focus:border-secondary"
      >
        <option value="">Select</option>
        {Array.from({ length: 111 }, (_, i) => thisYear - i).map((y) => (
          <option key={y} value={y}>{y}</option>
        ))}
      </select>
      {error && <ErrorNote>We couldn't save that. Check your connection and try again.</ErrorNote>}
      <Button size="lg" full className="max-w-sm" disabled={!year} loading={busy} onClick={submit}>
        {busy ? 'One moment…' : 'Continue'}
      </Button>
      {error && (
        <button onClick={onDone} className="font-extrabold text-ink-2 underline underline-offset-2">Not now</button>
      )}
    </div>
  )
}

export function ConsentStep({ onDone }: { onDone: () => void }) {
  function answer(granted: boolean) {
    useGame.getState().setAnalyticsConsent(granted)
    recordConsent('analytics', '1', granted).catch(() => {})
    onDone()
  }
  return (
    <div className="flex flex-col items-center gap-5 text-center">
      <Pip size={104} mood="think" />
      <div>
        <h1 className="text-h1">Help improve Howology by sharing how you use the app</h1>
        <p className="mt-1 text-ink-2">You can change this any time in Settings.</p>
      </div>
      <div className="flex w-full max-w-sm flex-col gap-3">
        <Button size="lg" full onClick={() => answer(true)}>Allow</Button>
        <Button size="lg" full variant="soft" onClick={() => answer(false)}>No thanks</Button>
      </div>
    </div>
  )
}
