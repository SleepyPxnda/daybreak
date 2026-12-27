import type { DailyOpenTodosGroup, DailyPlanRow, DailyUpcomingDay, DailyYesterdayRow } from '#shared/utils/daily'
import type { TodoRow } from './useTodos'

export interface DailyResponse {
  today: string
  yesterday: { date: string, rows: DailyYesterdayRow[] } | null
  plan: DailyPlanRow[]
  openTaskTodos: DailyOpenTodosGroup<TodoRow>[]
  todos: TodoRow[]
  upcoming: DailyUpcomingDay<TodoRow>[]
  note: { id: number, title: string, content: string, updatedAt: string } | null
}

export function useDaily() {
  return useFetch<DailyResponse>('/api/daily', { key: 'daily' })
}

/** Reload after changes that can affect the daily screen. */
export const DAILY_KEYS = ['daily']
