import mongoose, { Schema, type Document, type Model } from 'mongoose';

export type DevicePlatform = 'web' | 'android' | 'ios';

export interface IDeviceToken extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  token: string;
  platform: DevicePlatform;
  userAgent?: string;
  lastUsedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const deviceTokenSchema = new Schema<IDeviceToken>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    token: { type: String, required: true, unique: true, trim: true, maxlength: 512 },
    platform: { type: String, enum: ['web', 'android', 'ios'], default: 'web' },
    userAgent: { type: String, trim: true, maxlength: 256 },
    lastUsedAt: { type: Date, default: () => new Date() }
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret: Record<string, unknown>) {
        delete ret.__v;
        return ret;
      }
    }
  }
);

export const DeviceTokenModel: Model<IDeviceToken> =
  mongoose.models.DeviceToken ?? mongoose.model<IDeviceToken>('DeviceToken', deviceTokenSchema);
