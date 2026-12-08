import { Schema } from 'mongoose';

export const ITEM_CATEGORIES = [
  'Electronics',
  'Wallet & Keys',
  'Bags & Luggage',
  'Documents & IDs',
  'Jewelry & Watches',
  'Accessories',
  'Clothing',
  'Pets',
  'Other'
] as const;

export type ItemCategory = (typeof ITEM_CATEGORIES)[number];

export const ITEM_REPORT_STATUSES = [
  'open',
  'potential_match',
  'verification_pending',
  'verified',
  'recovered',
  'closed'
] as const;

export type ItemReportStatus = (typeof ITEM_REPORT_STATUSES)[number];

export interface IGeoPoint {
  type: 'Point';
  coordinates: [number, number]; // [longitude, latitude]
}

export interface IImageMetadata {
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  storageProvider: 'local' | 'gcs';
  storageKey: string;
}

export const geoPointSchema = new Schema<IGeoPoint>(
  {
    type: {
      type: String,
      enum: ['Point'],
      required: true,
      default: 'Point'
    },
    coordinates: {
      type: [Number],
      required: true,
      validate: {
        validator: (coords: number[]) =>
          Array.isArray(coords) &&
          coords.length === 2 &&
          coords[0] >= -180 &&
          coords[0] <= 180 &&
          coords[1] >= -90 &&
          coords[1] <= 90,
        message: 'Coordinates must be [longitude, latitude] within valid bounds.'
      }
    }
  },
  { _id: false }
);

export const imageMetadataSchema = new Schema<IImageMetadata>(
  {
    originalName: { type: String, required: true, maxlength: 255 },
    mimeType: { type: String, required: true, maxlength: 64 },
    sizeBytes: { type: Number, required: true, min: 1 },
    storageProvider: { type: String, enum: ['local', 'gcs'], required: true },
    storageKey: { type: String, required: true, maxlength: 255 }
  },
  { _id: false }
);

export interface IReportEditEntry {
  editedAt: Date;
  editedBy: string;
  changedFields: string[];
  summary: string;
}

export const reportEditHistorySchema = new Schema<IReportEditEntry>(
  {
    editedAt: { type: Date, required: true, default: Date.now },
    editedBy: { type: String, required: true, maxlength: 64 },
    changedFields: { type: [String], default: [] },
    summary: { type: String, required: true, maxlength: 300 }
  },
  { _id: false }
);

export interface IAiReportAnalysis {
  analyzedAt?: Date;
  status: 'pending' | 'completed' | 'skipped' | 'failed';
  source: 'vision_and_text' | 'text_only';
  likelyCategory?: string;
  observedColors: string[];
  shapesAndMaterials: string[];
  brandOrMarkings: string[];
  visibleText: string[];
  distinctiveCharacteristics: string[];
  uncertainOrUnobservableDetails: string[];
  structuredDescription?: string;
  errorMessage?: string;
}

export const aiReportAnalysisSchema = new Schema<IAiReportAnalysis>(
  {
    analyzedAt: { type: Date },
    status: {
      type: String,
      enum: ['pending', 'completed', 'skipped', 'failed'],
      default: 'pending'
    },
    source: {
      type: String,
      enum: ['vision_and_text', 'text_only'],
      default: 'text_only'
    },
    likelyCategory: { type: String, maxlength: 80 },
    observedColors: { type: [String], default: [] },
    shapesAndMaterials: { type: [String], default: [] },
    brandOrMarkings: { type: [String], default: [] },
    visibleText: { type: [String], default: [] },
    distinctiveCharacteristics: { type: [String], default: [] },
    uncertainOrUnobservableDetails: { type: [String], default: [] },
    structuredDescription: { type: String, maxlength: 2000 },
    errorMessage: { type: String, maxlength: 500 }
  },
  { _id: false }
);
