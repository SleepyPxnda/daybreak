import { z } from 'zod'
import { duration } from '#shared/utils/blocks'
import { accountMonthsRange, summarizeAccountMonths, TOP_ACCOUNT_COUNT } from '#shared/utils/statistics'
import { account } from '../../db/schema'
import { db } from '../../db/client'

const schema = rangeQuerySchema.extend({
  mode: z.enum(['month', 'year', 'custom']),
  includeArchived: z.enum(['true', 'false']).default('true').transform(value => value === 'true'),
})

// Statistics: share of booked work minutes per account, month by month
export default defineEventHandler(async (event) => {
  const { from, to, mode, includeArchived } = await getValidatedQuery(event, schema.parse)

  const months = accountMonthsRange(mode, from, to)
  const first = months[0]
  const last = months[months.length - 1]

  const blocks = first && last ? await loadBookedWork(first.from, last.to) : []
  const accounts = await db.select({ id: account.id, name: account.name, color: account.color, status: account.status }).from(account)

  const minuteBlocks = blocks.map(block => ({ date: block.date, minutes: duration(block), accountId: block.accountId }))

  return summarizeAccountMonths(
    months,
    minuteBlocks,
    accounts.map(entry => ({ id: entry.id, name: entry.name, color: entry.color, archived: entry.status === 'archived' })),
    { includeArchived, topCount: TOP_ACCOUNT_COUNT },
  )
})
