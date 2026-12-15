import confetti from 'canvas-confetti'

const COLORS = ['#00C7A7', '#6B5CFF', '#FF6B4A', '#FFC93C', '#4DB6FF']

export function celebrate(intensity: 'small' | 'big' = 'small') {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const base = { colors: COLORS, disableForReducedMotion: true, zIndex: 100 }
  if (intensity === 'small') {
    void confetti({ ...base, particleCount: 60, spread: 70, origin: { y: 0.7 }, scalar: 0.9 })
    return
  }
  void confetti({ ...base, particleCount: 90, spread: 80, origin: { x: 0.2, y: 0.75 }, angle: 60 })
  void confetti({ ...base, particleCount: 90, spread: 80, origin: { x: 0.8, y: 0.75 }, angle: 120 })
}
