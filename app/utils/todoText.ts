import { format } from 'date-fns'
import { de } from 'date-fns/locale'
import { cutoffDate } from '#shared/utils/todos'
import { toDate } from '#shared/utils/time'
import type { TodoRow } from '~/composables/useTodos'

export function cutoffDateText(todo: Pick<TodoRow, 'kind' | 'followUpDate' | 'dueDate'>, today: string): string | undefined {
  const day = cutoffDate(todo)
  if (!day) return undefined
  const text = day === today ? 'heute' : format(toDate(day), 'EEE d.M.', { locale: de })
  return todo.kind === 'waiting_for' ? `nachfassen ${text}` : `fällig ${text}`
}
