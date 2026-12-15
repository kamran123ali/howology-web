import { useUI } from '@/app/ui'
import { Button } from '@/design/Button'
import { Sheet } from '@/design/Sheet'
import { InterestPicker } from '@/features/onboarding/InterestPicker'
import { usePath } from '@/game/path'
import { useGame } from '@/game/store'
import { pushPreferencesNow } from '@/game/sync'
import { useEffect, useState } from 'react'

export function InterestEditorSheet() {
  const open = useUI((u) => u.interests)
  const setUI = useUI((u) => u.set)
  const [interests, setInterests] = useState<string[]>([])
  const [custom, setCustom] = useState<string[]>([])
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    const g = useGame.getState()
    setInterests(g.interests)
    setCustom(g.customInterests)
  }, [open])

  async function done() {
    setSaving(true)
    useGame.getState().setInterests(interests, custom)
    await pushPreferencesNow().catch(() => {})
    await usePath.getState().refresh().catch(() => {})
    setSaving(false)
    setUI({ interests: false })
  }

  return (
    <Sheet open={open} onOpenChange={(o) => setUI({ interests: o })} title="Your interests" description="Your path re-orders to match what you pick." size="lg">
      <div className="mt-4 flex flex-col gap-4">
        <InterestPicker interests={interests} custom={custom} onChange={(i, c) => { setInterests(i); setCustom(c) }} />
        <Button size="lg" full loading={saving} disabled={interests.length + custom.length === 0} onClick={done}>Done</Button>
      </div>
    </Sheet>
  )
}
