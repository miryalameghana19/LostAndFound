import { z } from 'zod';
import { ITEM_CATEGORIES, ITEM_REPORT_STATUSES } from '../../models/shared.schemas.js';

const characteristicsSchema = z.preprocess((val) => {
  if (Array.isArray(val)) return val.map(String).map((s) => s.trim()).filter(Boolean);
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) return parsed.map(String).map((s) => s.trim()).filter(Boolean);
      } catch {
        // Fallback to comma-separated parsing
      }
    }
    return trimmed
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}, z.array(z.string().max(120)).max(20).default([]));

const coordinatesSchema = z.preprocess((val) => {
  if (!val) return undefined;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return undefined;
    try {
      return JSON.parse(trimmed);
    } catch {
      return val;
    }
  }
  return val;
}, z.object({ lat: z.coerce.number().min(-90).max(90), lng: z.coerce.number().min(-180).max(180) }).optional());

export const createLostItemSchema = z.object({
  itemName: z.string().trim().min(2, 'Item name must be at least 2 characters.').max(140),
  category: z.enum(ITEM_CATEGORIES),
  description: z.string().trim().min(10, 'Description must be at least 10 characters.').max(2000),
  dateLost: z.coerce.date({ invalid_type_error: 'Valid dateLost is required.' }),
  approximateTime: z.string().trim().max(60).optional(),
  location: z.string().trim().min(2, 'Location is required.').max(240),
  coordinates: coordinatesSchema,
  distinctiveCharacteristics: characteristicsSchema,
  additionalInfo: z.string().trim().max(1500).optional(),
  privateOwnershipClues: z.string().trim().max(1500).optional()
});

export const createFoundItemSchema = z.object({
  itemName: z.string().trim().min(2, 'Item name must be at least 2 characters.').max(140),
  category: z.enum(ITEM_CATEGORIES),
  description: z.string().trim().min(10, 'Description must be at least 10 characters.').max(2000),
  dateFound: z.coerce.date({ invalid_type_error: 'Valid dateFound is required.' }),
  approximateTime: z.string().trim().max(60).optional(),
  location: z.string().trim().min(2, 'Location is required.').max(240),
  coordinates: coordinatesSchema,
  distinctiveCharacteristics: characteristicsSchema,
  additionalInfo: z.string().trim().max(1500).optional()
});

export const updateLostItemSchema = createLostItemSchema
  .extend({
    status: z.enum(ITEM_REPORT_STATUSES).optional(),
    removeImage: z.preprocess((v) => v === true || v === 'true', z.boolean().optional())
  })
  .partial();

export const updateFoundItemSchema = createFoundItemSchema
  .extend({
    status: z.enum(ITEM_REPORT_STATUSES).optional(),
    removeImage: z.preprocess((v) => v === true || v === 'true', z.boolean().optional())
  })
  .partial();

export const itemListQuerySchema = z.object({
  category: z.enum(ITEM_CATEGORIES).optional(),
  status: z.enum(ITEM_REPORT_STATUSES).optional(),
  search: z.string().trim().max(120).optional(),
  dateFrom: z.coerce.date().optional(),
  dateTo: z.coerce.date().optional(),
  sortBy: z.enum(['date_desc', 'date_asc', 'created_desc']).default('created_desc'),
  mine: z.preprocess((v) => v === true || v === 'true', z.boolean().optional()),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12)
});
