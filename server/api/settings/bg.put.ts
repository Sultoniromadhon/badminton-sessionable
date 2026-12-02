import { connectDB } from '~/server/utils/db'
import { Setting } from '~/server/models/Setting'

const DEFAULT_BG = '/images/pb-cra.jpg'
const MAX_DATA_URL_LENGTH = 3 * 1024 * 1024 // ~3MB base64

export default defineEventHandler(async (event) => {
  const body = await readBody<{ dataUrl?: string }>(event)
  const dataUrl = typeof body?.dataUrl === 'string' ? body.dataUrl.trim() : ''

  await connectDB()

  if (!dataUrl) {
    await Setting.deleteOne({ key: 'login_bg' })
    return { url: DEFAULT_BG }
  }

  if (!dataUrl.startsWith('data:image/')) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid image format' })
  }

  if (dataUrl.length > MAX_DATA_URL_LENGTH) {
    throw createError({ statusCode: 413, statusMessage: 'Image is too large (max ~2MB)' })
  }

  await Setting.findOneAndUpdate(
    { key: 'login_bg' },
    { $set: { value: dataUrl } },
    { upsert: true, new: true }
  )

  return { url: dataUrl }
})
