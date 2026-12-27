import type { DailyOpenTodosGroup, DailyPlanRow, DailyUpcomingDay, DailyYesterdayRow } from '#shared/utils/daily'
import type { EntryView } from '#shared/utils/entries'
import type { TodoRow } from './useTodos'

export interface DailyResponse {
  today: string
  yesterday: { date: string, rows: DailyYesterdayRow[] } | null
  plan: DailyPlanRow[]
  openTaskTodos: DailyOpenTodosGroup<TodoRow>[]
  todos: TodoRow[]
  upcoming: DailyUpcomingDay<TodoRow>[]
  entries: EntryView[]
}

export function useDaily() {
  return useFetch<DailyResponse>('/api/daily', { key: 'daily' })
}

/** Reload after changes that can affect the daily screen. */
export const DAILY_KEYS = ['daily']
