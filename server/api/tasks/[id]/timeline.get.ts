import { eq } from 'drizzle-orm'
import { task, taskLogEntry, taskStep, note, block } from '../../../db/schema'
import { db } from '../../../db/client'
import { buildTaskTimeline } from '#shared/utils/taskLog'
import { isoToBerlinDay } from '#shared/utils/time'

export default defineEventHandler(async (event) => {
  const id = await idFromRoute(event)
  const [taskRow] = await db.select({ createdAt: task.createdAt, closedAt: task.closedAt, status: task.status }).from(task).where(eq(task.id, id))
  if (!taskRow) notFound('Aufgabe')

  const [logEntries, steps, notes, blocks] = await Promise.all([
    db.select().from(taskLogEntry).where(eq(taskLogEntry.taskId, id)),
    db.select({ id: taskStep.id, text: taskStep.text, doneAt: taskStep.doneAt, comment: taskStep.comment }).from(taskStep).where(eq(taskStep.taskId, id)),
    db.select({ id: note.id, title: note.title, createdAt: note.createdAt }).from(note).where(eq(note.taskId, id)),
    db.select({ date: block.date, start: block.start, end: block.end, kind: block.kind, status: block.status }).from(block).where(eq(block.taskId, id)),
  ])

  return buildTaskTimeline({ logEntries, steps, notes, task: taskRow, blocks }, isoToBerlinDay)
})
