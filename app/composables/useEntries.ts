import { toast } from 'vue-sonner'
import type { EntryCategory, EntryView } from '#shared/utils/entries'

export const ENTRY_KEYS = ['entries', 'task-timeline', 'daily']

export interface EditableEntry {
  id: number
  text: string
  category: EntryCategory | null
  taskId: number | null
}

export function useEntries(date: Ref<string>) {
  return useFetch<EntryView[]>('/api/entries', { key: 'entries', query: computed(() => ({ date: date.value })), default: () => [] })
}

export async function removeEntry(id: number) {
  const deleted = await runAction(() => api<EditableEntry & { createdAt: string }>(`/api/entries/${id}`, { method: 'DELETE' }), ENTRY_KEYS)
  if (!deleted) return
  const { text, category, taskId, createdAt } = deleted
  toast.success('Eintrag gelöscht', {
    action: {
      label: 'Rückgängig',
      onClick: () => runAction(() => api('/api/entries', { method: 'POST', body: { text, category, taskId, createdAt } }), ENTRY_KEYS),
    },
  })
}
