import mongoose, { Schema, type Document, type Model } from 'mongoose';
import {
  ITEM_CATEGORIES,
  ITEM_REPORT_STATUSES,
  aiReportAnalysisSchema,
  geoPointSchema,
  imageMetadataSchema,
  reportEditHistorySchema,
  type IAiReportAnalysis,
  type IGeoPoint,
  type IImageMetadata,
  type IReportEditEntry,
  type ItemCategory,
  type ItemReportStatus
} from './shared.schemas.js';

export interface ILostItem extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  itemName: string;
  category: ItemCategory;
  description: string;
  dateLost: Date;
  approximateTime?: string;
  location: string;
  coordinates?: IGeoPoint;
  imageUrl?: string;
  imageMetadata?: IImageMetadata;
  distinctiveCharacteristics: string[];
  additionalInfo?: string;
  privateOwnershipClues?: string;
  status: ItemReportStatus;
  aiAnalysis?: IAiReportAnalysis;
  editHistory?: IReportEditEntry[];
  createdAt: Date;
  updatedAt: Date;
}

const lostItemSchema = new Schema<ILostItem>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    itemName: { type: String, required: true, trim: true, minlength: 2, maxlength: 140 },
    category: { type: String, enum: ITEM_CATEGORIES, required: true, index: true },
    description: { type: String, required: true, trim: true, minlength: 10, maxlength: 2000 },
    dateLost: { type: Date, required: true, index: true },
    approximateTime: { type: String, trim: true, maxlength: 60 },
    location: { type: String, required: true, trim: true, minlength: 2, maxlength: 240 },
    coordinates: { type: geoPointSchema, required: false },
    imageUrl: { type: String, trim: true, maxlength: 512 },
    imageMetadata: { type: imageMetadataSchema, required: false },
    distinctiveCharacteristics: {
      type: [String],
      default: [],
      validate: {
        validator: (arr: string[]) => arr.length <= 20,
        message: 'Maximum 20 distinctive characteristics allowed.'
      }
    },
    additionalInfo: { type: String, trim: true, maxlength: 1500 },
    privateOwnershipClues: { type: String, trim: true, maxlength: 1500, select: false },
    status: {
      type: String,
      enum: ITEM_REPORT_STATUSES,
      default: 'open',
      index: true
    },
    aiAnalysis: { type: aiReportAnalysisSchema, required: false },
    editHistory: { type: [reportEditHistorySchema], default: [] }
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret: Record<string, unknown>) {
        delete ret.privateOwnershipClues;
        delete ret.__v;
        return ret;
      }
    }
  }
);

lostItemSchema.index({ category: 1, status: 1, dateLost: -1 });
lostItemSchema.index({ coordinates: '2dsphere' }, { sparse: true });
lostItemSchema.index({
  itemName: 'text',
  description: 'text',
  location: 'text',
  distinctiveCharacteristics: 'text'
});

export const LostItemModel: Model<ILostItem> =
  mongoose.models.LostItem ?? mongoose.model<ILostItem>('LostItem', lostItemSchema);
