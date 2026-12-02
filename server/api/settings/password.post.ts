import { createHash } from 'node:crypto'
import { connectDB } from '~/server/utils/db'
import { Setting } from '~/server/models/Setting'

const DEFAULT_HASH = createHash('sha256').update('pbcra').digest('hex')

export default defineEventHandler(async (event) => {
  const body = await readBody<{ passwordHash?: string }>(event)
  const passwordHash = typeof body?.passwordHash === 'string' ? body.passwordHash.trim() : ''
  if (!passwordHash) {
    return { ok: false }
  }

  await connectDB()
  const doc = await Setting.findOne({ key: 'lock_password_hash' }).lean<{ value?: string }>()
  const storedHash = doc?.value || DEFAULT_HASH

  return { ok: passwordHash === storedHash }
})
