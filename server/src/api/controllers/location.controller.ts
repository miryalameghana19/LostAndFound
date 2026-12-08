import type { Request, Response } from 'express';
import { z } from 'zod';
import { env, isConfiguredValue } from '../../config/env.js';
import {
  calculateDistanceKm,
  fuzzCoordinatesForPrivacy,
  geocodeAddress,
  isGoogleMapsServerConfigured,
  toApproximateLocationLabel
} from '../../integrations/googleMaps.js';
import { foundItemRepository } from '../../repositories/foundItem.repository.js';
import { lostItemRepository } from '../../repositories/lostItem.repository.js';
import { AppError } from '../../utils/appError.js';

export const geocodeQuerySchema = z.object({
  address: z.string().trim().min(2, 'Enter at least 2 characters to search a location.').max(200)
});

export const nearbyQuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  radiusKm: z.coerce.number().min(0.5).max(100).default(25),
  category: z.string().optional()
});

export interface MapMarkerPin {
  id: string;
  reportType: 'lost' | 'found';
  itemName: string;
  category: string;
  approximateLocation: string;
  coordinates: { lat: number; lng: number };
  isOwnReport: boolean;
  distanceKm?: number;
  dateReported: Date;
}

export const locationController = {
  async status(_req: Request, res: Response): Promise<void> {
    res.status(200).json({
      success: true,
      data: {
        mapsServerConfigured: isGoogleMapsServerConfigured(),
        mapsBrowserConfigured: isConfiguredValue(env.VITE_GOOGLE_MAPS_API_KEY)
      }
    });
  },

  async geocode(req: Request, res: Response): Promise<void> {
    const parsed = geocodeQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      throw new AppError(
        parsed.error.issues[0]?.message ?? 'Invalid address query.',
        400,
        'VALIDATION_ERROR'
      );
    }

    const result = await geocodeAddress(parsed.data.address);
    res.status(200).json({ success: true, data: result });
  },

  async nearbyItems(req: Request, res: Response): Promise<void> {
    const parsed = nearbyQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      throw new AppError('Invalid location filter parameters.', 400, 'VALIDATION_ERROR');
    }

    const { lat, lng, radiusKm, category } = parsed.data;
    const center = lat !== undefined && lng !== undefined ? { lat, lng } : null;
    const actorId = req.user!.id;

    const [lostResult, foundResult] = await Promise.all([
      lostItemRepository.list({
        category: category as never,
        status: 'open',
        page: 1,
        limit: 40
      }),
      foundItemRepository.list({
        category: category as never,
        status: 'open',
        page: 1,
        limit: 40
      })
    ]);

    const pins: MapMarkerPin[] = [];

    const pushIfGeo = (
      item: {
        _id: { toString(): string };
        userId: { toString(): string };
        itemName: string;
        category: string;
        location: string;
        coordinates?: { coordinates: [number, number] };
        dateLost?: Date;
        dateFound?: Date;
      },
      reportType: 'lost' | 'found'
    ) => {
      if (!item.coordinates?.coordinates || item.coordinates.coordinates.length !== 2) return;
      const rawCoords = {
        lat: item.coordinates.coordinates[1],
        lng: item.coordinates.coordinates[0]
      };
      const isOwn = item.userId.toString() === actorId;
      const dist = center ? calculateDistanceKm(center, rawCoords) : undefined;
      if (center && dist !== undefined && dist > radiusKm) return;

      // Never expose exact private coordinates or street address of other users
      const exposedCoords = isOwn
        ? rawCoords
        : fuzzCoordinatesForPrivacy(rawCoords, item._id.toString());
      const exposedLabel = isOwn
        ? item.location
        : toApproximateLocationLabel(item.location);

      pins.push({
        id: item._id.toString(),
        reportType,
        itemName: item.itemName,
        category: item.category,
        approximateLocation: exposedLabel,
        coordinates: exposedCoords,
        isOwnReport: isOwn,
        distanceKm: dist,
        dateReported: item.dateLost ?? item.dateFound ?? new Date()
      });
    };

    lostResult.items.forEach((item) => pushIfGeo(item, 'lost'));
    foundResult.items.forEach((item) => pushIfGeo(item, 'found'));

    pins.sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999));

    res.status(200).json({
      success: true,
      data: {
        items: pins,
        privacyNotice:
          'Other users’ locations are shown as approximate neighborhood areas to protect personal privacy.'
      }
    });
  }
};
