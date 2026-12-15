// The energy meter: 30 units, one per quiz attempt, one back every 20 minutes.
// Pure functions ported from iOS Persistence/AppStore.swift (regenerateEnergy,
// spendEnergy, awardEnergy, grantUnlimitedEnergy).

import { ENERGY_REGEN_MS, MAX_BOOST_WINDOW_MINUTES, MAX_ENERGY } from './constants'

export interface EnergyState {
  energy: number
  /** ms since epoch when the current regeneration period began. */
  lastEnergyTick: number
  /** ms since epoch until which energy is unlimited (a boost), or null. */
  unlimitedEnergyUntil: number | null
}

export function hasUnlimited(s: EnergyState, isPremium: boolean, now: number): boolean {
  return isPremium || (s.unlimitedEnergyUntil !== null && s.unlimitedEnergyUntil > now)
}

export function displayedEnergy(s: EnergyState, isPremium: boolean, now: number): number {
  return hasUnlimited(s, isPremium, now) ? MAX_ENERGY : s.energy
}

export function regenerate(s: EnergyState, isPremium: boolean, now: number): EnergyState {
  let until = s.unlimitedEnergyUntil
  if (until !== null && until <= now) until = null
  const unlimited = isPremium || until !== null
  if (unlimited || s.energy >= MAX_ENERGY) {
    return { energy: s.energy, lastEnergyTick: now, unlimitedEnergyUntil: until }
  }
  const elapsed = Math.max(0, now - s.lastEnergyTick)
  const gained = Math.floor(elapsed / ENERGY_REGEN_MS)
  if (gained === 0) return { ...s, unlimitedEnergyUntil: until }
  const energy = Math.min(MAX_ENERGY, s.energy + gained)
  return {
    energy,
    // Keep the partial period already waited unless the meter is now full.
    lastEnergyTick: energy >= MAX_ENERGY ? now : s.lastEnergyTick + gained * ENERGY_REGEN_MS,
    unlimitedEnergyUntil: until,
  }
}

/** Seconds until the next unit arrives; null when full or unlimited. */
export function secondsToNext(s: EnergyState, isPremium: boolean, now: number): number | null {
  if (hasUnlimited(s, isPremium, now) || s.energy >= MAX_ENERGY) return null
  const elapsed = Math.max(0, now - s.lastEnergyTick)
  return Math.ceil((ENERGY_REGEN_MS - (elapsed % ENERGY_REGEN_MS)) / 1000)
}

export function secondsToFull(s: EnergyState, isPremium: boolean, now: number): number | null {
  const next = secondsToNext(s, isPremium, now)
  if (next === null) return null
  const missing = MAX_ENERGY - s.energy
  return next + (missing - 1) * (ENERGY_REGEN_MS / 1000)
}

/** Returns the new state and whether any energy is left afterwards. */
export function spend(s: EnergyState, isPremium: boolean, now: number, amount = 1): { state: EnergyState; hasEnergy: boolean; spent: boolean } {
  if (hasUnlimited(s, isPremium, now)) return { state: s, hasEnergy: true, spent: false }
  const wasFull = s.energy >= MAX_ENERGY
  const energy = Math.max(0, s.energy - amount)
  return {
    state: { ...s, energy, lastEnergyTick: wasFull ? now : s.lastEnergyTick },
    hasEnergy: energy > 0,
    spent: true,
  }
}

export function award(s: EnergyState, isPremium: boolean, now: number, amount: number): EnergyState {
  if (hasUnlimited(s, isPremium, now)) return s
  const energy = Math.min(MAX_ENERGY, s.energy + amount)
  return { ...s, energy, lastEnergyTick: energy >= MAX_ENERGY ? now : s.lastEnergyTick }
}

export function grantUnlimited(s: EnergyState, now: number, minutes: number): EnergyState {
  const base = Math.max(now, s.unlimitedEnergyUntil ?? now)
  const until = Math.min(base + minutes * 60_000, now + MAX_BOOST_WINDOW_MINUTES * 60_000)
  return { ...s, unlimitedEnergyUntil: until, lastEnergyTick: now }
}

export function refill(s: EnergyState, now: number): EnergyState {
  return { ...s, energy: MAX_ENERGY, lastEnergyTick: now }
}

export function canAfford(s: EnergyState, isPremium: boolean, now: number, amount = 1): boolean {
  return hasUnlimited(s, isPremium, now) || s.energy >= amount
}

/** "1h 05m" at an hour or more, otherwise "m:ss". */
export function formatCountdown(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds))
  if (s >= 3600) {
    const h = Math.floor(s / 3600)
    const m = Math.floor((s % 3600) / 60)
    return `${h}h ${String(m).padStart(2, '0')}m`
  }
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export function refillHorizon(secondsUntilFull: number): string {
  const hours = secondsUntilFull / 3600
  if (hours > 5) return 'full by tomorrow morning'
  return `full in about ${Math.max(1, Math.round(hours))}h`
}
