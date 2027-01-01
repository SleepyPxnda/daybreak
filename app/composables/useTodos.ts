import { toast } from 'vue-sonner'
import type { QuickInputTodo } from '#shared/utils/quickInput'
import type { TodoHorizon, TodoKind } from '#shared/utils/todos'
import { effectiveHorizon } from '#shared/utils/todos'

/** Todo as returned by GET /api/todos (incl. reference) */
export interface TodoRow {
  id: number
  kind: TodoKind
  horizon: TodoHorizon | null
  text: string
  person: string | null
  followUpDate: string | null
  dueDate: string | null
  taskId: number | null
  accountId: number | null
  sortOrder: number
  doneAt: string | null
  comment: string | null
  createdAt: string
  taskKey: string | null
  taskTitle: string | null
  accountName: string | null
  accountColor: string | null
}

export const TODO_LIST_KEYS = ['todos-open', 'todos-done', 'daily']

export const TODO_KEYS = [...TODO_LIST_KEYS, 'task-todos', 'task-detail', 'task-timeline', 'tasks', 'account-tasks', 'tasks-in-progress']

export function useAddedTodoTaskIds() {
  return useState<number[]>('added-todo-task-ids', () => [])
}

export function todoBodyFromInput(input: QuickInputTodo, taskId: number | null = input.taskId ?? null) {
  return {
    kind: input.todoKind,
    text: input.text,
    person: input.person ?? null,
    ...(taskId === null ? {} : { taskId }),
    ...(input.todoKind === 'waiting_for' ? { followUpDate: input.cutoffDate ?? null } : {}),
    ...(input.todoKind === 'reminder' ? { dueDate: input.cutoffDate ?? null, horizon: input.horizon } : {}),
  }
}

export function useTaskTodos(taskId: Ref<number>) {
  return useFetch('/api/todos', { key: 'task-todos', query: { taskId, status: 'all' }, default: () => [] as TodoRow[] })
}

export function useOpenTodos() {
  const response = useFetch('/api/todos', { key: 'todos-open', default: () => [] as TodoRow[] })
  const byKind = (kind: TodoKind) => computed(() => sortTodos((response.data.value as TodoRow[]).filter(t => t.kind === kind), today()))
  const byHorizon = (horizon: TodoHorizon) => computed(() => sortTodos(
    (response.data.value as TodoRow[]).filter(t => t.kind === 'reminder' && effectiveHorizon(t, today()) === horizon),
    today(),
  ))
  return { ...response, byKind, byHorizon }
}

export async function removeTodo(todo: Pick<TodoRow, 'id' | 'kind'>): Promise<boolean> {
  const deleted = await runAction(() => api<Record<string, unknown>>(`/api/todos/${todo.id}`, { method: 'DELETE' }), TODO_KEYS)
  if (!deleted) return false
  toast.success(todo.kind === 'reminder' ? 'Todo gelöscht' : 'Eintrag gelöscht', {
    action: {
      label: 'Rückgängig',
      onClick: () => runAction(() => api('/api/todos', { method: 'POST', body: deleted }), TODO_KEYS),
    },
  })
  return true
}
