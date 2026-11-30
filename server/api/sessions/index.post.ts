import { connectDB } from '~/server/utils/db'
import { Session } from '~/server/models/Session'

export default defineEventHandler(async (event) => {
  await connectDB()
  const body = await readBody(event)

  if (!body?.date || body.courtPrice == null || body.shuttlecockPrice == null) {
    throw createError({
      statusCode: 400,
      statusMessage: 'date, courtPrice, and shuttlecockPrice are required.',
    })
  }

  const session = await Session.create({
    date: body.date,
    courtPrice: Number(body.courtPrice),
    shuttlecockPrice: Number(body.shuttlecockPrice),
    bankInfo: body.bankInfo || 'Tf ke 764xxx2880 (bca) a/n Handi Luther Subroto',
    groups: body.groups,
  })

  setResponseStatus(event, 201)
  return session
})
