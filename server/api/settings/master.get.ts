import { connectDB } from '~/server/utils/db'
import { Setting } from '~/server/models/Setting'

export default defineEventHandler(async () => {
  await connectDB()
  const doc = await Setting.findOne({ key: 'master_roster' }).lean<{ value?: string }>()
  if (!doc?.value) {
    return { groups: null }
  }
  try {
    return { groups: JSON.parse(doc.value) }
  } catch {
    return { groups: null }
  }
})
