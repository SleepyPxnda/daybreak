import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { note } from '../../db/schema'
import { db } from '../../db/client'
import { dailyNoteTitle } from '#shared/utils/daily'
import { today } from '#shared/utils/time'

const schema = z.object({ content: noteFields.shape.content })

export default defineEventHandler(async (event) => {
  const { content } = await readValidatedBody(event, schema.parse)
  const date = today()
  const [existing] = await db.select({ id: note.id }).from(note).where(eq(note.dailyDate, date))

  if (existing) {
    const [changed] = await db.update(note).set({ content, updatedAt: new Date().toISOString() }).where(eq(note.id, existing.id)).returning()
    return changed!
  }
  const [created] = await db.insert(note).values({ title: dailyNoteTitle(date), content, kind: 'meeting', dailyDate: date }).returning()
  return created!
})
