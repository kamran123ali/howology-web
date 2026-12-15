import { sfIcon } from '@/design/icons'
import { INTERESTS, domainColor } from '@/game/interests'
import { cn } from '@/lib/cn'
import { BookOpen, CircleCheck, CirclePlus, Search, Telescope, X } from 'lucide-react'
import { useEffect, useState } from 'react'

interface WikiResult {
  title: string
  description: string
}

/** Topic lookup for "add your own": Wikipedia's public title search. */
async function searchTopics(query: string, signal: AbortSignal): Promise<WikiResult[]> {
  const url = `https://en.wikipedia.org/w/api.php?action=opensearch&format=json&limit=6&origin=*&search=${encodeURIComponent(query)}`
  const res = await fetch(url, { signal })
  const [, titles, descriptions] = (await res.json()) as [string, string[], string[]]
  return titles.map((title, i) => ({ title, description: descriptions?.[i] ?? '' }))
}

export function InterestPicker({
  interests, custom, onChange,
}: { interests: string[]; custom: string[]; onChange: (interests: string[], custom: string[]) => void }) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<WikiResult[] | null>(null)
  const [searching, setSearching] = useState(false)
  const q = query.trim()

  useEffect(() => {
    if (q.length < 2) {
      setResults(null)
      setSearching(false)
      return
    }
    setSearching(true)
    const ctrl = new AbortController()
    const timer = setTimeout(() => {
      searchTopics(q, ctrl.signal)
        .then(setResults)
        .catch(() => !ctrl.signal.aborted && setResults([]))
        .finally(() => !ctrl.signal.aborted && setSearching(false))
    }, 350)
    return () => {
      clearTimeout(timer)
      ctrl.abort()
    }
  }, [q])

  const toggle = (id: string) => onChange(interests.includes(id) ? interests.filter((i) => i !== id) : [...interests, id], custom)
  const toggleCustom = (title: string) => onChange(interests, custom.includes(title) ? custom.filter((c) => c !== title) : [...custom, title])

  return (
    <div className="flex flex-col gap-4">
      <label className="flex h-12 items-center gap-2.5 rounded-button border-2 border-stroke bg-surface px-4 focus-within:border-secondary">
        <Search className="size-5 shrink-0 text-ink-3" strokeWidth={2.6} />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search any topic, like volcanoes"
          aria-label="Search for a topic to add"
          className="min-w-0 flex-1 bg-transparent font-bold outline-none placeholder:font-semibold placeholder:text-ink-3"
        />
        {query && (
          <button onClick={() => setQuery('')} aria-label="Clear search" className="text-ink-3 hover:text-ink">
            <X className="size-5" />
          </button>
        )}
      </label>

      {q.length >= 2 ? (
        <div>
          {searching && !results ? (
            <p className="py-6 text-center text-ink-2">Searching…</p>
          ) : results && results.length === 0 ? (
            <p className="flex flex-col items-center gap-2 py-6 text-center text-ink-2">
              <Telescope className="size-8 text-ink-3" /> No topics found. Try another word.
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {(results ?? []).map((r) => {
                const on = custom.includes(r.title)
                return (
                  <li key={r.title}>
                    <button
                      onClick={() => toggleCustom(r.title)}
                      aria-pressed={on}
                      className="flex w-full items-center gap-3 rounded-button bg-surface p-3 text-left shadow-soft"
                    >
                      <BookOpen className="size-5 shrink-0 text-info" strokeWidth={2.4} />
                      <span className="min-w-0 flex-1">
                        <span className="block font-extrabold">{r.title}</span>
                        {r.description && <span className="block truncate text-caption text-ink-2">{r.description}</span>}
                      </span>
                      {on ? <CircleCheck className="size-6 text-primary-text" /> : <CirclePlus className="size-6 text-ink-3" />}
                    </button>
                  </li>
                )
              })}
              <li className="pt-1 text-center text-[0.75rem] text-ink-3">Search powered by Wikipedia</li>
            </ul>
          )}
        </div>
      ) : (
        <>
          {custom.length > 0 && (
            <div>
              <p className="mb-2 text-caption font-extrabold text-ink-2">Your added topics</p>
              <div className="flex flex-wrap gap-2">
                {custom.map((c) => (
                  <button
                    key={c}
                    onClick={() => toggleCustom(c)}
                    aria-label={`Remove ${c}`}
                    className="flex items-center gap-1.5 rounded-full bg-info-tint px-3 py-1.5 text-caption font-extrabold"
                  >
                    {c} <X className="size-3.5" strokeWidth={3} />
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="grid grid-cols-[repeat(auto-fill,minmax(132px,1fr))] gap-3">
            {INTERESTS.map((it) => {
              const on = interests.includes(it.id)
              const color = domainColor(it.domain)
              const Icon = sfIcon(it.icon)
              return (
                <button
                  key={it.id}
                  onClick={() => toggle(it.id)}
                  aria-pressed={on}
                  className={cn(
                    'relative flex min-h-[112px] flex-col items-center justify-center gap-2 rounded-card border-2 bg-surface p-3 text-center shadow-soft transition-transform hover:-translate-y-0.5',
                  )}
                  style={{ borderColor: on ? color : 'transparent', background: on ? `color-mix(in srgb, ${color} 9%, var(--c-surface))` : undefined }}
                >
                  <span className="grid size-12 place-items-center rounded-full" style={{ background: `color-mix(in srgb, ${color} 16%, transparent)`, color }}>
                    <Icon className="size-[22px]" strokeWidth={2.5} />
                  </span>
                  <span className="text-caption leading-tight font-extrabold">{it.title}</span>
                  {on && <CircleCheck className="absolute top-2 right-2 size-5" style={{ color }} />}
                </button>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}
