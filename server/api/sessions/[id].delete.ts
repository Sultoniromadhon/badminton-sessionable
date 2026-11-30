import { connectDB } from '~/server/utils/db'
import { Session } from '~/server/models/Session'

export default defineEventHandler(async (event) => {
  await connectDB()
  const id = getRouterParam(event, 'id')

  if (!id) {
    throw createError({ statusCode: 400, statusMessage: 'Session ID is required.' })
  }

  const deleted = await Session.findByIdAndDelete(id).lean()

  if (!deleted) {
    throw createError({ statusCode: 404, statusMessage: 'Session not found.' })
  }

  return { deleted: true, id }
})
