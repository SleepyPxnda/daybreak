import { z } from 'zod'
import type { BlockKind } from './blocks'

export const taskStepTextSchema = z.string().trim().min(1).max(200)
export const taskStepCommentSchema = z.string().trim().max(280).nullable().transform(v => v || null)

export const taskStepCreateSchema = z.object({ text: taskStepTextSchema })

export const taskStepPatchSchema = z.object({
  text: taskStepTextSchema.optional(),
  done: z.boolean().optional(),
  comment: taskStepCommentSchema.optional(),
})

export interface TaskStepBasis {
  doneAt: string | null
}

/** Done/total steps of a task, for the progress shown in task rows. */
export function stepProgress(steps: TaskStepBasis[]): { done: number, total: number } {
  return { done: steps.filter(s => s.doneAt !== null).length, total: steps.length }
}

export interface CurrentTaskBlock {
  start: number
  end: number
  kind: BlockKind
  taskId: number | null
}

/**
 * Task of the "current" work block today: the one containing `nowMinute` (booked or planned),
 * else the latest work block that already ended before now. Break and non-task blocks are ignored.
 */
export function currentTaskId(blocks: CurrentTaskBlock[], nowMinute: number): number | null {
  const workBlocks = blocks.filter((b): b is CurrentTaskBlock & { taskId: number } => b.kind === 'work' && b.taskId !== null)
  const containing = workBlocks.find(b => b.start <= nowMinute && nowMinute < b.end)
  if (containing) return containing.taskId

  const ended = workBlocks.filter(b => b.end <= nowMinute)
  if (!ended.length) return null
  return ended.reduce((latest, b) => (b.end > latest.end ? b : latest)).taskId
}
