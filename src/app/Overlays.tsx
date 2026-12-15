import { AIDisclosureSheet } from '@/features/ask/AIDisclosure'
import { TutorPanel } from '@/features/ask/TutorPanel'
import { AuthSheet, LoginNudgeSheet, SessionExpiredDialog } from '@/features/auth/AuthSheets'
import { EnergySheets } from '@/features/gamification/EnergySheets'
import { StreakSheet } from '@/features/gamification/StreakSheet'
import { InterestEditorSheet } from '@/features/settings/InterestEditor'
import { PaywallSheet } from '@/features/shop/Paywall'
import { onUnlock } from '@/game/sync'
import { useGame } from '@/game/store'
import { useEffect } from 'react'
import { toast } from 'sonner'
import { CommandPalette } from './CommandPalette'

/** Every sheet that can open from anywhere, mounted once. */
export function Overlays() {
  useEffect(
    () =>
      onUnlock(({ achievements }) => {
        const catalog = useGame.getState().achievementCatalog
        for (const id of achievements) {
          const a = catalog.find((x) => x.id === id)
          toast.success(`Achievement unlocked: ${a?.title ?? id}`, { description: a?.detail })
        }
      }),
    [],
  )
  return (
    <>
      <CommandPalette />
      <StreakSheet />
      <EnergySheets />
      <InterestEditorSheet />
      <TutorPanel />
      <AIDisclosureSheet />
      <PaywallSheet />
      <LoginNudgeSheet />
      <AuthSheet />
      <SessionExpiredDialog />
    </>
  )
}
