import type { Question } from '@/api/types'

/**
 * What the tutor is told about the question the learner is on. With `chosen`
 * (after a wrong answer) it also says what they picked and asks for help that
 * does not give the answer away: the server-side prompt forbids that too, but
 * the request itself should ask for the right thing.
 */
export function tutorContext(q: Question, chosen?: string): string {
  const lines = [`Question: ${q.prompt}`]
  if ((q.type === 'mcq' || q.type === 'image') && q.options?.length) {
    lines.push('Choices:')
    q.options.forEach((o, i) => lines.push(`  ${'ABCDEF'[i]}. ${o}`))
  }
  if (chosen) {
    lines.push(`I chose: ${chosen}`)
    lines.push('It was marked wrong. Help me see why, without telling me the answer.')
    // The attempt itself is only posted when the learner continues, so the
    // tutor is told the mix-up behind this answer here, from the course content.
    const label = chosenLabel(q, chosen)
    if (label) lines.push(`Course note: this choice is tagged with the mix-up "${label}".`)
  }
  return lines.join('\n')
}

/** The misconception label the course attached to the option the learner picked, if any. */
export function chosenLabel(q: Question, chosen: string): string | null {
  const labels = q.misconceptions
  if (!labels?.length) return null
  const options = q.type === 'trueFalse' ? ['True', 'False'] : (q.options ?? [])
  const i = options.findIndex((o) => o.trim().toLowerCase() === chosen.trim().toLowerCase())
  const label = i >= 0 ? labels[i] : null
  return typeof label === 'string' && label.trim() ? label.trim() : null
}

/**
 * Runs `then` once `pending` has settled, success or failure. The quiz uses it
 * to flush the answer outbox before the tutor opens, so the server-side learner
 * profile already holds the mistake the learner is asking about. A failed
 * flush only leaves the profile one answer behind; it never blocks the tutor.
 */
export async function afterSync(pending: Promise<unknown>, then: () => void): Promise<void> {
  try {
    await pending
  } catch {
    // Retried by the outbox later.
  }
  then()
}
