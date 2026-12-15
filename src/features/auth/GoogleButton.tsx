// "Continue with Google" through Google Identity Services. Rendered only when
// a web client id is configured; the id token goes to POST /v1/auth/social.

import { useEffect, useRef, useState } from 'react'

const CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim()
const SCRIPT = 'https://accounts.google.com/gsi/client'

interface GoogleId {
  initialize(opts: { client_id: string; callback: (res: { credential?: string }) => void; ux_mode?: string }): void
  renderButton(el: HTMLElement, opts: Record<string, unknown>): void
}

declare global {
  interface Window {
    google?: { accounts: { id: GoogleId } }
  }
}

let loading: Promise<void> | null = null
function loadScript(): Promise<void> {
  if (window.google?.accounts?.id) return Promise.resolve()
  loading ??= new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = SCRIPT
    s.async = true
    s.onload = () => resolve()
    s.onerror = () => {
      loading = null
      reject(new Error('Google sign-in failed to load'))
    }
    document.head.appendChild(s)
  })
  return loading
}

export const googleConfigured = !!CLIENT_ID

export function GoogleButton({ onToken }: { onToken: (idToken: string) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState(false)
  const callback = useRef(onToken)
  callback.current = onToken

  useEffect(() => {
    if (!CLIENT_ID) return
    let cancelled = false
    loadScript()
      .then(() => {
        if (cancelled || !ref.current || !window.google) return
        window.google.accounts.id.initialize({
          client_id: CLIENT_ID,
          callback: (res) => res.credential && callback.current(res.credential),
        })
        window.google.accounts.id.renderButton(ref.current, {
          type: 'standard', theme: 'outline', size: 'large', shape: 'pill', text: 'continue_with', width: 320,
        })
      })
      .catch(() => !cancelled && setFailed(true))
    return () => {
      cancelled = true
    }
  }, [])

  if (!CLIENT_ID) return null
  if (failed) return <p className="text-center text-caption text-ink-3">Google sign-in couldn't load. Use email instead.</p>
  return <div ref={ref} className="flex min-h-11 justify-center" />
}
