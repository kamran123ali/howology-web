// Ask anything: type a question, get a mini-course at your level.
// Phases and copy follow the iOS Features/Ask/AskAnythingView.swift.

import { useUI } from '@/app/ui'
import { api, AI_TIMEOUT_MS } from '@/api/client'
import { ApiError, errorMessage } from '@/api/errors'
import { useAiQuota, useTopSearches } from '@/api/queries'
import type { Course, Question, TopicMatch } from '@/api/types'
import { IconTile } from '@/design/bits'
import { Button } from '@/design/Button'
import { Card, Chip } from '@/design/Card'
import { LEVEL_ICONS, sfIcon } from '@/design/icons'
import { Pip } from '@/design/Pip'
import { CourseCard } from '@/features/quiz/CourseCard'
import { LEVELS, clampLevel, levelTitle } from '@/game/constants'
import { useContent } from '@/game/content'
import { FALLBACK_SEARCHES, domainColor, preferredDomains } from '@/game/interests'
import { usePath } from '@/game/path'
import { useGame } from '@/game/store'
import { cn } from '@/lib/cn'
import { celebrate } from '@/lib/confetti'
import { useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, ChevronRight, CircleCheck, ListChecks, Play, Rabbit, Search, Sparkles, Turtle } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { withAiConsent } from './AIDisclosure'
import { OffTopicError, generateTopic } from './askTopic'

type Phase = 'input' | 'suggesting' | 'working' | 'ready' | 'error'

export function AskPage() {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const learnerLevel = useGame((s) => s.level)
  const isPremium = useGame((s) => s.isPremium)
  const interests = useGame((s) => s.interests)
  const custom = useGame((s) => s.customInterests)
  const openPaywall = useUI((u) => u.openPaywall)
  const { data: quota } = useAiQuota(!isPremium)
  const { data: top } = useTopSearches()

  const [phase, setPhase] = useState<Phase>('input')
  const [query, setQuery] = useState(params.get('q') ?? '')
  const [level, setLevel] = useState<number>(learnerLevel)
  const [matches, setMatches] = useState<TopicMatch[]>([])
  const [progress, setProgress] = useState<string[]>([])
  const [course, setCourse] = useState<Course | null>(null)
  const [error, setError] = useState<{ title: string; message: string; suggestions: string[] } | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const abort = useRef<AbortController | null>(null)
  const autoStarted = useRef(false)

  useEffect(() => () => abort.current?.abort(), [])

  const remaining = quota?.topic && quota.topic.limit >= 0 ? quota.topic.remaining : null

  const chips = useMemo(() => {
    if (top?.forYou?.length) {
      const counted = top.forYou.some((t) => t.count > 0)
      return { title: counted ? 'Top searches in your interests' : 'Recommended for your interests', items: top.forYou.map((t) => t.query).slice(0, 8) }
    }
    const domains = preferredDomains(interests, custom)
    if (domains.length) {
      const items = [...new Set(domains.flatMap((d) => FALLBACK_SEARCHES[d] ?? []))].slice(0, 8)
      if (items.length) return { title: 'Recommended for your interests', items }
    }
    if (top?.trending?.length) return { title: 'Trending now', items: top.trending.map((t) => t.query).slice(0, 8) }
    return { title: 'Try one of these', items: ['Black holes', 'How vaccines work', 'Quantum entanglement', 'Volcanoes', 'The water cycle', 'Neural networks'] }
  }, [top, interests, custom])

  function fail(err: unknown) {
    if (err instanceof OffTopicError) {
      setError({ title: "Let's keep it science!", message: err.message, suggestions: err.suggestions })
      setPhase('error')
      return
    }
    if (err instanceof ApiError && err.isLearnerLimit) {
      if (!isPremium) {
        setPhase('input')
        openPaywall('aiQuota')
        return
      }
      setError({ title: 'Hmm…', message: err.message, suggestions: [] })
    } else {
      setError({ title: 'Hmm…', message: err instanceof ApiError && err.network ? "Pip can't be reached right now. Check your connection and try again." : errorMessage(err), suggestions: [] })
    }
    setPhase('error')
  }

  async function generate(text: string, atLevel: number, force: boolean) {
    abort.current?.abort()
    const ctrl = new AbortController()
    abort.current = ctrl
    setProgress([])
    setPhase('working')
    try {
      const built = await generateTopic(text, atLevel, force, (line) => setProgress((p) => [...p, line]), ctrl.signal)
      usePath.getState().registerAsked(built)
      setCourse(built)
      setLevel(clampLevel(built.level))
      setPhase('ready')
      celebrate()
    } catch (err) {
      if (!ctrl.signal.aborted) fail(err)
    } finally {
      void qc.invalidateQueries({ queryKey: ['ai-quota'] })
    }
  }

  function start(text = query, atLevel = level) {
    const q = text.trim()
    if (!q) return
    setQuery(q)
    withAiConsent(async () => {
      setPhase('working')
      setProgress([])
      try {
        const res = await api.get<{ matches: TopicMatch[] }>('ai/topics/suggest', { q, level: atLevel })
        if (res.matches?.length) {
          setMatches(res.matches)
          setPhase('suggesting')
          return
        }
      } catch {
        // No suggestions is fine; go on and build a fresh course.
      }
      await generate(q, atLevel, false)
    })
  }

  // Arriving from the command palette with a question already typed.
  useEffect(() => {
    const q = params.get('q')
    if (!q || autoStarted.current) return
    autoStarted.current = true
    setParams({}, { replace: true })
    start(q)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  async function openMatch(m: TopicMatch) {
    setBusy(m.id)
    try {
      const full = await useContent.getState().hydrate(m.id)
      if (!full) throw new Error('missing')
      navigate(`/course/${encodeURIComponent(m.id)}`)
    } catch {
      toast.error('The course could not be opened. Try generating the topic again.')
    } finally {
      setBusy(null)
    }
  }

  async function addQuestions() {
    if (!course) return
    setBusy('add')
    try {
      const res = await api.post<{ quiz: Question[] }>('ai/quiz', { topic: course.title, level: course.level, count: 5 }, { timeoutMs: AI_TIMEOUT_MS })
      const known = new Set((course.quiz ?? []).map((q) => q.id))
      const fresh = (res.quiz ?? []).filter((q) => q?.id && !known.has(q.id))
      const next = { ...course, quiz: [...(course.quiz ?? []), ...fresh] }
      useContent.getState().add(next)
      setCourse(next)
      toast.success(fresh.length ? `Added ${fresh.length} questions` : 'No new questions this time.')
    } catch (err) {
      if (err instanceof ApiError && err.isLearnerLimit) openPaywall('aiQuota')
      else toast.error(errorMessage(err))
    } finally {
      setBusy(null)
    }
  }

  const reset = () => {
    abort.current?.abort()
    setPhase('input')
    setError(null)
    setCourse(null)
  }

  return (
    <div className="mx-auto flex max-w-[640px] flex-col gap-5 pt-4">
      {phase === 'input' && (
        <>
          <div className="flex items-center gap-4">
            <Pip size={72} />
            <div>
              <h1 className="text-h1">Ask me anything</h1>
              <p className="text-ink-2">I'll build a mini-course at your level.</p>
            </div>
          </div>
          {!isPremium && remaining !== null && (
            <p className={cn('text-caption font-bold', remaining === 0 ? 'text-[#8a6400] dark:text-yellow' : 'text-ink-2')}>
              {remaining === 0
                ? "That's today's new topics. Everything already made stays free to open."
                : `${remaining} new ${remaining === 1 ? 'topic' : 'topics'} left today`}
            </p>
          )}
          <form
            onSubmit={(e: FormEvent) => {
              e.preventDefault()
              start()
            }}
            className="flex flex-col gap-4"
          >
            <label className="flex h-14 items-center gap-3 rounded-button border-2 border-stroke bg-surface px-4 shadow-soft focus-within:border-secondary">
              <Search className="size-5 shrink-0 text-ink-3" strokeWidth={2.6} />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="e.g. Why is the sky blue?"
                aria-label="Your question or topic"
                maxLength={200}
                autoFocus
                className="min-w-0 flex-1 bg-transparent text-[1.0625rem] font-bold outline-none placeholder:font-semibold placeholder:text-ink-3"
              />
            </label>
            <fieldset>
              <legend className="mb-2 text-caption font-extrabold text-ink-2">Learning level</legend>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {LEVELS.map((l) => {
                  const Icon = LEVEL_ICONS[l.level - 1]
                  const on = level === l.level
                  return (
                    <button
                      key={l.level}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setLevel(l.level)}
                      title={l.subtitle}
                      className={cn(
                        'flex h-11 items-center justify-center gap-1.5 rounded-full border-2 text-caption font-extrabold transition-colors',
                        on ? 'border-secondary bg-secondary text-white' : 'border-stroke bg-surface text-ink-2',
                      )}
                    >
                      <Icon className="size-4" strokeWidth={2.6} /> {l.title}
                    </button>
                  )
                })}
              </div>
            </fieldset>
            <Button type="submit" size="lg" full disabled={!query.trim()} icon={<Sparkles className="size-5" />}>Build my course</Button>
          </form>
          <section>
            <h2 className="mb-2.5 text-caption font-extrabold text-ink-2">{chips.title}</h2>
            <div className="flex flex-wrap gap-2">
              {chips.items.map((c) => (
                <button key={c} onClick={() => start(c)} className="rounded-full bg-surface px-3.5 py-2 text-caption font-extrabold shadow-soft transition-transform hover:-translate-y-0.5">
                  {c.charAt(0).toUpperCase() + c.slice(1)}
                </button>
              ))}
            </div>
          </section>
        </>
      )}

      {phase === 'suggesting' && (
        <>
          <div className="flex items-center gap-3">
            <Pip size={56} />
            <div>
              <h1 className="text-h2">We already have this</h1>
              <p className="text-ink-2">Pick one, or make a fresh course on “{query}”.</p>
            </div>
          </div>
          <ul className="flex flex-col gap-2.5">
            {matches.map((m) => (
              <li key={m.id}>
                <button onClick={() => openMatch(m)} disabled={!!busy} className="flex w-full items-center gap-3.5 rounded-card bg-surface p-3.5 text-left shadow-soft transition-transform hover:-translate-y-0.5 disabled:opacity-60">
                  <IconTile icon={sfIcon(m.iconName)} color={domainColor(m.domain)} size={56} solid rounded="xl" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-extrabold">{m.title}</span>
                    <span className="line-clamp-2 text-caption text-ink-2">{m.summary}</span>
                    <span className="mt-1 flex flex-wrap items-center gap-1.5">
                      <Chip>{m.domain}</Chip>
                      <Chip tone="secondary">{levelTitle(m.level)}</Chip>
                      {!!m.openCount && <span className="text-[0.75rem] font-bold text-ink-3">{m.openCount.toLocaleString()} learners</span>}
                    </span>
                  </span>
                  {busy === m.id ? <span className="text-caption font-bold text-ink-3">Opening…</span> : <ChevronRight className="size-5 shrink-0 text-ink-3" />}
                </button>
              </li>
            ))}
          </ul>
          <Button variant="outline" size="lg" full icon={<Sparkles className="size-5 text-secondary" />} onClick={() => generate(query, level, true)}>
            Create a new course anyway
          </Button>
          <button onClick={reset} className="flex items-center gap-1.5 self-center font-extrabold text-ink-2"><ArrowLeft className="size-4" /> Try another topic</button>
        </>
      )}

      {phase === 'working' && (
        <div className="flex flex-col items-center gap-4 py-6 text-center">
          <Pip size={150} mood="think" />
          <h1 className="text-h2">Pip is on it…</h1>
          <ul className="flex w-full max-w-sm flex-col gap-2 text-left" aria-live="polite">
            {progress.map((line) => (
              <li key={line} className="flex items-start gap-2 text-ink-2">
                <CircleCheck className="mt-0.5 size-5 shrink-0 text-primary-text" /> {line}
              </li>
            ))}
            <li className="skeleton h-5 w-2/3" aria-label="Working" />
          </ul>
          <button onClick={reset} className="font-extrabold text-ink-2">Cancel</button>
        </div>
      )}

      {phase === 'ready' && course && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-col items-center gap-2 text-center">
            <Pip size={120} mood="celebrate" />
            <h1 className="text-h1">Your course is ready!</h1>
          </div>
          <CourseCard course={course} />
          <p className="flex items-center justify-center gap-2 text-caption font-bold text-ink-2">
            <ListChecks className="size-4" /> {course.quiz?.length ?? 0} questions, {course.lessons?.length ?? 0} lessons, {levelTitle(course.level)}
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            {course.level > 1 && (
              <button onClick={() => generate(query || course.title, course.level - 1, true)} className="flex h-10 items-center gap-1.5 rounded-full bg-info-tint px-4 text-caption font-extrabold">
                <Turtle className="size-4" /> Make it easier
              </button>
            )}
            {course.level < 4 && (
              <button onClick={() => generate(query || course.title, course.level + 1, true)} className="flex h-10 items-center gap-1.5 rounded-full bg-coral-tint px-4 text-caption font-extrabold">
                <Rabbit className="size-4" /> Go advanced
              </button>
            )}
            <button onClick={addQuestions} disabled={busy === 'add'} className="flex h-10 items-center gap-1.5 rounded-full bg-secondary-tint px-4 text-caption font-extrabold text-secondary disabled:opacity-60">
              {busy === 'add' ? 'Adding…' : 'Add more questions'}
            </button>
          </div>
          <Button size="lg" full icon={<Play className="size-5" fill="currentColor" />} onClick={() => navigate(`/course/${encodeURIComponent(course.id)}`)}>Start learning</Button>
          <Button
            size="lg"
            full
            variant="soft"
            onClick={() => {
              const g = useGame.getState()
              if (!g.savedQuizzes.includes(course.id)) g.toggleSavedQuiz(course.id)
              toast.success('Saved. Find it under Quizzes.')
              reset()
            }}
          >
            Save for later
          </Button>
        </div>
      )}

      {phase === 'error' && error && (
        <div className="flex flex-col items-center gap-4 py-6 text-center">
          <Pip size={110} mood="think" />
          <h1 className="text-h2">{error.title}</h1>
          <p className="max-w-[40ch] text-ink-2">{error.message || 'Something went wrong.'}</p>
          {error.suggestions.length > 0 && (
            <Card className="w-full p-4">
              <p className="mb-2.5 text-caption font-extrabold text-ink-2">Try one of these science topics:</p>
              <div className="flex flex-wrap justify-center gap-2">
                {error.suggestions.map((s) => (
                  <button key={s} onClick={() => start(s)} className="rounded-full bg-secondary-tint px-3.5 py-2 text-caption font-extrabold text-secondary">{s}</button>
                ))}
              </div>
            </Card>
          )}
          <Button variant="soft" onClick={reset}>Try another topic</Button>
        </div>
      )}
    </div>
  )
}
