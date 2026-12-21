import { z } from 'zod'
import { note } from '../../db/schema'
import { db } from '../../db/client'
import { dailyNoteTitle } from '#shared/utils/daily'
import { today } from '#shared/utils/time'

const schema = z.object({ content: noteFields.shape.content })

export default defineEventHandler(async (event) => {
  const { content } = await readValidatedBody(event, schema.parse)
  const date = today()
  const [saved] = await db.insert(note)
    .values({ title: dailyNoteTitle(date), content, kind: 'meeting', dailyDate: date })
    .onConflictDoUpdate({ target: note.dailyDate, set: { content, updatedAt: new Date().toISOString() } })
    .returning()
  return saved!
})
