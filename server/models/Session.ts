import mongoose, { Schema, type Document, type Model } from 'mongoose'

export type TierName = 'Main Keras' | 'Main Sedang' | 'Perempuan'

export interface IPlayer {
  _id?: string
  name: string
  isPaid: boolean
}

export interface IGroup {
  tier: TierName
  shuttlecocks: number
  players: IPlayer[]
}

export interface ISession extends Document {
  date: string
  courtPrice: number
  shuttlecockPrice: number
  bankInfo: string
  groups: IGroup[]
  createdAt: Date
  updatedAt: Date
}

const PlayerSchema = new Schema<IPlayer>(
  {
    name: {
      type: String,
      required: [true, 'Player name is required'],
      trim: true,
    },
    isPaid: {
      type: Boolean,
      default: false,
    },
  },
  { _id: true }
)

const GroupSchema = new Schema<IGroup>(
  {
    tier: {
      type: String,
      enum: ['Main Keras', 'Main Sedang', 'Perempuan'],
      required: true,
    },
    shuttlecocks: {
      type: Number,
      required: true,
      min: [0, 'Shuttlecocks cannot be negative'],
      default: 0,
    },
    players: {
      type: [PlayerSchema],
      default: [],
    },
  },
  { _id: false }
)

const SessionSchema = new Schema<ISession>(
  {
    date: {
      type: String,
      required: [true, 'Session date is required'],
    },
    courtPrice: {
      type: Number,
      required: [true, 'Court price is required'],
      min: [0, 'Court price cannot be negative'],
    },
    shuttlecockPrice: {
      type: Number,
      required: [true, 'Shuttlecock base price is required'],
      min: [0, 'Shuttlecock price cannot be negative'],
    },
    bankInfo: {
      type: String,
      default: 'Tf ke 764xxx2880 (bca) a/n Handi Luther Subroto',
      trim: true,
    },
    groups: {
      type: [GroupSchema],
      default: [
        { tier: 'Main Keras', shuttlecocks: 0, players: [] },
        { tier: 'Main Sedang', shuttlecocks: 0, players: [] },
        { tier: 'Perempuan', shuttlecocks: 0, players: [] },
      ],
    },
  },
  {
    timestamps: true,
  }
)

export const Session: Model<ISession> =
  mongoose.models.Session || mongoose.model<ISession>('Session', SessionSchema)
