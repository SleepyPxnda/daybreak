import type { BlockKind, BlockStatus } from '#shared/utils/blocks'
import { currentTaskId as resolveCurrentTaskId } from '#shared/utils/todos'

export function useCurrentTask() {
  const todayDate = useToday()
  const { data } = useFetch('/api/blocks', {
    key: 'today-blocks',
    query: computed(() => ({ from: todayDate.value, to: todayDate.value })),
    default: () => ({ blocks: [] as { start: number, end: number, kind: BlockKind, status: BlockStatus, taskId: number | null }[] }),
  })
  const currentMinute = useCurrentMinute()
  const todayBlocks = computed(() => data.value.blocks)
  const currentTaskId = computed(() => {
    if (currentMinute.value === undefined || todayDate.value !== today()) return null
    return resolveCurrentTaskId(todayBlocks.value, currentMinute.value)
  })
  return { todayBlocks, currentTaskId }
}
