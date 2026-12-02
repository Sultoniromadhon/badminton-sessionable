import { connectDB } from '~/server/utils/db'
import { Setting } from '~/server/models/Setting'

export default defineEventHandler(async (event) => {
  const body = await readBody<{ passwordHash?: string }>(event)
  const passwordHash = typeof body?.passwordHash === 'string' ? body.passwordHash.trim() : ''

  if (!/^[a-f0-9]{64}$/i.test(passwordHash)) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid password hash' })
  }

  await connectDB()
  await Setting.findOneAndUpdate(
    { key: 'lock_password_hash' },
    { $set: { value: passwordHash } },
    { upsert: true, new: true }
  )

  return { ok: true }
})
