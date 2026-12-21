import { and, asc, eq, gte, inArray, isNotNull, isNull, lte } from 'drizzle-orm'
import { task, block, account, template, taskStep, taskLogEntry, todo, note, calendarEvent, calendarException } from '../../db/schema'
import { db } from '../../db/client'
import { blockWithDisplay } from '../../utils/blockView'
import { todoWithReference } from '../../utils/todos'
import { buildYesterday, buildTodayPlan, openStepsByPlan, dueTodos, lastWorkday, upcomingDays, buildUpcoming } from '#shared/utils/daily'
import { addDays, isoToBerlinDay, today as todayDate } from '#shared/utils/time'

const LAST_WORKDAY_LOOKBACK_DAYS = 31

export default defineEventHandler(async () => {
  const today = todayDate()
  const settings = await loadSettings()
  await refreshCalendarIfStale(settings)

  const upcomingWindow = upcomingDays(today, settings)
  const lastUpcomingDay = upcomingWindow[upcomingWindow.length - 1] ?? today

  const days = await loadDayEntries(addDays(today, -LAST_WORKDAY_LOOKBACK_DAYS), lastUpcomingDay)
  const yesterday = lastWorkday(today, days, settings)

  const from = yesterday ?? today
  await materializeTemplates(from, today, settings)
  await materializeCalendar(from, today, settings)

  const blocks = await db.select(blockWithDisplay)
    .from(block)
    .leftJoin(task, eq(task.id, block.taskId))
    .leftJoin(account, eq(account.id, block.accountId))
    .leftJoin(template, eq(template.id, block.templateId))
    .where(and(gte(block.date, from), lte(block.date, today)))
    .orderBy(asc(block.date), asc(block.start))

  const plan = buildTodayPlan(blocks.filter(b => b.date === today))

  let yesterdayResult: { date: string, rows: ReturnType<typeof buildYesterday> } | null = null
  if (yesterday) {
    const windowFrom = `${addDays(yesterday, -1)}T00:00:00.000Z`
    const windowTo = `${addDays(yesterday, 1)}T23:59:59.999Z`

    const [doneSteps, logEntries, closedTasks, allTasks, allAccounts] = await Promise.all([
      db.select({ taskId: taskStep.taskId, text: taskStep.text, doneAt: taskStep.doneAt, comment: taskStep.comment })
        .from(taskStep)
        .where(and(isNotNull(taskStep.doneAt), gte(taskStep.doneAt, windowFrom), lte(taskStep.doneAt, windowTo))),
      db.select({ taskId: taskLogEntry.taskId, text: taskLogEntry.text, createdAt: taskLogEntry.createdAt })
        .from(taskLogEntry)
        .where(and(gte(taskLogEntry.createdAt, windowFrom), lte(taskLogEntry.createdAt, windowTo))),
      db.select({ id: task.id, key: task.key, title: task.title, accountId: task.accountId, closedAt: task.closedAt })
        .from(task)
        .where(and(eq(task.status, 'closed'), isNotNull(task.closedAt), gte(task.closedAt, windowFrom), lte(task.closedAt, windowTo))),
      db.select({ id: task.id, key: task.key, title: task.title, accountId: task.accountId, closedAt: task.closedAt }).from(task),
      db.select({ id: account.id, name: account.name, color: account.color }).from(account),
    ])

    yesterdayResult = {
      date: yesterday,
      rows: buildYesterday({
        date: yesterday,
        blocks: blocks.filter(b => b.date === yesterday).map(b => ({ date: b.date, start: b.start, kind: b.kind, taskId: b.taskId, accountId: b.accountId })),
        steps: doneSteps,
        logEntries,
        closedTasks,
        tasks: allTasks,
        accounts: allAccounts,
      }, isoToBerlinDay),
    }
  }

  const planTaskIds = [...new Set(plan.flatMap(b => (b.taskId !== null ? [b.taskId] : [])))]
  const openStepRows = planTaskIds.length
    ? await db.select({ id: taskStep.id, taskId: taskStep.taskId, text: taskStep.text, doneAt: taskStep.doneAt })
        .from(taskStep)
        .where(and(inArray(taskStep.taskId, planTaskIds), isNull(taskStep.doneAt)))
        .orderBy(asc(taskStep.sortOrder), asc(taskStep.id))
    : []
  const openSteps = openStepsByPlan({ plan, steps: openStepRows })

  const openTodos = await db.select(todoWithReference)
    .from(todo)
    .leftJoin(task, eq(task.id, todo.taskId))
    .leftJoin(account, eq(account.id, todo.accountId))
    .where(isNull(todo.doneAt))
  const todos = dueTodos(openTodos, today)

  const [dailyNote] = await db.select({ id: note.id, title: note.title, content: note.content, updatedAt: note.updatedAt })
    .from(note)
    .where(eq(note.dailyDate, today))

  const [upcomingEvents, exceptions] = await Promise.all([
    upcomingWindow.length
      ? db.select({ date: calendarEvent.date, start: calendarEvent.start, end: calendarEvent.end, title: calendarEvent.title, key: calendarEvent.key })
          .from(calendarEvent)
          .where(and(gte(calendarEvent.date, addDays(today, 1)), lte(calendarEvent.date, lastUpcomingDay)))
      : [],
    db.select({ key: calendarException.key }).from(calendarException),
  ])
  const exceptionKeys = new Set(exceptions.map(e => e.key))
  const upcoming = buildUpcoming({
    today,
    days: upcomingWindow,
    dayEntries: days,
    settings,
    events: upcomingEvents.filter(event => !exceptionKeys.has(event.key)),
    todos: openTodos,
  })

  return {
    today,
    yesterday: yesterdayResult,
    plan,
    openSteps,
    todos,
    upcoming,
    note: dailyNote ?? null,
  }
})
