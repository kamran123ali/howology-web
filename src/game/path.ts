// The learning path: an ordered list of courses, some already built and some
// "planned" (built by the server when the learner reaches them).
// Ported from the iOS Services/PathPlanner.swift and Models/PathPlan.swift.

import { api } from '@/api/client'
import { ApiError } from '@/api/errors'
import type { Course, PathNodeDTO, PathPlanDTO } from '@/api/types'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { isStub, useContent } from './content'
import { canonicalDomain, preferredDomains } from './interests'
import { isCourseCompleted, useGame } from './store'

export type NodeState = 'planned' | 'building' | 'ready' | 'failed' | 'skipped'
export type NodeStatus = 'locked' | 'current' | 'done'

export interface PathNode {
  id: string
  kind: 'course' | 'planned'
  state: NodeState
  title: string
  domain: string
  domainId?: string | null
  level: number
  iconName?: string | null
  interestId?: string | null
  topic?: string | null
  courseId?: string | null
  estMinutes?: number | null
  summary?: string | null
  source: 'server' | 'fallback' | 'asked'
  failureCode?: string | null
}

interface MaterializeResult {
  status?: string
  node?: PathNodeDTO
  course?: Course
  cached?: boolean
  retryAfterMs?: number
}

const CURATED = ['bio-cells', 'chem-matter', 'phy-forces', 'astro-solar', 'bio-photo', 'chem-atom', 'phy-energy']
const MATERIALIZE_POLLS = 8

function fromDTO(dto: PathNodeDTO): PathNode {
  return {
    id: dto.id,
    kind: dto.kind === 'course' ? 'course' : 'planned',
    state: dto.courseId ? 'ready' : 'planned',
    title: dto.title,
    domain: dto.domain,
    domainId: dto.domainId,
    level: dto.level,
    iconName: dto.iconName,
    interestId: dto.interestId,
    topic: dto.topic,
    courseId: dto.courseId,
    estMinutes: dto.estMinutes,
    summary: dto.summary,
    source: 'server',
    failureCode: null,
  }
}

export function nodeFromCourse(course: Course, source: PathNode['source']): PathNode {
  return {
    id: `course:${course.id}`,
    kind: 'course',
    state: 'ready',
    title: course.title,
    domain: course.domain,
    domainId: canonicalDomain(course.domain),
    level: course.level,
    iconName: course.iconName,
    courseId: course.id,
    estMinutes: course.estMinutes,
    summary: course.summary,
    source,
    failureCode: null,
  }
}

export const progressKey = (n: PathNode) => n.courseId ?? n.id
export const needsBuild = (n: PathNode) => !n.courseId && n.state !== 'skipped'

function nodeCompleted(n: PathNode): boolean {
  const key = progressKey(n)
  const lessonIds = n.courseId ? useContent.getState().lessonIds(n.courseId) : []
  return isCourseCompleted(useGame.getState(), key, lessonIds)
}

function nodeInProgress(n: PathNode): boolean {
  return (useGame.getState().courseProgress[progressKey(n)] ?? 0) > 0
}

/** Combine a fresh server plan with local nodes worth keeping. Exported for tests. */
export function mergePlans(
  existing: PathNode[],
  server: PathNode[],
  isCompleted: (n: PathNode) => boolean,
  inProgress: (n: PathNode) => boolean,
): PathNode[] {
  if (!existing.length) return server
  const serverIds = new Set(server.map((n) => n.id))
  const byId = new Map(existing.map((n) => [n.id, n]))
  const kept = existing.filter(
    (n) => !serverIds.has(n.id) && (isCompleted(n) || inProgress(n) || n.state === 'building' || n.source === 'asked'),
  )
  const topicKey = (n: PathNode) => (n.interestId && n.topic ? `${n.interestId}|${n.topic.toLowerCase()}` : null)
  const finished = new Set(existing.filter(isCompleted).map(topicKey).filter(Boolean) as string[])

  const adopted: PathNode[] = []
  for (const node of server) {
    const key = topicKey(node)
    // Don't offer again a topic the learner already finished under another node.
    if (key && finished.has(key) && !byId.has(node.id)) continue
    const local = byId.get(node.id)
    if (!local) {
      adopted.push(node)
      continue
    }
    const merged: PathNode = {
      ...local,
      kind: node.kind,
      title: node.title,
      domain: node.domain,
      domainId: node.domainId,
      level: node.level,
      iconName: node.iconName ?? local.iconName,
      interestId: node.interestId,
      topic: node.topic,
      estMinutes: node.estMinutes ?? local.estMinutes,
      summary: node.summary ?? local.summary,
    }
    if (node.courseId) {
      merged.courseId = node.courseId
      merged.state = local.state === 'skipped' ? 'skipped' : 'ready'
      merged.failureCode = null
    }
    adopted.push(merged)
  }
  // Topics the learner asked for but hasn't started sit after the plan, where
  // they were added, instead of jumping the queue on every refresh.
  const waiting = (n: PathNode) => n.source === 'asked' && !isCompleted(n) && !inProgress(n)
  return [...kept.filter((n) => !waiting(n)), ...adopted, ...kept.filter(waiting)]
}

interface PathStore {
  version: string
  nodes: PathNode[]
  fetchedAt: number | null
  lastError: ApiError | null

  adopt(plan: PathPlanDTO): void
  refresh(): Promise<void>
  buildFallback(): void
  materialize(nodeId: string): Promise<Course | null>
  open(nodeId: string): Promise<Course | null>
  skip(nodeId: string): void
  registerAsked(course: Course): void
  ensureCurrentReady(): Promise<void>
  patchNode(id: string, patch: Partial<PathNode>): void
  reset(): void
}

const preparing = new Set<string>()
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

export const usePath = create<PathStore>()(
  persist(
    (set, get) => ({
      version: '',
      nodes: [],
      fetchedAt: null,
      lastError: null,

      patchNode(id, patch) {
        set({ nodes: get().nodes.map((n) => (n.id === id ? { ...n, ...patch } : n)) })
      },

      adopt(plan) {
        if (plan.courses?.length) useContent.getState().addMany(plan.courses)
        const server = (plan.nodes ?? []).map(fromDTO)
        set({
          version: plan.version ?? '',
          nodes: mergePlans(get().nodes, server, nodeCompleted, nodeInProgress),
          fetchedAt: Date.now(),
        })
      },

      async refresh() {
        const plan = await api.get<Partial<PathPlanDTO>>('path')
        if (plan?.nodes) get().adopt(plan as PathPlanDTO)
        else if (!get().nodes.length) get().buildFallback()
        await get().ensureCurrentReady()
      },

      buildFallback() {
        const g = useGame.getState()
        const courses = Object.values(useContent.getState().courses)
        const byId = new Map(courses.map((c) => [c.id, c]))
        const curated = CURATED.map((id) => byId.get(id)).filter(Boolean) as Course[]
        const domains = preferredDomains(g.interests, g.customInterests)
        let picks: Course[]
        if (!domains.length) {
          picks = [...curated, ...courses]
        } else {
          const tags = g.interests.map((i) => `interest.${i}`)
          const inDomain = (c: Course) => domains.includes(canonicalDomain(c.domain))
          picks = [
            ...courses.filter((c) => c.skillTags?.some((t) => tags.includes(t))),
            ...curated.filter(inDomain),
            ...courses.filter(inDomain),
          ]
        }
        const seen = new Set<string>()
        const nodes = picks
          .filter((c) => (seen.has(c.id) ? false : (seen.add(c.id), true)))
          .slice(0, 24)
          .map((c) => nodeFromCourse(c, 'fallback'))
        set({ nodes })
      },

      async materialize(nodeId) {
        if (preparing.has(nodeId)) return null
        preparing.add(nodeId)
        get().patchNode(nodeId, { state: 'building', failureCode: null })
        try {
          for (let i = 0; i < MATERIALIZE_POLLS; i++) {
            // Node ids contain colons and are sent as-is, like the iOS client.
            const r = await api.post<MaterializeResult>(`path/nodes/${nodeId}/materialize`, {}, { timeoutMs: 45_000 })
            if (r?.status === 'building') {
              await sleep(Math.min(r.retryAfterMs ?? 4000, 15_000))
              continue
            }
            if (!r?.course) {
              get().patchNode(nodeId, { state: 'failed' })
              return null
            }
            useContent.getState().add(r.course)
            get().patchNode(nodeId, {
              kind: 'course',
              state: 'ready',
              courseId: r.course.id,
              title: r.node?.title ?? r.course.title,
              domain: r.course.domain,
              estMinutes: r.course.estMinutes,
              summary: r.course.summary,
              iconName: r.course.iconName ?? r.node?.iconName,
            })
            return r.course
          }
          get().patchNode(nodeId, { state: 'planned' })
          return null
        } catch (err) {
          const e = err instanceof ApiError ? err : new ApiError({ status: 0, network: true })
          if (e.isLearnerLimit) {
            get().patchNode(nodeId, { state: 'planned', failureCode: e.code })
            set({ lastError: e })
          } else if (e.code === 'path.unknown_node') {
            get().patchNode(nodeId, { state: 'failed', failureCode: e.code })
            get().refresh().catch(() => {})
          } else {
            get().patchNode(nodeId, { state: e.network ? 'planned' : 'failed', failureCode: e.code })
          }
          throw e
        } finally {
          preparing.delete(nodeId)
        }
      },

      async open(nodeId) {
        const node = get().nodes.find((n) => n.id === nodeId)
        if (!node) return null
        if (node.courseId) {
          const cached = useContent.getState().get(node.courseId)
          if (cached && !isStub(cached)) return cached
          return (await useContent.getState().hydrate(node.courseId)) ?? null
        }
        return get().materialize(nodeId)
      },

      skip(nodeId) {
        get().patchNode(nodeId, { state: 'skipped' })
        get().ensureCurrentReady().catch(() => {})
      },

      registerAsked(course) {
        useContent.getState().add(course)
        useGame.getState().registerAskedTopic(course.id)
        if (get().nodes.some((n) => n.courseId === course.id)) return
        set({ nodes: [...get().nodes, nodeFromCourse(course, 'asked')] })
      },

      async ensureCurrentReady() {
        const nodes = get().nodes
        const idx = currentIndex(nodes)
        const node = nodes[idx]
        if (!node) return
        try {
          if (needsBuild(node)) {
            if (node.state !== 'failed') await get().materialize(node.id)
          } else if (node.courseId && isStub(useContent.getState().get(node.courseId))) {
            await useContent.getState().hydrate(node.courseId)
          }
        } catch {
          // Shown on the node itself; nothing to do here.
        }
      },

      reset() {
        set({ version: '', nodes: [], fetchedAt: null, lastError: null })
      },
    }),
    {
      name: 'howology.path.v1',
      version: 1,
      partialize: (s) =>
        ({
          version: s.version,
          // A build in flight when the tab closed is no longer running.
          nodes: s.nodes.map((n) => (n.state === 'building' ? { ...n, state: 'planned' as NodeState } : n)),
          fetchedAt: s.fetchedAt,
        }) as PathStore,
    },
  ),
)

export function nodeDone(n: PathNode): boolean {
  return n.state === 'skipped' || nodeCompleted(n)
}

export function currentIndex(nodes: PathNode[]): number {
  const i = nodes.findIndex((n) => !nodeDone(n))
  return i === -1 ? nodes.length : i
}

/**
 * One place on the path is "up next": the first unfinished node. Everything
 * after it waits its turn, except topics the learner asked for themselves,
 * which are always open.
 */
export function nodeStatuses(nodes: PathNode[], isDone: (n: PathNode) => boolean = nodeDone): NodeStatus[] {
  let reachedCurrent = false
  return nodes.map((n) => {
    if (isDone(n)) return 'done'
    if (!reachedCurrent) {
      reachedCurrent = true
      return 'current'
    }
    return n.source === 'asked' ? 'current' : 'locked'
  })
}

/** Ordered course ids on the path: the learner's journey. */
export function journey(nodes: PathNode[]): string[] {
  return nodes.map((n) => n.courseId).filter(Boolean) as string[]
}
