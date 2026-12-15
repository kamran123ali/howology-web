// Test-mode subscription. The web has no payment provider yet, so "subscribing"
// calls the backend's mock endpoints, which grant a real entitlement row
// (provider "web") without charging anything.

import { api } from '@/api/client'
import type { Entitlement } from '@/api/types'
import { useGame } from '@/game/store'
import { hydrate } from '@/game/sync'

export const PLANS = [
  { id: 'howology_yearly', name: 'Yearly', price: '$39.99', period: '/year', note: 'About $3.33 a month', best: true },
  { id: 'howology_monthly', name: 'Monthly', price: '$6.99', period: '/month', note: 'Cancel any time', best: false },
] as const

export type PlanId = (typeof PLANS)[number]['id']

function adopt(ent: Entitlement) {
  const wasPremium = useGame.getState().isPremium
  useGame.setState({ entitlement: ent, isPremium: ent.isPremium })
  if (wasPremium && !ent.isPremium) useGame.getState().refillEnergy()
  void hydrate().catch(() => null)
}

export async function subscribeTest(productId: PlanId): Promise<Entitlement> {
  const ent = await api.post<Entitlement>('billing/verify-web', { productId })
  adopt(ent)
  return ent
}

export async function cancelTest(): Promise<Entitlement> {
  const ent = await api.post<Entitlement>('billing/cancel-web')
  adopt(ent)
  return ent
}
