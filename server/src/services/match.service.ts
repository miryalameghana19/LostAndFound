import type { AuthenticatedUser } from '../api/middlewares/auth.middleware.js';
import { calculateDistanceKm, computeProximityScore } from '../integrations/googleMaps.js';
import type { MatchFeedback, MatchStatus } from '../models/Match.model.js';
import { matchRepository } from '../repositories/match.repository.js';
import { AppError } from '../utils/appError.js';
import { assertValidObjectId } from '../utils/assertObjectId.js';

function extractLatLng(item: unknown): { lat: number; lng: number } | null {
  if (!item || typeof item !== 'object') return null;
  const coords = (item as { coordinates?: { coordinates?: number[] } }).coordinates?.coordinates;
  if (!Array.isArray(coords) || coords.length !== 2) return null;
  return { lat: coords[1], lng: coords[0] };
}

function enrichMatchLocationMetrics(match: unknown) {
  const plain =
    match && typeof (match as { toJSON?: () => Record<string, unknown> }).toJSON === 'function'
      ? (match as { toJSON: () => Record<string, unknown> }).toJSON()
      : { ...(match as Record<string, unknown>) };

  // Never leak private ownership clues from either matched report across participants
  if (plain.lostItemId && typeof plain.lostItemId === 'object') {
    delete (plain.lostItemId as Record<string, unknown>).additionalInfo;
  }
  if (plain.foundItemId && typeof plain.foundItemId === 'object') {
    delete (plain.foundItemId as Record<string, unknown>).additionalInfo;
  }

  const lostCoords = extractLatLng(plain.lostItemId);
  const foundCoords = extractLatLng(plain.foundItemId);

  if (lostCoords && foundCoords) {
    const distanceKm = calculateDistanceKm(lostCoords, foundCoords);
    return {
      ...plain,
      distanceKm,
      proximityScore: computeProximityScore(distanceKm)
    };
  }

  return {
    ...plain,
    distanceKm: null,
    proximityScore: null
  };
}

export const matchService = {
  async listMatchesForUser(
    userId: string,
    query: { status?: MatchStatus; minScore?: number; page: number; limit: number }
  ) {
    const result = await matchRepository.listForUser({
      userId,
      status: query.status,
      minScore: query.minScore,
      page: query.page,
      limit: query.limit
    });

    return {
      ...result,
      items: result.items.map(enrichMatchLocationMetrics)
    };
  },

  async getMatchById(id: string, actor: AuthenticatedUser) {
    assertValidObjectId(id, 'match');
    const match = await matchRepository.findById(id);
    if (!match) {
      throw new AppError('Match record not found.', 404, 'MATCH_NOT_FOUND');
    }

    const isParticipant =
      match.lostUserId.toString() === actor.id || match.foundUserId.toString() === actor.id;
    if (!isParticipant && actor.role !== 'admin') {
      throw new AppError('You are not authorized to view this match.', 403, 'FORBIDDEN');
    }

    return enrichMatchLocationMetrics(match);
  },

  async submitFeedback(id: string, actor: AuthenticatedUser, feedback: MatchFeedback) {
    await this.getMatchById(id, actor);
    const updated = await matchRepository.updateFeedback(id, feedback);
    if (!updated) {
      throw new AppError('Match record not found.', 404, 'MATCH_NOT_FOUND');
    }
    return updated;
  }
};
