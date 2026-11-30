import { connectDB } from '~/server/utils/db'
import { Session } from '~/server/models/Session'

export default defineEventHandler(async () => {
  await connectDB()
  const sessions = await Session.find().sort({ date: -1, createdAt: -1 }).lean()
  return sessions
})
