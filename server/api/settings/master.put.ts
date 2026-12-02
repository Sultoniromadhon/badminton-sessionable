import { connectDB } from '~/server/utils/db'
import { Setting } from '~/server/models/Setting'

export default defineEventHandler(async (event) => {
  const body = await readBody<{ groups?: unknown }>(event)
  if (!Array.isArray(body?.groups)) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid master groups' })
  }

  await connectDB()
  await Setting.findOneAndUpdate(
    { key: 'master_roster' },
    { $set: { value: JSON.stringify(body.groups) } },
    { upsert: true, new: true }
  )

  return { ok: true }
})
