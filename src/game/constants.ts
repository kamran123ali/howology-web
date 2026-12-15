// Game rules, transcribed from the iOS App/AppConfig.swift so the web app
// plays by the same numbers.

export const MAX_ENERGY = 30
export const ENERGY_REGEN_MINUTES = 20
export const ENERGY_REGEN_MS = ENERGY_REGEN_MINUTES * 60_000
export const ENERGY_PER_ATTEMPT = 1
export const ENERGY_LOW_WARN = 5
export const ENERGY_FIRST_WARN = 10
export const ENERGY_COMBO_RUN = 5
export const ENERGY_COMBO_REWARD = 2
export const ENERGY_PERFECT_REWARD = 5
export const ENERGY_REFILL_GEM_PRICE = 100
export const GEM_BOOST_MINUTES = 60
export const MAX_BOOST_WINDOW_MINUTES = 180

export const BASE_XP_PER_CORRECT = 10
export const PERFECT_BONUS_XP = 25
export const LESSON_READING_XP = 8
export const DAILY_CHALLENGE_XP = 20
export const XP_PER_LEVEL = 200
export const ACHIEVEMENT_GEM_REWARD = 20
export const STREAK_AUTO_REPAIRS_PER_MONTH = 3
export const FREE_TOPICS_PER_DAY = 5

export const LOGIN_NUDGE_MIN_XP = 30
export const LOGIN_NUDGE_EVERY_DAYS = 4
export const REHYDRATE_AFTER_MS = 15 * 60_000
export const MIN_READ_MS = 3_000
export const MAX_READ_MS = 7_200_000

export const LEVELS = [
  { level: 1, title: 'Explorer', subtitle: 'Beginner: plain language and lots of visuals' },
  { level: 2, title: 'Thinker', subtitle: 'Intermediate: standard depth' },
  { level: 3, title: 'Scientist', subtitle: 'Advanced: deeper concepts, fewer hints' },
  { level: 4, title: 'Mastermind', subtitle: 'Expert: rigorous, exam-grade' },
] as const

export const DAILY_GOALS = [
  { xp: 50, title: 'Casual' },
  { xp: 100, title: 'Regular' },
  { xp: 200, title: 'Serious' },
  { xp: 500, title: 'Insane' },
] as const

export const LEAGUE_TIERS = [
  { name: 'Bronze', color: '#CD7F32' },
  { name: 'Silver', color: '#B8C4D0' },
  { name: 'Gold', color: '#FFC93C' },
  { name: 'Sapphire', color: '#4DB6FF' },
  { name: 'Ruby', color: '#FF6B4A' },
  { name: 'Emerald', color: '#00C7A7' },
  { name: 'Diamond', color: '#6B5CFF' },
] as const

export const COSMETIC_GALAXY = 'cosmetic-galaxy'
export const COSMETIC_GOLD = 'cosmetic-gold'

export function levelTitle(level: number): string {
  return LEVELS[Math.min(4, Math.max(1, Math.round(level))) - 1].title
}

export function clampLevel(level: number): 1 | 2 | 3 | 4 {
  return Math.min(4, Math.max(1, Math.round(level || 1))) as 1 | 2 | 3 | 4
}

/** Local calendar day, `yyyy-mm-dd`. */
export function dayKey(d: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}
