/** Step as returned by GET /api/tasks/:id/steps */
export interface TaskStepRow {
  id: number
  taskId: number
  text: string
  sortOrder: number
  doneAt: string | null
  comment: string | null
  createdAt: string
}

/** useFetch keys reloaded after a step change. */
export const STEP_KEYS = ['task-steps', 'task-detail', 'tasks', 'account-tasks', 'tasks-in-progress']
