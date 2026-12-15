import type { Question } from '@/api/types'
import { ENERGY_REGEN_MS, MAX_ENERGY } from './constants'
import * as E from './energy'
import { canCheck, emptyResponse, grade, normalizeEquation } from './grading'
import { mergePlans, type PathNode } from './path'
import { comboMultiplier, nextLevel, pickFromPool } from './quizSession'

const T0 = 1_700_000_000_000
const q = (over: Partial<Question>): Question => ({ id: 'q', type: 'mcq', prompt: 'p', answer: 0, ...over })

describe('energy', () => {
  it('gives one unit per 20 minutes and keeps the remainder', () => {
    const s = { energy: 10, lastEnergyTick: T0, unlimitedEnergyUntil: null }
    const r = E.regenerate(s, false, T0 + ENERGY_REGEN_MS * 2 + 60_000)
    expect(r.energy).toBe(12)
    expect(r.lastEnergyTick).toBe(T0 + ENERGY_REGEN_MS * 2)
  })

  it('caps at 30 and restarts the clock when full', () => {
    const s = { energy: 29, lastEnergyTick: T0, unlimitedEnergyUntil: null }
    const now = T0 + ENERGY_REGEN_MS * 5
    expect(E.regenerate(s, false, now)).toEqual({ energy: MAX_ENERGY, lastEnergyTick: now, unlimitedEnergyUntil: null })
  })

  it('starts the regeneration clock on the first spend from full', () => {
    const s = { energy: 30, lastEnergyTick: T0 - 999_999, unlimitedEnergyUntil: null }
    const r = E.spend(s, false, T0)
    expect(r.state).toMatchObject({ energy: 29, lastEnergyTick: T0 })
    expect(r.hasEnergy).toBe(true)
  })

  it('reports no energy left after the last unit', () => {
    const r = E.spend({ energy: 1, lastEnergyTick: T0, unlimitedEnergyUntil: null }, false, T0)
    expect(r.state.energy).toBe(0)
    expect(r.hasEnergy).toBe(false)
  })

  it('never charges Plus members or an active boost', () => {
    const s = { energy: 4, lastEnergyTick: T0, unlimitedEnergyUntil: null }
    expect(E.spend(s, true, T0).spent).toBe(false)
    expect(E.spend({ ...s, unlimitedEnergyUntil: T0 + 1000 }, false, T0).spent).toBe(false)
  })

  it('stacks boosts but caps the window at three hours', () => {
    let s = { energy: 4, lastEnergyTick: T0, unlimitedEnergyUntil: null as number | null }
    s = E.grantUnlimited(s, T0, 60)
    expect(s.unlimitedEnergyUntil).toBe(T0 + 60 * 60_000)
    s = E.grantUnlimited(s, T0, 60)
    s = E.grantUnlimited(s, T0, 60)
    s = E.grantUnlimited(s, T0, 60)
    expect(s.unlimitedEnergyUntil).toBe(T0 + 180 * 60_000)
  })

  it('counts down to the next unit and to full', () => {
    const s = { energy: 28, lastEnergyTick: T0, unlimitedEnergyUntil: null }
    expect(E.secondsToNext(s, false, T0 + 5 * 60_000)).toBe(15 * 60)
    expect(E.secondsToFull(s, false, T0 + 5 * 60_000)).toBe(15 * 60 + 20 * 60)
    expect(E.secondsToNext({ ...s, energy: 30 }, false, T0)).toBeNull()
  })

  it('formats countdowns like the app', () => {
    expect(E.formatCountdown(75)).toBe('1:15')
    expect(E.formatCountdown(3900)).toBe('1h 05m')
  })
})

describe('grading', () => {
  it('checks multiple choice by index', () => {
    const question = q({ options: ['a', 'b'], answer: 1 })
    expect(grade(question, { type: 'choice', index: 1 })).toBe(true)
    expect(grade(question, { type: 'choice', index: 0 })).toBe(false)
    expect(canCheck(question, emptyResponse(question))).toBe(false)
  })

  it('checks true/false against a boolean', () => {
    const question = q({ type: 'trueFalse', answer: true })
    expect(grade(question, { type: 'bool', value: true })).toBe(true)
    expect(grade(question, { type: 'bool', value: false })).toBe(false)
  })

  it('needs the exact order', () => {
    const question = q({ type: 'order', answer: ['a', 'b', 'c'] })
    expect(grade(question, { type: 'order', sequence: ['a', 'b', 'c'] })).toBe(true)
    expect(grade(question, { type: 'order', sequence: ['a', 'c', 'b'] })).toBe(false)
  })

  it('needs every pair matched', () => {
    const pairs = [{ left: 'H', right: 'Hydrogen' }, { left: 'O', right: 'Oxygen' }]
    const question = q({ type: 'match', pairs, answer: pairs })
    expect(grade(question, { type: 'match', assign: { H: 'Hydrogen', O: 'Oxygen' } })).toBe(true)
    expect(grade(question, { type: 'match', assign: { H: 'Oxygen', O: 'Hydrogen' } })).toBe(false)
  })

  it('ignores case and stray spaces in fill-in answers', () => {
    const question = q({ type: 'fill', prompt: 'A ___ is the unit of ___.', answer: ['Cell', 'life'] })
    expect(grade(question, { type: 'fill', slots: [' cell', 'LIFE '] })).toBe(true)
    expect(grade(question, { type: 'fill', slots: ['life', 'cell'] })).toBe(false)
  })

  it('normalises equations', () => {
    expect(normalizeEquation('E = m c²')).toBe('e=mc^2')
    const question = q({ type: 'equation', answer: 'E=mc^2' })
    expect(grade(question, { type: 'equation', text: 'e = mc²' })).toBe(true)
  })
})

describe('quiz rules', () => {
  it('scales XP with the combo', () => {
    expect(comboMultiplier(1)).toBe(1)
    expect(comboMultiplier(3)).toBe(1.5)
    expect(Math.floor(10 * 2 * comboMultiplier(3))).toBe(30)
  })

  it('steps difficulty up on a hint-free hot streak and down under 50%', () => {
    expect(nextLevel(2, 1, 0)).toBe(3)
    expect(nextLevel(2, 1, 1)).toBe(2)
    expect(nextLevel(2, 0.34, 0)).toBe(1)
    expect(nextLevel(4, 1, 0)).toBe(4)
    expect(nextLevel(1, 0, 0)).toBe(1)
  })

  it('picks the question nearest the target difficulty', () => {
    const pool = [q({ id: 'a', difficulty: 4 }), q({ id: 'b', difficulty: 2 }), q({ id: 'c', difficulty: 1 })]
    const r = pickFromPool(pool, 1)
    expect(r.picked?.id).toBe('c')
    expect(r.rest.map((x) => x.id)).toEqual(['a', 'b'])
    expect(pickFromPool([q({ id: 'a', difficulty: 4 })], 1).outOfWindow).toBe(true)
  })
})

describe('path merge', () => {
  const node = (over: Partial<PathNode>): PathNode => ({
    id: 'n', kind: 'course', state: 'ready', title: 't', domain: 'Physics', level: 1, source: 'server', ...over,
  })

  it('keeps finished and asked local nodes the server no longer lists', () => {
    const existing = [node({ id: 'done', courseId: 'c1' }), node({ id: 'asked', source: 'asked' }), node({ id: 'stale' })]
    const server = [node({ id: 'new' })]
    const merged = mergePlans(existing, server, (n) => n.id === 'done', () => false)
    expect(merged.map((n) => n.id)).toEqual(['done', 'new', 'asked'])
  })

  it('keeps a skipped node skipped when the server adds its course', () => {
    const existing = [node({ id: 'a', kind: 'planned', state: 'skipped', courseId: null })]
    const merged = mergePlans(existing, [node({ id: 'a', courseId: 'c9' })], () => false, () => false)
    expect(merged[0]).toMatchObject({ state: 'skipped', courseId: 'c9' })
  })
})

describe('fill-in blanks', () => {
  it('treats a long underscore run as one blank', async () => {
    const { fillSlotCount } = await import('./grading')
    expect(fillSlotCount(q({ type: 'fill', prompt: 'The number of ______ in its nucleus.', answer: ['protons'] }))).toBe(1)
    expect(fillSlotCount(q({ type: 'fill', prompt: 'A ___ and a ___.', answer: ['a', 'b'] }))).toBe(2)
  })
})

describe('path order and status', () => {
  const node = (over: Partial<PathNode>): PathNode => ({
    id: 'n', kind: 'course', state: 'ready', title: 't', domain: 'Physics', level: 1, source: 'server', ...over,
  })

  it('keeps a topic the learner asked for after the plan until they start it', () => {
    const existing = [node({ id: 'done' }), node({ id: 'asked', source: 'asked' })]
    const merged = mergePlans(existing, [node({ id: 's1' }), node({ id: 's2' })], (n) => n.id === 'done', () => false)
    expect(merged.map((n) => n.id)).toEqual(['done', 's1', 's2', 'asked'])
  })

  it('has one "up next" node; asked topics stay open, the rest wait', async () => {
    const { nodeStatuses } = await import('./path')
    const nodes = [node({ id: 'a' }), node({ id: 'b' }), node({ id: 'c' }), node({ id: 'd', source: 'asked' })]
    expect(nodeStatuses(nodes, (n) => n.id === 'a')).toEqual(['done', 'current', 'locked', 'current'])
    expect(nodeStatuses(nodes, () => false)).toEqual(['current', 'locked', 'locked', 'current'])
  })
})
