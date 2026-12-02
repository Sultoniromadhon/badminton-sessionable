import { connectDB } from '~/server/utils/db'
import { Setting } from '~/server/models/Setting'

const DEFAULT_BG = '/images/pb-cra.jpg'

export default defineEventHandler(async () => {
  try {
    await connectDB()
    const doc = await Setting.findOne({ key: 'login_bg' }).lean<{ value?: string }>()
    return { url: doc?.value || DEFAULT_BG }
  } catch {
    return { url: DEFAULT_BG }
  }
})
