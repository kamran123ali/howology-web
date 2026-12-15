// The course library: catalog rows (metadata only) plus the full courses the
// learner has opened. Mirrors the iOS Services/ContentRepository.swift.

import { api } from '@/api/client'
import type { CatalogPage, Course, Domain } from '@/api/types'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

const MAX_CATALOG_PAGES = 50
/** Full courses kept in browser storage for instant start and offline reading. */
const MAX_PERSISTED_FULL = 30

export function isStub(course: Course | undefined | null): boolean {
  if (!course) return true
  return !(course.lessons?.length || course.quiz?.length || course.flashcards?.length)
}

interface ContentStore {
  courses: Record<string, Course>
  domains: Domain[]
  /** Most recently opened first; decides which full courses stay cached. */
  recent: string[]
  catalogLoadedAt: number | null

  add(course: Course): void
  addMany(courses: Course[]): void
  get(id: string): Course | undefined
  hydrate(id: string, force?: boolean): Promise<Course | undefined>
  refreshCatalog(): Promise<void>
  lessonIds(courseId: string): string[]
}

const inflight = new Map<string, Promise<Course | undefined>>()

export const useContent = create<ContentStore>()(
  persist(
    (set, get) => ({
      courses: {},
      domains: [],
      recent: [],
      catalogLoadedAt: null,

      add(course) {
        get().addMany([course])
      },

      addMany(incoming) {
        if (!incoming.length) return
        const courses = { ...get().courses }
        let recent = get().recent
        for (const c of incoming) {
          if (!c?.id) continue
          const existing = courses[c.id]
          // A metadata-only row must never replace a course that has content.
          if (isStub(c) && existing && !isStub(existing)) {
            courses[c.id] = { ...existing, openCount: c.openCount, completionCount: c.completionCount, playCount: c.playCount }
            continue
          }
          courses[c.id] = { ...existing, ...c }
          if (!isStub(c)) recent = [c.id, ...recent.filter((id) => id !== c.id)]
        }
        set({ courses, recent: recent.slice(0, 200) })
      },

      get(id) {
        return get().courses[id]
      },

      hydrate(id, force = false) {
        const existing = get().courses[id]
        if (existing && !isStub(existing) && !force) return Promise.resolve(existing)
        const running = inflight.get(id)
        if (running) return running
        const p = api
          .get<Course>(`courses/${encodeURIComponent(id)}`)
          .then((course) => {
            if (course && !isStub(course)) get().add(course)
            else if (course && !get().courses[id]) get().add(course)
            return get().courses[id]
          })
          .finally(() => inflight.delete(id))
        inflight.set(id, p)
        return p
      },

      async refreshCatalog() {
        let cursor: string | null | undefined
        let domains: Domain[] | null = null
        const all: Course[] = []
        for (let page = 0; page < MAX_CATALOG_PAGES; page++) {
          const res: CatalogPage = await api.get<CatalogPage>('catalog', { cursor: cursor ?? undefined })
          if (!domains) domains = res.domains ?? []
          all.push(...(res.courses ?? []))
          cursor = res.nextCursor
          if (!cursor) break
        }
        get().addMany(all)
        set({ domains: domains ?? get().domains, catalogLoadedAt: Date.now() })
      },

      lessonIds(courseId) {
        return (get().courses[courseId]?.lessons ?? []).map((l) => l.id)
      },
    }),
    {
      name: 'howology.content.v1',
      version: 1,
      partialize: (s) => {
        const keepFull = new Set(s.recent.slice(0, MAX_PERSISTED_FULL))
        const courses: Record<string, Course> = {}
        for (const [id, c] of Object.entries(s.courses)) {
          courses[id] = isStub(c) || keepFull.has(id) ? c : { ...c, lessons: [], quiz: [], flashcards: [] }
        }
        return { courses, domains: s.domains, recent: s.recent, catalogLoadedAt: s.catalogLoadedAt } as ContentStore
      },
    },
  ),
)

export function allCourses(): Course[] {
  return Object.values(useContent.getState().courses).sort((a, b) => a.title.localeCompare(b.title))
}
