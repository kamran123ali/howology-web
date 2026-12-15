import { activeLook, useGame } from '@/game/store'
import { useMediaQuery } from '@/lib/useMediaQuery'
import { useLayoutEffect } from 'react'

/** Applies the learner's theme and cosmetic to the document root. */
export function useApplyTheme() {
  const pref = useGame((s) => s.theme)
  const look = useGame(activeLook)
  const systemDark = useMediaQuery('(prefers-color-scheme: dark)')
  // The Galaxy cosmetic is always dark, like in the app.
  const dark = look === 'galaxy' || pref === 'dark' || (pref === 'system' && systemDark)

  useLayoutEffect(() => {
    const root = document.documentElement
    root.dataset.theme = dark ? 'dark' : 'light'
    if (look === 'galaxy') root.dataset.look = 'galaxy'
    else delete root.dataset.look
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0E1117' : '#F5F7FA')
  }, [dark, look])
}
