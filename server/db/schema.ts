import { sql } from 'drizzle-orm'
import { index, integer, primaryKey, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'

// Dates: 'YYYY-MM-DD', times: minutes since midnight, timestamps: ISO strings

const createdAt = () => text('created_at').notNull().default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`)

export const account = sqliteTable('account', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  color: text('color').notNull(),
  aliases: text('aliases', { mode: 'json' }).$type<string[]>().notNull().default(sql`'[]'`),
  status: text('status', { enum: ['active', 'archived'] }).notNull().default('active'),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: createdAt(),
})

export const task = sqliteTable('task', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  accountId: integer('account_id').notNull().references(() => account.id),
  key: text('key').unique(),
  title: text('title').notNull(),
  status: text('status', { enum: ['open', 'closed'] }).notNull().default('open'),
  estimateMin: integer('estimate_min'),
  createdAt: createdAt(),
  closedAt: text('closed_at'),
}, t => [
  index('task_account_status_idx').on(t.accountId, t.status),
])

export const template = sqliteTable('template', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  /** Optional display name, e.g. "Daily" - shown on the generated blocks */
  name: text('name'),
  taskId: integer('task_id').references(() => task.id),
  accountId: integer('account_id').references(() => account.id),
  start: integer('start').notNull(),
  end: integer('end').notNull(),
  weekdays: text('weekdays', { mode: 'json' }).$type<number[]>().notNull(),
  intervalWeeks: integer('interval_weeks').notNull().default(1),
  validFrom: text('valid_from').notNull(),
  validUntil: text('valid_until'),
  active: integer('active', { mode: 'boolean' }).notNull().default(true),
})

export const templateException = sqliteTable('template_exception', {
  templateId: integer('template_id').notNull().references(() => template.id, { onDelete: 'cascade' }),
  date: text('date').notNull(),
}, t => [
  primaryKey({ columns: [t.templateId, t.date] }),
])

export const block = sqliteTable('block', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  date: text('date').notNull(),
  start: integer('start').notNull(),
  end: integer('end').notNull(),
  kind: text('kind', { enum: ['work', 'break'] }).notNull(),
  status: text('status', { enum: ['planned', 'booked'] }).notNull(),
  taskId: integer('task_id').references(() => task.id),
  accountId: integer('account_id').references(() => account.id),
  note: text('note'),
  templateId: integer('template_id').references(() => template.id, { onDelete: 'set null' }),
  calendarKey: text('calendar_key'),
  calendarDetached: integer('calendar_detached', { mode: 'boolean' }).notNull().default(false),
  /** Marks a single occurrence reassigned on its own - later series-wide reassignments do not overwrite it */
  calendarAssignmentOverride: integer('calendar_assignment_override', { mode: 'boolean' }).notNull().default(false),
  createdAt: createdAt(),
}, t => [
  index('block_date_idx').on(t.date),
  index('block_task_idx').on(t.taskId),
  index('block_account_idx').on(t.accountId),
  // SQLite treats NULLs as distinct, so this only applies where the template id is set
  uniqueIndex('block_template_date_uq').on(t.templateId, t.date),
  // SQLite treats NULLs as distinct, so this only applies where the calendar key is set
  uniqueIndex('block_calendar_key_uq').on(t.calendarKey),
])

export const calendarEvent = sqliteTable('calendar_event', {
  /** UID|RECURRENCE-ID, or UID for a non-recurring event */
  key: text('key').primaryKey(),
  date: text('date').notNull(),
  start: integer('start').notNull(),
  end: integer('end').notNull(),
  title: text('title').notNull(),
  fetchedAt: text('fetched_at').notNull(),
}, t => [
  index('calendar_event_date_idx').on(t.date),
])

export const calendarException = sqliteTable('calendar_exception', {
  /** Occurrence deleted in daybreak - not recreated on the next fetch */
  key: text('key').primaryKey(),
})

export const calendarSeriesAssignment = sqliteTable('calendar_series_assignment', {
  /** Event UID - the whole series for a recurring event, the one event for a non-recurring one */
  uid: text('uid').primaryKey(),
  taskId: integer('task_id').references(() => task.id, { onDelete: 'cascade' }),
  accountId: integer('account_id').references(() => account.id, { onDelete: 'cascade' }),
})

export const day = sqliteTable('day', {
  date: text('date').primaryKey(),
  type: text('type', { enum: ['work', 'vacation', 'half_vacation', 'sick', 'flex_day'] }).notNull(),
  targetOverride: integer('target_override'),
  note: text('note'),
  /** Calendar blocker: hint not to take vacation here - independent of the day type, does not change the target */
  blocker: integer('blocker', { mode: 'boolean' }).notNull().default(false),
  /** Work location for payroll (home office / office) - independent of the day type, does not change the target */
  location: text('location', { enum: ['home', 'office'] }),
  /** Vacation confirmed (handover done) - reset as soon as the day type changes */
  confirmed: integer('confirmed', { mode: 'boolean' }).notNull().default(false),
})

/** On a type change via upsert discard the confirmation, otherwise keep it */
export const confirmedOnTypeChange = sql`CASE WHEN ${day.type} = excluded.type THEN ${day.confirmed} ELSE 0 END`

export const todo = sqliteTable('todo', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  kind: text('kind', { enum: ['reminder', 'waiting_for'] }).notNull(),
  horizon: text('horizon', { enum: ['near', 'long'] }),
  text: text('text').notNull(),
  person: text('person'),
  followUpDate: text('follow_up_date'),
  taskId: integer('task_id').references(() => task.id),
  accountId: integer('account_id').references(() => account.id),
  dueDate: text('due_date'),
  sortOrder: integer('sort_order').notNull().default(0),
  doneAt: text('done_at'),
  createdAt: createdAt(),
}, t => [
  index('todo_kind_done_idx').on(t.kind, t.doneAt),
])

export const taskStep = sqliteTable('task_step', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  taskId: integer('task_id').notNull().references(() => task.id, { onDelete: 'cascade' }),
  text: text('text').notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
  doneAt: text('done_at'),
  comment: text('comment'),
  createdAt: createdAt(),
}, t => [
  index('task_step_task_sort_idx').on(t.taskId, t.sortOrder),
])

export const taskLogEntry = sqliteTable('task_log_entry', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  taskId: integer('task_id').notNull().references(() => task.id, { onDelete: 'cascade' }),
  text: text('text').notNull(),
  createdAt: createdAt(),
}, t => [
  index('task_log_entry_task_created_idx').on(t.taskId, t.createdAt),
])

export const note = sqliteTable('note', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  title: text('title').notNull(),
  content: text('content').notNull().default(''),
  kind: text('kind', { enum: ['meeting', 'problem', 'info'] }),
  tags: text('tags', { mode: 'json' }).$type<string[]>().notNull().default(sql`'[]'`),
  taskId: integer('task_id').references(() => task.id),
  accountId: integer('account_id').references(() => account.id),
  pinned: integer('pinned', { mode: 'boolean' }).notNull().default(false),
  /** Day of the daily note this note belongs to - the daily screen finds its note by this, not by title */
  dailyDate: text('daily_date'),
  createdAt: createdAt(),
  updatedAt: text('updated_at').notNull().default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
}, t => [
  index('note_updated_idx').on(t.updatedAt),
  uniqueIndex('note_daily_date_uq').on(t.dailyDate),
])

export const vacationEntitlement = sqliteTable('vacation_entitlement', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  year: integer('year').notNull(),
  kind: text('kind', { enum: ['base', 'extra', 'carryover'] }).notNull(),
  label: text('label').notNull(),
  days: real('days').notNull(),
  validFrom: text('valid_from'),
  validUntil: text('valid_until'),
})

export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value', { mode: 'json' }).notNull(),
})
