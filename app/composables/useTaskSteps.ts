export interface TaskStepRow {
  id: number
  taskId: number
  text: string
  sortOrder: number
  doneAt: string | null
  comment: string | null
  createdAt: string
}

export function useTaskSteps(taskId: Ref<number>) {
  return useFetch(() => `/api/tasks/${taskId.value}/steps`, { key: 'task-steps', default: () => [] as TaskStepRow[] })
}

export const STEP_KEYS = ['task-steps', 'current-task-steps', 'task-detail', 'tasks', 'account-tasks', 'tasks-in-progress', 'task-timeline', 'daily']
