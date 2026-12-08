import { DeviceTokenModel, type DevicePlatform, type IDeviceToken } from '../models/DeviceToken.model.js';

export const deviceTokenRepository = {
  async upsertToken(
    userId: string,
    token: string,
    platform: DevicePlatform = 'web',
    userAgent?: string
  ): Promise<IDeviceToken> {
    const doc = await DeviceTokenModel.findOneAndUpdate(
      { token },
      {
        $set: {
          userId,
          token,
          platform,
          userAgent,
          lastUsedAt: new Date()
        }
      },
      { upsert: true, new: true, runValidators: true }
    ).exec();
    return doc!;
  },

  async findByUserId(userId: string): Promise<IDeviceToken[]> {
    return DeviceTokenModel.find({ userId }).sort({ lastUsedAt: -1 }).exec();
  },

  async removeToken(userId: string, token: string): Promise<boolean> {
    const res = await DeviceTokenModel.deleteOne({ userId, token }).exec();
    return res.deletedCount > 0;
  },

  async removeInvalidTokens(tokens: string[]): Promise<number> {
    if (tokens.length === 0) return 0;
    const res = await DeviceTokenModel.deleteMany({ token: { $in: tokens } }).exec();
    return res.deletedCount;
  }
};
