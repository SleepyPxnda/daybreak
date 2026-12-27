import { z } from 'zod'
import { dateSchema } from '#shared/utils/settings'

const schema = z.object({ date: dateSchema })

export default defineEventHandler(async (event) => {
  const { date } = await getValidatedQuery(event, schema.parse)
  return loadEntriesOfDay(date)
})
