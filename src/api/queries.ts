// Read-only server data that isn't part of the learner's save state.

import { useGame } from '@/game/store'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from './client'
import type {
  AccountMe, AiQuota, Inventory, LeagueResponse, MisconceptionItem, MisconceptionsResponse, QuestsResponse, ShopItemDTO,
  StatsResponse, TopicLevels, TopSearches, WeakPractice,
} from './types'

/** Keys include the user so one learner never sees another's cached data. */
function useUserKey() {
  return useGame((s) => s.userId) ?? 'anon'
}

export function useQuests() {
  const user = useUserKey()
  return useQuery({ queryKey: ['quests', user], queryFn: () => api.get<QuestsResponse>('quests'), staleTime: 60_000 })
}

export function useLeague() {
  const user = useUserKey()
  return useQuery({ queryKey: ['league', user], queryFn: () => api.get<LeagueResponse>('leaderboards/league'), staleTime: 60_000 })
}

export function useShop() {
  return useQuery({
    queryKey: ['shop'],
    queryFn: async () => (await api.get<{ items: ShopItemDTO[] }>('shop')).items ?? [],
    staleTime: 10 * 60_000,
  })
}

export function useInventory() {
  const user = useUserKey()
  return useQuery({ queryKey: ['inventory', user], queryFn: () => api.get<Inventory>('inventory') })
}

export function useAiQuota(enabled = true) {
  const user = useUserKey()
  return useQuery({ queryKey: ['ai-quota', user], queryFn: () => api.get<AiQuota>('ai/quota'), enabled, staleTime: 30_000 })
}

export function useTopSearches() {
  const user = useUserKey()
  return useQuery({ queryKey: ['search-top', user], queryFn: () => api.get<TopSearches>('search/top'), staleTime: 5 * 60_000 })
}

export function useWeakPractice() {
  const user = useUserKey()
  return useQuery({ queryKey: ['practice-weak', user], queryFn: () => api.get<WeakPractice>('practice/weak'), staleTime: 60_000 })
}

export function useStats(range: string) {
  const user = useUserKey()
  return useQuery({ queryKey: ['stats', user, range], queryFn: () => api.get<StatsResponse>('me/stats', { range }) })
}

export function useAccount(enabled = true) {
  const user = useUserKey()
  return useQuery({ queryKey: ['account', user], queryFn: () => api.get<AccountMe>('auth/me'), enabled })
}

export function useTopicLevels(courseId: string | undefined) {
  return useQuery({
    queryKey: ['levels', courseId],
    enabled: !!courseId,
    retry: false,
    queryFn: () => api.get<TopicLevels & { retryAfterMs?: number }>(`courses/${encodeURIComponent(courseId!)}/levels`),
    // Poll while any level is still being written.
    refetchInterval: (q) => {
      const data = q.state.data
      if (!data?.retryAfterMs || q.state.dataUpdateCount > 30) return false
      return Math.max(data.retryAfterMs, 1000)
    },
  })
}

/** The mix-ups the tutor has been told about: the learner's open learner model. */
export function useMisconceptions(enabled = true) {
  const user = useUserKey()
  return useQuery({
    queryKey: ['misconceptions', user],
    queryFn: () => api.get<MisconceptionsResponse>('me/misconceptions'),
    enabled,
    staleTime: 30_000,
  })
}

/** "I get it now": the tutor stops being told about this one. */
export function useResolveMisconception() {
  const user = useUserKey()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api.post<MisconceptionItem>(`me/misconceptions/${encodeURIComponent(id)}/resolve`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['misconceptions', user] }),
  })
}

/** Remove one entry from the profile outright. */
export function useRemoveMisconception() {
  const user = useUserKey()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api.delete<{ ok: boolean }>(`me/misconceptions/${encodeURIComponent(id)}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['misconceptions', user] }),
  })
}
