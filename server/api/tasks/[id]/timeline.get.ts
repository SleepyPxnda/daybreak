import { and, eq } from 'drizzle-orm'
import { task, taskLogEntry, todo, note, block } from '../../../db/schema'
import { db } from '../../../db/client'
import { buildTaskTimeline } from '#shared/utils/taskLog'
import { isoToBerlinDay } from '#shared/utils/time'

export default defineEventHandler(async (event) => {
  const id = await idFromRoute(event)
  const [taskRow] = await db.select({ createdAt: task.createdAt, closedAt: task.closedAt, status: task.status }).from(task).where(eq(task.id, id))
  if (!taskRow) notFound('Aufgabe')

  const [logEntries, todos, notes, blocks] = await Promise.all([
    db.select().from(taskLogEntry).where(eq(taskLogEntry.taskId, id)),
    db.select({ id: todo.id, text: todo.text, doneAt: todo.doneAt, comment: todo.comment }).from(todo).where(and(eq(todo.taskId, id), eq(todo.kind, 'reminder'))),
    db.select({ id: note.id, title: note.title, createdAt: note.createdAt }).from(note).where(eq(note.taskId, id)),
    db.select({ date: block.date, start: block.start, end: block.end, kind: block.kind, status: block.status }).from(block).where(eq(block.taskId, id)),
  ])

  return buildTaskTimeline({ logEntries, todos, notes, task: taskRow, blocks }, isoToBerlinDay)
})
