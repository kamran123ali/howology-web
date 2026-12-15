// Cmd/Ctrl+K: jump to a course, ask a new question, or open a screen.

import { useUI } from '@/app/ui'
import { sfIcon } from '@/design/icons'
import { useContent } from '@/game/content'
import { domainColor } from '@/game/interests'
import { levelTitle } from '@/game/constants'
import * as Dialog from '@radix-ui/react-dialog'
import { Command } from 'cmdk'
import { BookOpen, ClipboardList, Search, Settings, ShoppingBag, Smile, Sparkles, Trophy, type LucideIcon } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'

const PAGES: { label: string; to: string; icon: LucideIcon }[] = [
  { label: 'Learn', to: '/', icon: BookOpen },
  { label: 'Quizzes', to: '/quizzes', icon: ClipboardList },
  { label: 'Profile', to: '/profile', icon: Smile },
  { label: 'Shop', to: '/shop', icon: ShoppingBag },
  { label: 'League', to: '/league', icon: Trophy },
  { label: 'Settings', to: '/settings', icon: Settings },
]

export function CommandPalette() {
  const open = useUI((u) => u.palette)
  const setUI = useUI((u) => u.set)
  const navigate = useNavigate()
  const courses = useContent((s) => s.courses)
  const [query, setQuery] = useState('')
  const list = useMemo(() => Object.values(courses).sort((a, b) => (b.openCount ?? 0) - (a.openCount ?? 0)), [courses])

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setUI({ palette: !useUI.getState().palette })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [setUI])

  useEffect(() => {
    if (!open) setQuery('')
  }, [open])

  const go = (to: string) => {
    setUI({ palette: false })
    navigate(to)
  }
  const item = 'flex cursor-pointer items-center gap-3 rounded-[12px] px-3 py-2.5 font-bold data-[selected=true]:bg-surface-alt'

  return (
    <Dialog.Root open={open} onOpenChange={(o) => setUI({ palette: o })}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px]" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed top-[12dvh] left-1/2 z-50 w-[min(92vw,600px)] -translate-x-1/2 overflow-hidden rounded-[24px] bg-surface shadow-pop outline-none"
        >
          <Dialog.Title className="sr-only">Search Howology</Dialog.Title>
          <Command label="Search Howology" loop filter={(value, search) => (value.toLowerCase().includes(search.trim().toLowerCase()) ? 1 : 0)}>
            <div className="flex items-center gap-3 border-b border-stroke px-5">
              <Search className="size-5 text-ink-3" strokeWidth={2.6} />
              <Command.Input
                value={query}
                onValueChange={setQuery}
                placeholder="Search courses or ask anything"
                className="h-14 flex-1 bg-transparent text-[1.0625rem] font-bold outline-none placeholder:font-semibold placeholder:text-ink-3"
              />
            </div>
            <Command.List className="max-h-[52dvh] overflow-y-auto p-2">
              <Command.Empty className="px-3 py-6 text-center text-ink-2">No course matches that yet.</Command.Empty>
              {query.trim().length > 1 && (
                <Command.Group>
                  <Command.Item value={`ask ${query}`} forceMount onSelect={() => go(`/ask?q=${encodeURIComponent(query.trim())}`)} className={item}>
                    <span className="grid size-9 place-items-center rounded-full bg-secondary-tint text-secondary"><Sparkles className="size-[18px]" /></span>
                    <span className="min-w-0 flex-1 truncate">Ask Pip: “{query.trim()}”</span>
                    <span className="text-caption text-ink-3">Builds a mini-course</span>
                  </Command.Item>
                </Command.Group>
              )}
              <Command.Group heading="Go to" className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[0.75rem] [&_[cmdk-group-heading]]:font-extrabold [&_[cmdk-group-heading]]:text-ink-3">
                {PAGES.map((p) => (
                  <Command.Item key={p.to} value={`go ${p.label}`} onSelect={() => go(p.to)} className={item}>
                    <p.icon className="size-5 text-ink-2" strokeWidth={2.4} /> {p.label}
                  </Command.Item>
                ))}
              </Command.Group>
              <Command.Group heading="Courses" className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[0.75rem] [&_[cmdk-group-heading]]:font-extrabold [&_[cmdk-group-heading]]:text-ink-3">
                {list.slice(0, query ? 400 : 8).map((c) => {
                  const Icon = sfIcon(c.iconName)
                  const color = domainColor(c.domain)
                  return (
                    <Command.Item key={c.id} value={`${c.title} ${c.domain} ${c.id}`} onSelect={() => go(`/course/${encodeURIComponent(c.id)}`)} className={item}>
                      <span className="grid size-9 shrink-0 place-items-center rounded-full" style={{ background: `color-mix(in srgb, ${color} 15%, transparent)`, color }}>
                        <Icon className="size-[18px]" strokeWidth={2.4} />
                      </span>
                      <span className="min-w-0 flex-1 truncate">{c.title}</span>
                      <span className="shrink-0 text-caption text-ink-3">{c.domain}, {levelTitle(c.level)}</span>
                    </Command.Item>
                  )
                })}
              </Command.Group>
            </Command.List>
          </Command>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
