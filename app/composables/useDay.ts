import { toast } from 'vue-sonner'
import type { TimelineBlock, CalendarConflict } from '~/utils/timeline'

/** useFetch keys that are reloaded after every block change. */
export const DAY_KEYS = ['day-blocks', 'day-info', 'week-blocks', 'week-days', 'calendar-days', 'vacation', 'next-vacation', 'balance', 'tasks', 'tasks-in-progress', 'today-blocks', 'daily']

/** Blocks (incl. template and calendar materialization), day info and balance for one day. */
export function useDay(date: Ref<string>) {
  const blocksResponse = useFetch('/api/blocks', {
    key: 'day-blocks',
    query: { from: date, to: date },
    default: () => ({ blocks: [] as TimelineBlock[], conflicts: [] as { templateId: number, date: string }[], calendarConflicts: [] as CalendarConflict[] }),
  })
  const dayResponse = useFetch('/api/days', { key: 'day-info', query: { from: date, to: date } })
  const balanceResponse = useFetch('/api/balance', { key: 'balance' })

  return {
    blocks: computed(() => blocksResponse.data.value.blocks as TimelineBlock[]),
    conflicts: computed(() => blocksResponse.data.value.conflicts),
    calendarConflicts: computed(() => blocksResponse.data.value.calendarConflicts),
    info: computed(() => dayResponse.data.value?.[0]),
    balance: balanceResponse.data,
  }
}

export async function removeBlock(id: number): Promise<boolean> {
  const deleted = await runAction(() => api<Record<string, unknown>>(`/api/blocks/${id}`, { method: 'DELETE' }), DAY_KEYS)
  if (!deleted) return false
  toast.success('Block gelöscht', {
    action: {
      label: 'Rückgängig',
      onClick: () => runAction(() => api('/api/blocks/restore', { method: 'POST', body: deleted }), DAY_KEYS),
    },
  })
  return true
}
