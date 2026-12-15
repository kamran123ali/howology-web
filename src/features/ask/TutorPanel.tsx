// Pip the tutor: a streaming chat that guides without giving answers away.
// A side panel on wide screens, a drawer on phones.

import { useUI, type TutorContext } from '@/app/ui'
import { ApiError } from '@/api/errors'
import { streamSse } from '@/api/sse'
import { Markdown } from '@/design/Markdown'
import { Pip } from '@/design/Pip'
import { useGame } from '@/game/store'
import { cn } from '@/lib/cn'
import { useIsPhone } from '@/lib/useMediaQuery'
import * as Dialog from '@radix-ui/react-dialog'
import { useQueryClient } from '@tanstack/react-query'
import { ArrowUp, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Drawer } from 'vaul'

interface Msg {
  role: 'user' | 'tutor'
  text: string
  /** What is actually sent to the tutor when it differs from what is shown. */
  payload?: string
}

function primeMessage(question: string): string {
  return `I need help with this question. Do NOT tell me the answer — ask me a question or give me one hint that gets me to the next step myself.\n\n${question}`
}

/** A refusal arrives inside the stream as one JSON event carrying a `code`. */
function refusal(data: string): ApiError | null {
  if (!data.startsWith('{')) return null
  try {
    const body = JSON.parse(data) as { code?: string; message?: string; resetsAt?: string }
    return body.code ? new ApiError({ status: 403, code: body.code, message: body.message, resetsAt: body.resetsAt }) : null
  } catch {
    return null
  }
}

export function TutorChat({ context, onClose }: { context: TutorContext; onClose: () => void }) {
  const level = useGame((s) => s.level)
  const isPremium = useGame((s) => s.isPremium)
  const openPaywall = useUI((u) => u.openPaywall)
  const qc = useQueryClient()
  const [messages, setMessages] = useState<Msg[]>([])
  const [draft, setDraft] = useState('')
  const [streaming, setStreaming] = useState(false)
  const scroller = useRef<HTMLDivElement>(null)
  const abort = useRef<AbortController | null>(null)
  const primed = useRef(false)

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight })
  }, [messages])
  useEffect(() => () => abort.current?.abort(), [])

  async function send(shown: string, payload?: string, primedQuestion = false) {
    if (streaming) return
    const history = messages
      .filter((m) => m.text)
      .map((m) => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.payload ?? m.text }))
    const asked: Msg = { role: 'user', text: shown, payload }
    let answer: Msg = { role: 'tutor', text: '' }
    setMessages((m) => [...m, asked, answer])
    setStreaming(true)
    const ctrl = new AbortController()
    abort.current = ctrl
    let reply = ''
    const setReply = (text: string) => {
      const next: Msg = { role: 'tutor', text }
      const prev = answer
      answer = next
      setMessages((m) => m.map((x) => (x === prev ? next : x)))
    }
    try {
      await streamSse(
        'ai/tutor',
        { message: payload ?? shown, level: context.level ?? level, topic: context.topic, history: history.length ? history : undefined },
        (data) => {
          const refused = refusal(data)
          if (refused) throw refused
          reply += data
          setReply(reply)
        },
        ctrl.signal,
      )
      if (!reply.trim()) {
        setReply(
          primedQuestion
            ? "I couldn't load a response, but you can still work through the question one clue at a time."
            : "I couldn't load a response. Try rephrasing your question or come back in a moment.",
        )
      }
    } catch (err) {
      if (ctrl.signal.aborted) {
        // Cancelled (panel closed, or the development-only remount): leave no half exchange behind.
        setMessages((m) => m.filter((x) => x !== asked && x !== answer))
        return
      }
      if (err instanceof ApiError && err.isLearnerLimit) {
        setReply(err.message || "That's all the tutoring for today.")
        if (!isPremium) openPaywall('aiTutor')
      } else if (!reply) {
        setReply("I'm having trouble connecting right now. Try again in a moment!")
      }
    } finally {
      // An aborted request must not switch off the spinner of the one that replaced it.
      if (abort.current === ctrl) setStreaming(false)
      void qc.invalidateQueries({ queryKey: ['ai-quota'] })
    }
  }

  // Opened from a quiz question: ask for a nudge straight away. The cleanup
  // aborts that request (see above) and re-arms the guard, so React's
  // development-only unmount/remount of a fresh component sends it again
  // instead of leaving the panel on "Pip is thinking" for ever.
  useEffect(() => {
    if (primed.current || !context.question) return
    primed.current = true
    void send('Help me with this question', primeMessage(context.question), true)
    return () => {
      primed.current = false
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  function submit(e: FormEvent) {
    e.preventDefault()
    const text = draft.trim()
    if (!text || streaming) return
    setDraft('')
    void send(text)
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-stroke px-4">
        <h2 className="text-h3">Ask Pip</h2>
        <button onClick={onClose} aria-label="Close the tutor" className="grid size-9 place-items-center rounded-full text-ink-2 hover:bg-surface-alt">
          <X className="size-5" />
        </button>
      </header>
      <div ref={scroller} className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4" aria-live="polite">
        <div className="flex gap-3 rounded-card bg-primary-tint p-4">
          <Pip size={52} className="shrink-0" />
          <div>
            <p className="font-extrabold">Hi! I'm your science tutor.</p>
            <p className="text-caption text-ink-2">
              {context.question
                ? "I see you're working on a question. I'll help you think it through, without giving the answer away!"
                : context.topic
                  ? `Ask me anything about ${context.topic}.`
                  : "Ask me anything in science. I'll guide you step by step."}
            </p>
          </div>
        </div>
        {messages.map((m, i) => (
          <div
            key={i}
            className={cn(
              'max-w-[86%] rounded-[18px] px-4 py-2.5 text-[0.9375rem] leading-relaxed',
              m.role === 'user' ? 'self-end bg-secondary text-white' : 'self-start bg-surface-alt',
            )}
          >
            {m.text ? <Markdown text={m.text} /> : <span className="inline-flex gap-1" aria-label="Pip is thinking">
              {[0, 1, 2].map((d) => <span key={d} className="size-1.5 animate-bounce rounded-full bg-ink-3" style={{ animationDelay: `${d * 120}ms` }} />)}
            </span>}
          </div>
        ))}
      </div>
      <form onSubmit={submit} className="flex shrink-0 items-end gap-2 border-t border-stroke p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) submit(e)
          }}
          rows={1}
          maxLength={1000}
          placeholder="Ask a question…"
          aria-label="Your question for Pip"
          className="max-h-28 min-h-11 flex-1 resize-none rounded-[22px] bg-surface-alt px-4 py-2.5 font-semibold outline-none placeholder:text-ink-3 focus:ring-2 focus:ring-secondary"
        />
        <button
          type="submit"
          disabled={!draft.trim() || streaming}
          aria-label="Send"
          className="grid size-11 shrink-0 place-items-center rounded-full bg-primary text-on-primary transition-opacity disabled:bg-stroke disabled:text-ink-3"
        >
          <ArrowUp className="size-5" strokeWidth={3} />
        </button>
      </form>
    </div>
  )
}

export function TutorPanel() {
  const context = useUI((u) => u.tutor)
  const setUI = useUI((u) => u.set)
  const phone = useIsPhone()
  const close = () => setUI({ tutor: null })

  if (phone) {
    return (
      <Drawer.Root open={!!context} onOpenChange={(o) => !o && close()}>
        <Drawer.Portal>
          <Drawer.Overlay className="fixed inset-0 z-50 bg-black/45" />
          <Drawer.Content className="fixed inset-x-0 bottom-0 z-50 flex h-[88dvh] flex-col rounded-t-[28px] bg-surface outline-none">
            <Drawer.Title className="sr-only">Ask Pip</Drawer.Title>
            <Drawer.Description className="sr-only">Chat with the Howology tutor</Drawer.Description>
            {context && <TutorChat context={context} onClose={close} />}
          </Drawer.Content>
        </Drawer.Portal>
      </Drawer.Root>
    )
  }

  return (
    <Dialog.Root open={!!context} onOpenChange={(o) => !o && close()} modal={false}>
      <AnimatePresence>
        {context && (
          <Dialog.Portal forceMount>
            <Dialog.Content asChild onInteractOutside={(e) => e.preventDefault()} aria-describedby={undefined}>
              <motion.aside
                className="fixed inset-y-0 right-0 z-50 w-[400px] border-l border-stroke bg-surface shadow-pop outline-none"
                initial={{ x: 420 }}
                animate={{ x: 0 }}
                exit={{ x: 420 }}
                transition={{ type: 'spring', stiffness: 360, damping: 36 }}
              >
                <Dialog.Title className="sr-only">Ask Pip</Dialog.Title>
                <TutorChat context={context} onClose={close} />
              </motion.aside>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  )
}
