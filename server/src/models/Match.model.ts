import mongoose, { Schema, type Document, type Model } from 'mongoose';

export const MATCH_STATUSES = [
  'pending_review',
  'verification_started',
  'verified',
  'dismissed',
  'recovered'
] as const;

export type MatchStatus = (typeof MATCH_STATUSES)[number];
export type MatchFeedback = 'helpful' | 'not_a_match';
export type MatchingMode = 'image_to_image' | 'text_to_text' | 'text_to_image';

export interface IMatch extends Document {
  _id: mongoose.Types.ObjectId;
  lostItemId: mongoose.Types.ObjectId;
  foundItemId: mongoose.Types.ObjectId;
  lostUserId: mongoose.Types.ObjectId;
  foundUserId: mongoose.Types.ObjectId;
  matchScore: number | null;
  confidenceLevel?: 'high' | 'medium' | 'low';
  matchingMode?: MatchingMode;
  matchingReasons: string[];
  differences: string[];
  missingInformation?: string[];
  scoreBreakdown?: {
    semanticScore: number;
    visualScore: number | null;
    characteristicScore: number;
    locationScore: number | null;
    temporalScore: number | null;
  };
  matchStatus: MatchStatus;
  explanation?: string;
  workflowId?: string;
  feedback?: MatchFeedback | null;
  createdAt: Date;
  updatedAt: Date;
}

const matchSchema = new Schema<IMatch>(
  {
    lostItemId: { type: Schema.Types.ObjectId, ref: 'LostItem', required: true, index: true },
    foundItemId: { type: Schema.Types.ObjectId, ref: 'FoundItem', required: true, index: true },
    lostUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    foundUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    matchScore: { type: Number, min: 0, max: 100, default: null },
    confidenceLevel: { type: String, enum: ['high', 'medium', 'low'] },
    matchingMode: { type: String, enum: ['image_to_image', 'text_to_text', 'text_to_image'] },
    matchingReasons: { type: [String], default: [] },
    differences: { type: [String], default: [] },
    missingInformation: { type: [String], default: [] },
    scoreBreakdown: {
      type: {
        semanticScore: Number,
        visualScore: { type: Number, default: null },
        characteristicScore: Number,
        locationScore: { type: Number, default: null },
        temporalScore: { type: Number, default: null }
      },
      _id: false,
      required: false
    },
    matchStatus: {
      type: String,
      enum: MATCH_STATUSES,
      default: 'pending_review',
      index: true
    },
    explanation: { type: String, trim: true, maxlength: 2000 },
    workflowId: { type: String, trim: true, maxlength: 80 },
    feedback: {
      type: String,
      enum: ['helpful', 'not_a_match'],
      default: null
    }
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

matchSchema.index({ lostItemId: 1, foundItemId: 1 }, { unique: true });

export const MatchModel: Model<IMatch> =
  mongoose.models.Match ?? mongoose.model<IMatch>('Match', matchSchema);
