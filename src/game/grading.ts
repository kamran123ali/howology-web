// Answer checking for every question type, ported from the iOS
// Features/Quiz/QuestionView.swift `grade()` and AnswerSummary.swift.

import type { MatchPair, Question } from '@/api/types'

export type Response =
  | { type: 'choice'; index: number | null }
  | { type: 'bool'; value: boolean | null }
  | { type: 'order'; sequence: string[] }
  | { type: 'match'; assign: Record<string, string> }
  | { type: 'fill'; slots: string[] }
  | { type: 'equation'; text: string }
  | { type: 'sim' }

const FILL_DISTRACTORS = ['energy', 'atom', 'matter', 'force', 'cell', 'light', 'heat', 'mass']

export function isPairArray(v: unknown): v is MatchPair[] {
  return Array.isArray(v) && v.length > 0 && typeof v[0] === 'object' && v[0] !== null && 'left' in (v[0] as object)
}

function stringArray(v: unknown): string[] | null {
  return Array.isArray(v) && v.every((x) => typeof x === 'string') ? (v as string[]) : null
}

export function matchPairs(q: Question): MatchPair[] {
  if (q.pairs?.length) return q.pairs
  return isPairArray(q.answer) ? q.answer : []
}

/** Right-hand choices for match/label: the options plus every pair's right side. */
export function matchRights(q: Question): string[] {
  const set = new Set<string>([...(q.options ?? []), ...matchPairs(q).map((p) => p.right)])
  return [...set]
}

export function orderAnswer(q: Question): string[] {
  return stringArray(q.answer) ?? []
}

/** Items to arrange. Never handed over already in the right order. */
export function orderBank(q: Question, shuffle: <T>(a: T[]) => T[] = shuffled): string[] {
  const answer = orderAnswer(q)
  const union = [...new Set([...(q.options ?? []), ...answer])]
  let bank = union.length > answer.length ? union : [...answer]
  if (bank.length === answer.length && answer.length > 1) {
    let tries = 0
    do {
      bank = shuffle(bank)
      tries++
    } while (bank.every((x, i) => x === answer[i]) && tries < 20)
  }
  return bank
}

export function fillAnswers(q: Question): string[] {
  const fromAnswer = stringArray(q.answer)
  if (fromAnswer) return fromAnswer
  if (q.blanks?.length) return q.blanks
  // iOS only accepts a list here; a lone word is treated as a one-blank answer
  // so those questions can be answered correctly at all.
  if (typeof q.answer === 'string' && q.answer.trim()) return [q.answer]
  return []
}

/** A blank is any run of three or more underscores, however long the author made it. */
export const BLANK = /_{3,}/

export function fillSlotCount(q: Question): number {
  const gaps = q.prompt.split(BLANK).length - 1
  return Math.max(gaps, 0) || fillAnswers(q).length
}

export function fillBank(q: Question, shuffle: <T>(a: T[]) => T[] = shuffled): string[] {
  const answers = fillAnswers(q)
  const lower = new Set(answers.map((a) => a.toLowerCase()))
  const extra = FILL_DISTRACTORS.filter((d) => !lower.has(d)).slice(0, Math.max(1, 4 - answers.length))
  return shuffle([...answers, ...(q.options ?? []).filter((o) => !lower.has(o.toLowerCase())), ...extra].filter(uniqueCI()))
}

function uniqueCI() {
  const seen = new Set<string>()
  return (s: string) => {
    const k = s.toLowerCase()
    if (seen.has(k)) return false
    seen.add(k)
    return true
  }
}

export function normalizeEquation(s: string): string {
  return s.toLowerCase().replace(/\s+/g, '').replace(/²/g, '^2')
}

export function shuffled<T>(input: T[]): T[] {
  const a = [...input]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** A question the learner cannot possibly answer is offered as "Skip question". */
export function isAnswerable(q: Question): boolean {
  switch (q.type) {
    case 'mcq':
    case 'image':
      return (q.options?.length ?? 0) >= 2
    case 'order':
      return orderAnswer(q).length >= 2
    case 'match':
    case 'label':
      return matchPairs(q).length > 0 && matchRights(q).length > 0
    case 'fill':
      return fillSlotCount(q) > 0 && fillAnswers(q).length > 0
    default:
      return true
  }
}

export function emptyResponse(q: Question): Response {
  switch (q.type) {
    case 'mcq':
    case 'image':
      return { type: 'choice', index: null }
    case 'trueFalse':
      return { type: 'bool', value: null }
    case 'order':
      return { type: 'order', sequence: [] }
    case 'match':
    case 'label':
      return { type: 'match', assign: {} }
    case 'fill':
      return { type: 'fill', slots: Array.from({ length: fillSlotCount(q) }, () => '') }
    case 'equation':
      return { type: 'equation', text: '' }
    default:
      return { type: 'sim' }
  }
}

export function canCheck(q: Question, r: Response): boolean {
  switch (r.type) {
    case 'choice':
      return r.index !== null
    case 'bool':
      return r.value !== null
    case 'order':
      return r.sequence.length >= orderAnswer(q).length
    case 'match':
      return matchPairs(q).every((p) => !!r.assign[p.left])
    case 'fill':
      return r.slots.length > 0 && r.slots.every((s) => s !== '')
    case 'equation':
      return r.text.trim() !== ''
    case 'sim':
      return true
  }
}

export function grade(q: Question, r: Response): boolean {
  switch (r.type) {
    case 'choice':
      return typeof q.answer === 'number' && r.index === q.answer
    case 'bool':
      if (typeof q.answer === 'boolean') return r.value === q.answer
      // Some generated true/false items store the option index instead.
      if (typeof q.answer === 'number') return r.value === (q.answer === 0)
      return false
    case 'order': {
      const answer = orderAnswer(q)
      return answer.length === r.sequence.length && answer.every((x, i) => x === r.sequence[i])
    }
    case 'match': {
      const pairs = matchPairs(q)
      return pairs.length > 0 && pairs.every((p) => r.assign[p.left] === p.right)
    }
    case 'fill': {
      const answers = fillAnswers(q).map((a) => a.toLowerCase())
      const given = r.slots.map((s) => s.toLowerCase().trim())
      return answers.length > 0 && answers.length === given.length && answers.every((a, i) => a === given[i])
    }
    case 'equation':
      return typeof q.answer === 'string' && normalizeEquation(r.text) === normalizeEquation(q.answer)
    case 'sim':
      return true
  }
}

/** What the learner picked, as text, for the attempt record (max 500 chars). */
export function chosenText(q: Question, r: Response): string {
  let out = ''
  switch (r.type) {
    case 'choice':
      out = r.index !== null ? (q.options?.[r.index] ?? '') : ''
      break
    case 'bool':
      out = r.value === null ? '' : r.value ? 'True' : 'False'
      break
    case 'order':
      out = r.sequence.join(' > ')
      break
    case 'match':
      out = matchPairs(q).map((p) => `${p.left} = ${r.assign[p.left] ?? '_'}`).join('; ')
      break
    case 'fill':
      out = r.slots.map((s) => s || '_').join(', ')
      break
    case 'equation':
      out = r.text
      break
    case 'sim':
      out = ''
  }
  return out.trim().slice(0, 500)
}

/** The right answer in words, for the feedback panel. */
export function correctAnswerText(q: Question): string {
  const a = q.answer
  switch (q.type) {
    case 'mcq':
    case 'image':
      return typeof a === 'number' ? (q.options?.[a] ?? '') : ''
    case 'trueFalse':
      return typeof a === 'boolean' ? (a ? 'True' : 'False') : typeof a === 'number' ? (a === 0 ? 'True' : 'False') : ''
    case 'order':
      return orderAnswer(q).join(' → ')
    case 'match':
    case 'label':
      return matchPairs(q).map((p) => `${p.left} = ${p.right}`).join('; ')
    case 'fill':
      return fillAnswers(q).join(', ')
    case 'equation':
      return typeof a === 'string' ? a : ''
    default:
      return ''
  }
}
