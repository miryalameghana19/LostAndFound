import mongoose from 'mongoose';
import type { ValidatedUploadFile } from '../api/middlewares/upload.middleware.js';
import type { AuthenticatedUser } from '../api/middlewares/auth.middleware.js';
import { orchestratorAgent } from '../ai/agents/orchestrator.agent.js';
import { geocodeAddress, isGoogleMapsServerConfigured } from '../integrations/googleMaps.js';
import { getStorageProvider } from '../integrations/storageProvider.js';
import { logger } from '../utils/logger.js';
import type { IFoundItem } from '../models/FoundItem.model.js';
import type { ILostItem } from '../models/LostItem.model.js';
import type { IGeoPoint, IReportEditEntry, ItemCategory, ItemReportStatus } from '../models/shared.schemas.js';
import { foundItemRepository } from '../repositories/foundItem.repository.js';
import { lostItemRepository, type ItemListQuery, type PaginatedResult } from '../repositories/lostItem.repository.js';
import { matchRepository } from '../repositories/match.repository.js';
import { notificationService } from './notification.service.js';
import { AppError } from '../utils/appError.js';
import { assertValidObjectId } from '../utils/assertObjectId.js';

export interface ItemInputPayload {
  itemName: string;
  category: ItemCategory;
  description: string;
  dateLost?: Date;
  dateFound?: Date;
  approximateTime?: string;
  location: string;
  coordinates?: { lat: number; lng: number };
  distinctiveCharacteristics: string[];
  additionalInfo?: string;
  privateOwnershipClues?: string;
  status?: ItemReportStatus;
  removeImage?: boolean;
}

function toGeoPoint(coords?: { lat: number; lng: number }): IGeoPoint | undefined {
  if (!coords) return undefined;
  return {
    type: 'Point',
    coordinates: [coords.lng, coords.lat]
  };
}

async function resolveGeoPointWithFallback(
  location?: string,
  coordinates?: { lat: number; lng: number }
): Promise<IGeoPoint | undefined> {
  if (coordinates) {
    return toGeoPoint(coordinates);
  }
  if (location && isGoogleMapsServerConfigured()) {
    try {
      const geocoded = await geocodeAddress(location);
      return toGeoPoint(geocoded.coordinates);
    } catch {
      return undefined;
    }
  }
  return undefined;
}

function buildEditHistoryEntry(
  actorId: string,
  changedFields: string[]
): IReportEditEntry {
  const safeFields = changedFields.map((field) =>
    field === 'additionalInfo' ? 'privateClues' : field
  );
  return {
    editedAt: new Date(),
    editedBy: actorId,
    changedFields: safeFields,
    summary:
      safeFields.length > 0
        ? `Updated ${safeFields.join(', ')}`
        : 'Report metadata saved'
  };
}

function assertOwnershipOrAdmin(
  ownerId: string,
  actor: AuthenticatedUser,
  resourceLabel: string
): void {
  if (ownerId !== actor.id && actor.role !== 'admin') {
    throw new AppError(
      `You are not authorized to modify this ${resourceLabel}.`,
      403,
      'FORBIDDEN'
    );
  }
}

export const itemReportService = {
  async runPostCreateInvestigation(
    reportType: 'lost' | 'found',
    reportId: string,
    userId: string,
    forceRefresh = false
  ): Promise<{ workflowId: string | null; matchesCreatedCount: number }> {
    if (mongoose.connection.readyState !== 1) {
      return { workflowId: null, matchesCreatedCount: 0 };
    }

    try {
      const result = await orchestratorAgent.runReportInvestigationWorkflow({
        reportType,
        reportId,
        actorUserId: userId,
        forceRefresh
      });
      return {
        workflowId: result.workflow.workflowId,
        matchesCreatedCount: result.matchesCreatedCount
      };
    } catch (error) {
      logger.warn('AI investigation trigger failed without blocking report mutation.', {
        reportType,
        reportId,
        message: error instanceof Error ? error.message : 'Unknown error'
      });
      return { workflowId: null, matchesCreatedCount: 0 };
    }
  },

  async refreshMatchesAfterReportEdit(
    reportType: 'lost' | 'found',
    reportId: string,
    actorUserId: string
  ): Promise<{ refreshed: boolean; notifiedUsersCount: number }> {
    try {
      const activeMatches = await matchRepository.findActiveMatchesForReport(reportType, reportId);
      await matchRepository.invalidateMatchesForReportEdit(reportType, reportId);

      const notifyUserIds = Array.from(
        new Set(
          activeMatches.flatMap((m) => [m.lostUserId.toString(), m.foundUserId.toString()])
        )
      ).filter((uid) => uid !== actorUserId);

      await Promise.all(
        notifyUserIds.map((recipientUserId) =>
          notificationService
            .createAndDispatch({
              recipientUserId,
              type: 'potential_match',
              title: 'Matched Report Updated',
              message:
                'A report linked to one of your candidate matches was updated by its owner. AI matching results are being refreshed.'
            })
            .catch(() => undefined)
        )
      );

      await this.runPostCreateInvestigation(reportType, reportId, actorUserId, true);
      return { refreshed: true, notifiedUsersCount: notifyUserIds.length };
    } catch (error) {
      logger.warn('Match invalidation/refresh skipped during edit.', {
        reportType,
        reportId,
        message: error instanceof Error ? error.message : 'Unknown error'
      });
      return { refreshed: false, notifiedUsersCount: 0 };
    }
  },

  async createLostItem(
    userId: string,
    payload: ItemInputPayload,
    image?: ValidatedUploadFile
  ): Promise<ILostItem> {
    let imageUrl: string | undefined;
    let imageMetadata;

    if (image) {
      const stored = await getStorageProvider().saveImage(image);
      imageUrl = stored.imageUrl;
      imageMetadata = stored.imageMetadata;
    }

    const geoPoint = await resolveGeoPointWithFallback(payload.location, payload.coordinates);

    return lostItemRepository.create({
      userId,
      itemName: payload.itemName,
      category: payload.category,
      description: payload.description,
      dateLost: payload.dateLost!,
      approximateTime: payload.approximateTime,
      location: payload.location,
      coordinates: geoPoint,
      imageUrl,
      imageMetadata,
      distinctiveCharacteristics: payload.distinctiveCharacteristics,
      additionalInfo: payload.additionalInfo,
      privateOwnershipClues: payload.privateOwnershipClues
    });
  },

  async listLostItems(query: ItemListQuery): Promise<PaginatedResult<ILostItem>> {
    return lostItemRepository.list(query);
  },

  async getLostItemById(id: string, includePrivateClues = false): Promise<ILostItem> {
    assertValidObjectId(id, 'lost item');
    const item = await lostItemRepository.findById(id, includePrivateClues);
    if (!item) {
      throw new AppError('Lost item report not found.', 404, 'LOST_ITEM_NOT_FOUND');
    }
    return item;
  },

  async updateLostItem(
    id: string,
    actor: AuthenticatedUser,
    payload: Partial<ItemInputPayload>,
    image?: ValidatedUploadFile
  ): Promise<{ item: ILostItem; materialChange: boolean; changedFields: string[] }> {
    const existing = await this.getLostItemById(id, true);
    assertOwnershipOrAdmin(existing.userId.toString(), actor, 'lost item report');

    const updates: Partial<ILostItem> = {};
    const unsetFields: string[] = [];
    const changedFields: string[] = [];
    let materialChange = false;

    if (payload.itemName !== undefined && payload.itemName !== existing.itemName) {
      updates.itemName = payload.itemName;
      changedFields.push('itemName');
      materialChange = true;
    }
    if (payload.category !== undefined && payload.category !== existing.category) {
      updates.category = payload.category;
      changedFields.push('category');
      materialChange = true;
    }
    if (payload.description !== undefined && payload.description !== existing.description) {
      updates.description = payload.description;
      changedFields.push('description');
      materialChange = true;
    }
    if (payload.dateLost !== undefined) {
      updates.dateLost = payload.dateLost;
      changedFields.push('dateLost');
      materialChange = true;
    }
    if (payload.approximateTime !== undefined && payload.approximateTime !== existing.approximateTime) {
      updates.approximateTime = payload.approximateTime;
      changedFields.push('approximateTime');
    }
    if (payload.location !== undefined && payload.location !== existing.location) {
      updates.location = payload.location;
      changedFields.push('location');
      materialChange = true;
      if (!payload.coordinates) {
        const geocoded = await resolveGeoPointWithFallback(payload.location, undefined);
        if (geocoded) updates.coordinates = geocoded;
      }
    }
    if (payload.coordinates !== undefined) {
      updates.coordinates = toGeoPoint(payload.coordinates);
      changedFields.push('coordinates');
      materialChange = true;
    }
    if (payload.distinctiveCharacteristics !== undefined) {
      updates.distinctiveCharacteristics = payload.distinctiveCharacteristics;
      changedFields.push('distinctiveCharacteristics');
      materialChange = true;
    }
    if (payload.additionalInfo !== undefined) {
      updates.additionalInfo = payload.additionalInfo;
      changedFields.push('additionalInfo');
    }
    if (
      payload.privateOwnershipClues !== undefined &&
      payload.privateOwnershipClues !== existing.privateOwnershipClues
    ) {
      updates.privateOwnershipClues = payload.privateOwnershipClues;
      changedFields.push('privateOwnershipClues');
    }
    if (payload.status !== undefined && payload.status !== existing.status) {
      updates.status = payload.status;
      changedFields.push('status');
    }

    const storage = getStorageProvider();
    if (image) {
      if (existing.imageMetadata?.storageKey) {
        await storage.deleteImage(existing.imageMetadata.storageKey);
      }
      const stored = await storage.saveImage(image);
      updates.imageUrl = stored.imageUrl;
      updates.imageMetadata = stored.imageMetadata;
      changedFields.push('photo');
      materialChange = true;
    } else if (payload.removeImage) {
      if (existing.imageMetadata?.storageKey) {
        await storage.deleteImage(existing.imageMetadata.storageKey);
      }
      unsetFields.push('imageUrl', 'imageMetadata');
      changedFields.push('photoRemoved');
      materialChange = true;
    }

    if (materialChange) {
      unsetFields.push('aiAnalysis');
    }

    if (changedFields.length > 0) {
      updates.editHistory = [
        ...(existing.editHistory ?? []),
        buildEditHistoryEntry(actor.id, changedFields)
      ];
    }

    const updated = await lostItemRepository.updateById(id, updates, unsetFields);
    if (!updated) {
      throw new AppError('Lost item report not found.', 404, 'LOST_ITEM_NOT_FOUND');
    }

    if (materialChange) {
      await this.refreshMatchesAfterReportEdit('lost', id, actor.id);
    }

    return { item: updated, materialChange, changedFields };
  },

  async deleteLostItem(id: string, actor: AuthenticatedUser): Promise<void> {
    const existing = await this.getLostItemById(id);
    assertOwnershipOrAdmin(existing.userId.toString(), actor, 'lost item report');

    if (existing.imageMetadata?.storageKey) {
      await getStorageProvider().deleteImage(existing.imageMetadata.storageKey);
    }
    await lostItemRepository.deleteById(id);
  },

  async createFoundItem(
    userId: string,
    payload: ItemInputPayload,
    image?: ValidatedUploadFile
  ): Promise<IFoundItem> {
    let imageUrl: string | undefined;
    let imageMetadata;

    if (image) {
      const stored = await getStorageProvider().saveImage(image);
      imageUrl = stored.imageUrl;
      imageMetadata = stored.imageMetadata;
    }

    const geoPoint = await resolveGeoPointWithFallback(payload.location, payload.coordinates);

    return foundItemRepository.create({
      userId,
      itemName: payload.itemName,
      category: payload.category,
      description: payload.description,
      dateFound: payload.dateFound!,
      approximateTime: payload.approximateTime,
      location: payload.location,
      coordinates: geoPoint,
      imageUrl,
      imageMetadata,
      distinctiveCharacteristics: payload.distinctiveCharacteristics,
      additionalInfo: payload.additionalInfo
    });
  },

  async listFoundItems(query: ItemListQuery): Promise<PaginatedResult<IFoundItem>> {
    return foundItemRepository.list(query);
  },

  async getFoundItemById(id: string): Promise<IFoundItem> {
    assertValidObjectId(id, 'found item');
    const item = await foundItemRepository.findById(id);
    if (!item) {
      throw new AppError('Found item report not found.', 404, 'FOUND_ITEM_NOT_FOUND');
    }
    return item;
  },

  async updateFoundItem(
    id: string,
    actor: AuthenticatedUser,
    payload: Partial<ItemInputPayload>,
    image?: ValidatedUploadFile
  ): Promise<{ item: IFoundItem; materialChange: boolean; changedFields: string[] }> {
    const existing = await this.getFoundItemById(id);
    assertOwnershipOrAdmin(existing.userId.toString(), actor, 'found item report');

    const updates: Partial<IFoundItem> = {};
    const unsetFields: string[] = [];
    const changedFields: string[] = [];
    let materialChange = false;

    if (payload.itemName !== undefined && payload.itemName !== existing.itemName) {
      updates.itemName = payload.itemName;
      changedFields.push('itemName');
      materialChange = true;
    }
    if (payload.category !== undefined && payload.category !== existing.category) {
      updates.category = payload.category;
      changedFields.push('category');
      materialChange = true;
    }
    if (payload.description !== undefined && payload.description !== existing.description) {
      updates.description = payload.description;
      changedFields.push('description');
      materialChange = true;
    }
    if (payload.dateFound !== undefined) {
      updates.dateFound = payload.dateFound;
      changedFields.push('dateFound');
      materialChange = true;
    }
    if (payload.approximateTime !== undefined && payload.approximateTime !== existing.approximateTime) {
      updates.approximateTime = payload.approximateTime;
      changedFields.push('approximateTime');
    }
    if (payload.location !== undefined && payload.location !== existing.location) {
      updates.location = payload.location;
      changedFields.push('location');
      materialChange = true;
      if (!payload.coordinates) {
        const geocoded = await resolveGeoPointWithFallback(payload.location, undefined);
        if (geocoded) updates.coordinates = geocoded;
      }
    }
    if (payload.coordinates !== undefined) {
      updates.coordinates = toGeoPoint(payload.coordinates);
      changedFields.push('coordinates');
      materialChange = true;
    }
    if (payload.distinctiveCharacteristics !== undefined) {
      updates.distinctiveCharacteristics = payload.distinctiveCharacteristics;
      changedFields.push('distinctiveCharacteristics');
      materialChange = true;
    }
    if (payload.additionalInfo !== undefined) {
      updates.additionalInfo = payload.additionalInfo;
      changedFields.push('additionalInfo');
    }
    if (payload.status !== undefined && payload.status !== existing.status) {
      updates.status = payload.status;
      changedFields.push('status');
    }

    const storage = getStorageProvider();
    if (image) {
      if (existing.imageMetadata?.storageKey) {
        await storage.deleteImage(existing.imageMetadata.storageKey);
      }
      const stored = await storage.saveImage(image);
      updates.imageUrl = stored.imageUrl;
      updates.imageMetadata = stored.imageMetadata;
      changedFields.push('photo');
      materialChange = true;
    } else if (payload.removeImage) {
      if (existing.imageMetadata?.storageKey) {
        await storage.deleteImage(existing.imageMetadata.storageKey);
      }
      unsetFields.push('imageUrl', 'imageMetadata');
      changedFields.push('photoRemoved');
      materialChange = true;
    }

    if (materialChange) {
      unsetFields.push('aiAnalysis');
    }

    if (changedFields.length > 0) {
      updates.editHistory = [
        ...(existing.editHistory ?? []),
        buildEditHistoryEntry(actor.id, changedFields)
      ];
    }

    const updated = await foundItemRepository.updateById(id, updates, unsetFields);
    if (!updated) {
      throw new AppError('Found item report not found.', 404, 'FOUND_ITEM_NOT_FOUND');
    }

    if (materialChange) {
      await this.refreshMatchesAfterReportEdit('found', id, actor.id);
    }

    return { item: updated, materialChange, changedFields };
  },

  async deleteFoundItem(id: string, actor: AuthenticatedUser): Promise<void> {
    const existing = await this.getFoundItemById(id);
    assertOwnershipOrAdmin(existing.userId.toString(), actor, 'found item report');

    if (existing.imageMetadata?.storageKey) {
      await getStorageProvider().deleteImage(existing.imageMetadata.storageKey);
    }
    await foundItemRepository.deleteById(id);
  }
};
