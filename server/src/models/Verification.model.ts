import mongoose, { Schema, type Document, type Model } from 'mongoose';

export const VERIFICATION_STATUSES = [
  'pending',
  'submitted',
  'needs_more_info',
  'approved',
  'rejected'
] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

export interface IVerificationQuestion {
  id: string;
  prompt: string;
  hint?: string;
}

export interface IVerificationAnswer {
  questionId: string;
  answer: string;
}

export interface IVerificationAssessmentSnapshot {
  assessedAt?: Date;
  alignmentSummary: string;
  matchedCuesCount: number;
  totalQuestions: number;
  recommendation: 'strong_match' | 'partial_match' | 'insufficient';
  note: string;
}

export interface IVerificationAttempt {
  attemptNumber: number;
  submittedAnswers: IVerificationAnswer[];
  aiAssessment?: IVerificationAssessmentSnapshot;
  statusAtTime: VerificationStatus;
  supplementalDetails?: string[];
  additionalCluesAdded?: boolean;
  reviewerNotes?: string;
  submittedAt: Date;
}

export interface IVerification extends Document {
  _id: mongoose.Types.ObjectId;
  matchId: mongoose.Types.ObjectId;
  claimantUserId: mongoose.Types.ObjectId;
  questions: IVerificationQuestion[];
  submittedAnswers: IVerificationAnswer[];
  privateReferenceCues?: string[];
  aiAssessment?: IVerificationAssessmentSnapshot;
  attemptCount: number;
  maxAttempts: number;
  attemptHistory: IVerificationAttempt[];
  verificationStatus: VerificationStatus;
  reviewerUserId?: mongoose.Types.ObjectId;
  reviewerNotes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const questionSchema = new Schema<IVerificationQuestion>(
  {
    id: { type: String, required: true, maxlength: 64 },
    prompt: { type: String, required: true, maxlength: 500 },
    hint: { type: String, maxlength: 250 }
  },
  { _id: false }
);

const answerSchema = new Schema<IVerificationAnswer>(
  {
    questionId: { type: String, required: true, maxlength: 64 },
    answer: { type: String, required: true, maxlength: 1000 }
  },
  { _id: false }
);

const aiAssessmentSchema = new Schema<IVerificationAssessmentSnapshot>(
  {
    assessedAt: Date,
    alignmentSummary: String,
    matchedCuesCount: Number,
    totalQuestions: Number,
    recommendation: { type: String, enum: ['strong_match', 'partial_match', 'insufficient'] },
    note: String
  },
  { _id: false }
);

const attemptHistorySchema = new Schema<IVerificationAttempt>(
  {
    attemptNumber: { type: Number, required: true, min: 1 },
    submittedAnswers: { type: [answerSchema], default: [] },
    aiAssessment: { type: aiAssessmentSchema, required: false },
    statusAtTime: { type: String, enum: VERIFICATION_STATUSES, required: true },
    supplementalDetails: { type: [String], default: [] },
    additionalCluesAdded: { type: Boolean, default: false },
    reviewerNotes: { type: String, trim: true, maxlength: 1000 },
    submittedAt: { type: Date, required: true, default: Date.now }
  },
  { _id: false }
);

const verificationSchema = new Schema<IVerification>(
  {
    matchId: { type: Schema.Types.ObjectId, ref: 'Match', required: true },
    claimantUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    questions: { type: [questionSchema], required: true, default: [] },
    submittedAnswers: { type: [answerSchema], default: [] },
    privateReferenceCues: { type: [String], default: [], select: false },
    aiAssessment: { type: aiAssessmentSchema, required: false },
    attemptCount: { type: Number, default: 0, min: 0 },
    maxAttempts: { type: Number, default: 3, min: 1, max: 5 },
    attemptHistory: { type: [attemptHistorySchema], default: [] },
    verificationStatus: {
      type: String,
      enum: VERIFICATION_STATUSES,
      default: 'pending',
      index: true
    },
    reviewerUserId: { type: Schema.Types.ObjectId, ref: 'User' },
    reviewerNotes: { type: String, trim: true, maxlength: 1000 }
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret: Record<string, unknown>) {
        delete ret.privateReferenceCues;
        delete ret.__v;
        return ret;
      }
    }
  }
);

verificationSchema.index({ matchId: 1, claimantUserId: 1 });

export const VerificationModel: Model<IVerification> =
  mongoose.models.Verification ??
  mongoose.model<IVerification>('Verification', verificationSchema);
