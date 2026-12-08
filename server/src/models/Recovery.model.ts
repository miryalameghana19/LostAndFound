import mongoose, { Schema, type Document, type Model } from 'mongoose';

export const RECOVERY_STATUSES = [
  'pending',
  'verification',
  'approved',
  'handover_scheduled',
  'recovered',
  'cancelled'
] as const;

export type RecoveryStatus = (typeof RECOVERY_STATUSES)[number];

export interface IRecovery extends Document {
  _id: mongoose.Types.ObjectId;
  matchId: mongoose.Types.ObjectId;
  lostItemOwnerId: mongoose.Types.ObjectId;
  foundItemReporterId: mongoose.Types.ObjectId;
  recoveryStatus: RecoveryStatus;
  handoverLocation?: string;
  proposedHandoverDate?: Date;
  coordinationNotes?: string;
  ownerConfirmed: boolean;
  finderConfirmed: boolean;
  recoveredAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const recoverySchema = new Schema<IRecovery>(
  {
    matchId: { type: Schema.Types.ObjectId, ref: 'Match', required: true, unique: true },
    lostItemOwnerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    foundItemReporterId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    recoveryStatus: {
      type: String,
      enum: RECOVERY_STATUSES,
      default: 'pending',
      index: true
    },
    handoverLocation: { type: String, trim: true, maxlength: 240 },
    proposedHandoverDate: { type: Date },
    coordinationNotes: { type: String, trim: true, maxlength: 1500 },
    ownerConfirmed: { type: Boolean, default: false },
    finderConfirmed: { type: Boolean, default: false },
    recoveredAt: { type: Date }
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

export const RecoveryModel: Model<IRecovery> =
  mongoose.models.Recovery ?? mongoose.model<IRecovery>('Recovery', recoverySchema);
