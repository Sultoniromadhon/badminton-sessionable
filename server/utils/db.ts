import mongoose from 'mongoose'

let isConnected = false

export async function connectDB(): Promise<typeof mongoose> {
  if (isConnected && mongoose.connection.readyState === 1) {
    return mongoose
  }

  const config = useRuntimeConfig()
  const uri = config.mongodbUri || process.env.MONGODB_URI

  if (!uri) {
    throw new Error('MONGODB_URI is not defined in runtimeConfig.')
  }

  mongoose.set('strictQuery', true)
  await mongoose.connect(uri)
  isConnected = true
  return mongoose
}
