// The AI notice a learner must accept before first using Ask or the tutor.
// Text follows the iOS Features/Ask/AIDisclosureSheet.swift.

import { useBoot } from '@/app/boot'
import { useUI } from '@/app/ui'
import { Button } from '@/design/Button'
import { Sheet } from '@/design/Sheet'
import { useGame } from '@/game/store'
import { recordConsent } from '@/game/sync'
import { Building2, Cpu, Hand, Sparkles, TriangleAlert, type LucideIcon } from 'lucide-react'

const ROWS: { icon: LucideIcon; title: string; body: string }[] = [
  { icon: Cpu, title: 'Answers are generative AI', body: 'Not a person. Answers are written by a computer program as you ask.' },
  { icon: Building2, title: 'Powered by OpenAI', body: "What you type is sent to OpenAI to write the answer. Don't share your full name, address, school, or phone number." },
  { icon: TriangleAlert, title: 'It can be wrong', body: 'The answers sometimes get facts wrong. Check anything important with a teacher, a grown-up, or a book.' },
  { icon: Sparkles, title: 'The tutor remembers your mix-ups', body: 'Wrong quiz answers are kept as short notes (never your name) so the tutor can help with the exact idea you mixed up. You can see and remove them in your profile.' },
  { icon: Hand, title: "You're in control", body: 'Every other part of Howology (courses, quizzes, streaks) works without AI.' },
]

export function AIDisclosureBody() {
  return (
    <>
      <ul className="flex flex-col gap-4">
        {ROWS.map((r) => (
          <li key={r.title} className="flex gap-3">
            <r.icon className="mt-0.5 size-5 shrink-0 text-secondary" strokeWidth={2.4} />
            <div>
              <p className="font-extrabold">{r.title}</p>
              <p className="text-caption text-ink-2">{r.body}</p>
            </div>
          </li>
        ))}
      </ul>
      <p className="text-caption text-ink-3">
        Lessons marked “Made with AI” were written by a computer program. “Reviewed” means a person checked them.
      </p>
    </>
  )
}

/** Runs `action` at once if the notice was already accepted, else shows it first. */
export function withAiConsent(action: () => void) {
  if (useGame.getState().aiConsentVersion) action()
  else useUI.getState().set({ aiDisclosure: { onAccept: action } })
}

export function AIDisclosureSheet() {
  const pending = useUI((u) => u.aiDisclosure)
  const setUI = useUI((u) => u.set)
  const version = useBoot((s) => s.config?.legal.aiDisclosureVersion) ?? '1'

  function accept() {
    useGame.getState().acceptAiDisclosure(version)
    recordConsent('ai', version, true).catch(() => {})
    const next = pending?.onAccept
    setUI({ aiDisclosure: null })
    next?.()
  }

  return (
    <Sheet open={!!pending} onOpenChange={(o) => !o && setUI({ aiDisclosure: null })} title="Before you start asking" hideTitle size="sm">
      <div className="flex flex-col gap-4 pt-1">
        <div className="flex flex-col items-center gap-2 text-center">
          <Sparkles className="size-10 text-primary-text" strokeWidth={2} />
          <h3 className="text-h2">Before you start asking</h3>
        </div>
        <AIDisclosureBody />
        <Button size="lg" full onClick={accept}>I understand, let's go</Button>
        <button onClick={() => setUI({ aiDisclosure: null })} className="self-center font-extrabold text-ink-2">Not now</button>
      </div>
    </Sheet>
  )
}
