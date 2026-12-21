import type { TaskTimelineDay } from '#shared/utils/taskLog'

export function useTaskTimeline(taskId: Ref<number>) {
  return useFetch(() => `/api/tasks/${taskId.value}/timeline`, { key: 'task-timeline', default: () => [] as TaskTimelineDay[] })
}

export const LOG_KEYS = ['task-timeline', 'daily']
