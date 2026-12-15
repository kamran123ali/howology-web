// Short synthesised cues, off unless the learner turns sound on in Settings.

import { useGame } from '@/game/store'

let ctx: AudioContext | null = null

function tone(freq: number, start: number, duration: number, gain = 0.08) {
  if (!ctx) return
  const osc = ctx.createOscillator()
  const g = ctx.createGain()
  osc.type = 'sine'
  osc.frequency.value = freq
  g.gain.setValueAtTime(0, ctx.currentTime + start)
  g.gain.linearRampToValueAtTime(gain, ctx.currentTime + start + 0.015)
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + duration)
  osc.connect(g).connect(ctx.destination)
  osc.start(ctx.currentTime + start)
  osc.stop(ctx.currentTime + start + duration + 0.02)
}

export function playCue(cue: 'correct' | 'wrong' | 'complete' | 'tap') {
  if (!useGame.getState().soundEnabled) return
  try {
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume()
    if (cue === 'correct') { tone(660, 0, 0.12); tone(880, 0.09, 0.18) }
    else if (cue === 'wrong') { tone(220, 0, 0.2, 0.06) }
    else if (cue === 'complete') { tone(523, 0, 0.12); tone(659, 0.1, 0.12); tone(784, 0.2, 0.25) }
    else tone(520, 0, 0.05, 0.04)
  } catch {
    // Audio is a nicety; never let it break a quiz.
  }
}
