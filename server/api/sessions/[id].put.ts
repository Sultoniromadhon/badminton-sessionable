import { connectDB } from '~/server/utils/db'
import { Session } from '~/server/models/Session'

export default defineEventHandler(async (event) => {
  await connectDB()
  const id = getRouterParam(event, 'id')
  const body = await readBody(event)

  if (!id) {
    throw createError({ statusCode: 400, statusMessage: 'Session ID is required.' })
  }

  const updated = await Session.findByIdAndUpdate(
    id,
    {
      $set: {
        date: body.date,
        courtPrice: Number(body.courtPrice),
        shuttlecockPrice: Number(body.shuttlecockPrice),
        bankInfo: body.bankInfo,
        groups: body.groups,
      },
    },
    { new: true, runValidators: true }
  ).lean()

  if (!updated) {
    throw createError({ statusCode: 404, statusMessage: 'Session not found.' })
  }

  return updated
})
