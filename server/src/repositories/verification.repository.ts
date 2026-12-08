import {
  VerificationModel,
  type IVerification,
  type IVerificationAnswer,
  type IVerificationAttempt,
  type IVerificationQuestion,
  type VerificationStatus
} from '../models/Verification.model.js';

export interface CreateVerificationData {
  matchId: string;
  claimantUserId: string;
  questions: IVerificationQuestion[];
  privateReferenceCues?: string[];
  maxAttempts?: number;
}

export const verificationRepository = {
  async create(data: CreateVerificationData): Promise<IVerification> {
    const doc = new VerificationModel(data);
    return doc.save();
  },

  async findById(id: string, includeReferenceCues = false): Promise<IVerification | null> {
    const q = VerificationModel.findById(id);
    if (includeReferenceCues) {
      q.select('+privateReferenceCues');
    }
    return q.exec();
  },

  async updateAssessment(
    id: string,
    aiAssessment: NonNullable<IVerification['aiAssessment']>,
    nextStatus?: VerificationStatus
  ): Promise<IVerification | null> {
    const existing = await VerificationModel.findById(id).exec();
    if (!existing) return null;

    existing.aiAssessment = aiAssessment;
    if (nextStatus) {
      existing.verificationStatus = nextStatus;
    }
    if (existing.attemptHistory.length > 0) {
      const last = existing.attemptHistory[existing.attemptHistory.length - 1];
      last.aiAssessment = aiAssessment;
      if (nextStatus) {
        last.statusAtTime = nextStatus;
      }
    } else {
      existing.attemptCount = Math.max(1, existing.attemptCount ?? 0);
      existing.attemptHistory.push({
        attemptNumber: existing.attemptCount,
        submittedAnswers: existing.submittedAnswers ?? [],
        aiAssessment,
        statusAtTime: nextStatus ?? existing.verificationStatus,
        submittedAt: new Date()
      });
    }
    return existing.save();
  },

  async findByMatchAndClaimant(matchId: string, claimantUserId: string): Promise<IVerification | null> {
    return VerificationModel.findOne({ matchId, claimantUserId }).exec();
  },

  async listByClaimant(claimantUserId: string): Promise<IVerification[]> {
    return VerificationModel.find({ claimantUserId }).sort({ createdAt: -1 }).exec();
  },

  async submitAnswers(
    id: string,
    submittedAnswers: IVerificationAnswer[]
  ): Promise<IVerification | null> {
    const attempt: IVerificationAttempt = {
      attemptNumber: 1,
      submittedAnswers,
      statusAtTime: 'submitted',
      submittedAt: new Date()
    };
    return VerificationModel.findByIdAndUpdate(
      id,
      {
        $set: {
          submittedAnswers,
          verificationStatus: 'submitted' satisfies VerificationStatus,
          attemptCount: 1
        },
        $push: { attemptHistory: attempt }
      },
      { new: true, runValidators: true }
    ).exec();
  },

  async submitRetryAttempt(
    id: string,
    params: {
      submittedAnswers: IVerificationAnswer[];
      verificationStatus: VerificationStatus;
      aiAssessment?: IVerification['aiAssessment'];
      supplementalDetails?: string[];
      additionalCluesAdded: boolean;
      attemptNumber: number;
    }
  ): Promise<IVerification | null> {
    const attempt: IVerificationAttempt = {
      attemptNumber: params.attemptNumber,
      submittedAnswers: params.submittedAnswers,
      aiAssessment: params.aiAssessment,
      statusAtTime: params.verificationStatus,
      supplementalDetails: params.supplementalDetails ?? [],
      additionalCluesAdded: params.additionalCluesAdded,
      submittedAt: new Date()
    };

    const setPayload: Record<string, unknown> = {
      submittedAnswers: params.submittedAnswers,
      verificationStatus: params.verificationStatus,
      attemptCount: params.attemptNumber
    };
    if (params.aiAssessment) {
      setPayload.aiAssessment = params.aiAssessment;
    }
    return VerificationModel.findOneAndUpdate(
      {
        _id: id,
        verificationStatus: 'needs_more_info',
        attemptCount: params.attemptNumber - 1
      },
      {
        $set: setPayload,
        $push: { attemptHistory: attempt }
      },
      { new: true, runValidators: true }
    ).exec();
  },

  async updateStatus(
    id: string,
    verificationStatus: VerificationStatus,
    reviewerUserId: string,
    reviewerNotes?: string
  ): Promise<IVerification | null> {
    return VerificationModel.findByIdAndUpdate(
      id,
      { $set: { verificationStatus, reviewerUserId, reviewerNotes } },
      { new: true, runValidators: true }
    ).exec();
  }
};
