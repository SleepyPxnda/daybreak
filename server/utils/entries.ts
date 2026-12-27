import { and, eq, getTableColumns, gte, lte } from 'drizzle-orm'
import { account, entry, task } from '../db/schema'
import { db } from '../db/client'
import { entriesOfDay } from '#shared/utils/entries'
import { addDays, isoToBerlinDay } from '#shared/utils/time'
import type { IsoDate } from '#shared/utils/time'

export async function loadEntriesOfDay(date: IsoDate) {
  const rows = await db.select({
    ...getTableColumns(entry),
    taskKey: task.key,
    taskTitle: task.title,
    accountColor: account.color,
  })
    .from(entry)
    .leftJoin(task, eq(task.id, entry.taskId))
    .leftJoin(account, eq(account.id, task.accountId))
    .where(and(gte(entry.createdAt, `${addDays(date, -1)}T00:00:00.000Z`), lte(entry.createdAt, `${addDays(date, 1)}T23:59:59.999Z`)))
  return entriesOfDay(rows, date, isoToBerlinDay)
}

export async function assertEntryTaskExists(taskId: number | null | undefined) {
  if (taskId === null || taskId === undefined) return
  const [existing] = await db.select({ id: task.id }).from(task).where(eq(task.id, taskId))
  if (!existing) notFound('Aufgabe')
}
