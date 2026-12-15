// Where the session lives between visits. The web counterpart of the iOS
// Keychain entries (Services/KeychainStore.swift).

const KEYS = {
  device: 'howology.deviceId',
  access: 'howology.auth.access',
  refresh: 'howology.auth.refresh',
  guest: 'howology.auth.isGuest',
} as const

function read(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function write(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, value)
  } catch {
    // Private mode or blocked storage: the session simply lasts for this tab.
  }
}

let memoryDeviceId: string | null = null

/** Stable per-browser id. The server uses it to find the guest to upgrade on sign-in. */
export function deviceId(): string {
  const stored = read(KEYS.device) ?? memoryDeviceId
  if (stored && stored.length >= 8) return stored
  const fresh = crypto.randomUUID()
  memoryDeviceId = fresh
  write(KEYS.device, fresh)
  return fresh
}

export interface StoredTokens {
  accessToken: string
  refreshToken: string
  isGuest: boolean
}

let memoryTokens: StoredTokens | null = null

export function loadTokens(): StoredTokens | null {
  if (memoryTokens) return memoryTokens
  const accessToken = read(KEYS.access)
  const refreshToken = read(KEYS.refresh)
  if (!accessToken || !refreshToken) return null
  memoryTokens = { accessToken, refreshToken, isGuest: read(KEYS.guest) !== 'false' }
  return memoryTokens
}

export function saveTokens(tokens: StoredTokens) {
  memoryTokens = tokens
  write(KEYS.access, tokens.accessToken)
  write(KEYS.refresh, tokens.refreshToken)
  write(KEYS.guest, String(tokens.isGuest))
}

export function clearTokens() {
  memoryTokens = null
  write(KEYS.access, null)
  write(KEYS.refresh, null)
  write(KEYS.guest, null)
}
