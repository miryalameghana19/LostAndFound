import { type FilterQuery } from 'mongoose';
import { MatchModel, type IMatch, type MatchFeedback, type MatchStatus } from '../models/Match.model.js';
import type { PaginatedResult } from './lostItem.repository.js';

export interface MatchListQuery {
  userId: string;
  status?: MatchStatus;
  minScore?: number;
  page: number;
  limit: number;
}

export const matchRepository = {
  async upsertMatch(data: {
    lostItemId: string;
    foundItemId: string;
    lostUserId: string;
    foundUserId: string;
    matchScore: number;
    confidenceLevel: 'high' | 'medium' | 'low';
    matchingMode: 'image_to_image' | 'text_to_text' | 'text_to_image';
    matchingReasons: string[];
    differences: string[];
    missingInformation: string[];
    scoreBreakdown: IMatch['scoreBreakdown'];
    explanation: string;
    workflowId: string;
  }): Promise<IMatch> {
    const doc = await MatchModel.findOneAndUpdate(
      { lostItemId: data.lostItemId, foundItemId: data.foundItemId },
      {
        $set: {
          lostUserId: data.lostUserId,
          foundUserId: data.foundUserId,
          matchScore: data.matchScore,
          confidenceLevel: data.confidenceLevel,
          matchingMode: data.matchingMode,
          matchingReasons: data.matchingReasons,
          differences: data.differences,
          missingInformation: data.missingInformation,
          scoreBreakdown: data.scoreBreakdown,
          explanation: data.explanation,
          workflowId: data.workflowId
        },
        $setOnInsert: {
          matchStatus: 'pending_review'
        }
      },
      { upsert: true, new: true, runValidators: true }
    ).exec();
    return doc!;
  },

  async findById(id: string): Promise<IMatch | null> {
    return MatchModel.findById(id)
      .populate('lostItemId')
      .populate('foundItemId')
      .exec();
  },

  async listForUser(query: MatchListQuery): Promise<PaginatedResult<IMatch>> {
    const filter: FilterQuery<IMatch> = {
      $or: [{ lostUserId: query.userId }, { foundUserId: query.userId }]
    };
    if (query.status) filter.matchStatus = query.status;
    if (typeof query.minScore === 'number') {
      filter.matchScore = { $gte: query.minScore };
    }

    const skip = (query.page - 1) * query.limit;
    const [items, total] = await Promise.all([
      MatchModel.find(filter)
        .populate('lostItemId')
        .populate('foundItemId')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(query.limit)
        .exec(),
      MatchModel.countDocuments(filter).exec()
    ]);

    return {
      items,
      total,
      page: query.page,
      limit: query.limit,
      totalPages: Math.max(1, Math.ceil(total / query.limit))
    };
  },

  async updateFeedback(id: string, feedback: MatchFeedback): Promise<IMatch | null> {
    return MatchModel.findByIdAndUpdate(
      id,
      { $set: { feedback } },
      { new: true, runValidators: true }
    ).exec();
  },

  async updateStatus(id: string, matchStatus: MatchStatus): Promise<IMatch | null> {
    return MatchModel.findByIdAndUpdate(
      id,
      { $set: { matchStatus } },
      { new: true, runValidators: true }
    ).exec();
  },

  async findActiveMatchesForReport(
    reportType: 'lost' | 'found',
    reportId: string
  ): Promise<IMatch[]> {
    const field = reportType === 'lost' ? 'lostItemId' : 'foundItemId';
    return MatchModel.find({
      [field]: reportId,
      matchStatus: { $in: ['pending_review', 'verification_started'] }
    }).exec();
  },

  async invalidateMatchesForReportEdit(
    reportType: 'lost' | 'found',
    reportId: string
  ): Promise<void> {
    const field = reportType === 'lost' ? 'lostItemId' : 'foundItemId';
    await MatchModel.deleteMany({
      [field]: reportId,
      matchStatus: 'pending_review'
    }).exec();

    await MatchModel.updateMany(
      {
        [field]: reportId,
        matchStatus: 'verification_started'
      },
      {
        $set: {
          matchScore: null,
          confidenceLevel: 'low',
          explanation:
            'Matched report details were updated by its owner. A refreshed AI comparison is pending review.'
        }
      }
    ).exec();
  }
};
