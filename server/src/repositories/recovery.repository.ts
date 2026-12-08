import { RecoveryModel, type IRecovery, type RecoveryStatus } from '../models/Recovery.model.js';

export interface CreateRecoveryData {
  matchId: string;
  lostItemOwnerId: string;
  foundItemReporterId: string;
  recoveryStatus?: RecoveryStatus;
  handoverLocation?: string;
  proposedHandoverDate?: Date;
  coordinationNotes?: string;
}

export const recoveryRepository = {
  async create(data: CreateRecoveryData): Promise<IRecovery> {
    const doc = new RecoveryModel(data);
    return doc.save();
  },

  async findById(id: string): Promise<IRecovery | null> {
    return RecoveryModel.findById(id).exec();
  },

  async findByMatchId(matchId: string): Promise<IRecovery | null> {
    return RecoveryModel.findOne({ matchId }).exec();
  },

  async listForUser(userId: string): Promise<IRecovery[]> {
    return RecoveryModel.find({
      $or: [{ lostItemOwnerId: userId }, { foundItemReporterId: userId }]
    })
      .sort({ updatedAt: -1 })
      .exec();
  },

  async updateById(id: string, updates: Partial<IRecovery>): Promise<IRecovery | null> {
    return RecoveryModel.findByIdAndUpdate(
      id,
      { $set: updates },
      { new: true, runValidators: true }
    ).exec();
  }
};
