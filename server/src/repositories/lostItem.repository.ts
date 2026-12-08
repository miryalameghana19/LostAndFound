import { type FilterQuery } from 'mongoose';
import { LostItemModel, type ILostItem } from '../models/LostItem.model.js';
import type { IGeoPoint, IImageMetadata, ItemCategory, ItemReportStatus } from '../models/shared.schemas.js';

export interface CreateLostItemData {
  userId: string;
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
}

export interface ItemListQuery {
  userId?: string;
  excludeUserId?: string;
  category?: ItemCategory;
  status?: ItemReportStatus;
  statuses?: ItemReportStatus[];
  search?: string;
  dateFrom?: Date;
  dateTo?: Date;
  sortBy?: 'date_desc' | 'date_asc' | 'created_desc';
  page: number;
  limit: number;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export const lostItemRepository = {
  async create(data: CreateLostItemData): Promise<ILostItem> {
    const doc = new LostItemModel(data);
    return doc.save();
  },

  async findById(id: string, includePrivateClues = false): Promise<ILostItem | null> {
    const query = LostItemModel.findById(id);
    if (includePrivateClues) query.select('+privateOwnershipClues');
    return query.exec();
  },

  async list(query: ItemListQuery): Promise<PaginatedResult<ILostItem>> {
    const filter: FilterQuery<ILostItem> = {};
    if (query.userId) filter.userId = query.userId;
    if (query.excludeUserId) filter.userId = { $ne: query.excludeUserId };
    if (query.category) filter.category = query.category;
    if (query.statuses?.length) filter.status = { $in: query.statuses };
    else if (query.status) filter.status = query.status;
    if (query.dateFrom || query.dateTo) {
      filter.dateLost = {};
      if (query.dateFrom) filter.dateLost.$gte = query.dateFrom;
      if (query.dateTo) filter.dateLost.$lte = query.dateTo;
    }
    if (query.search) {
      const regex = new RegExp(query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [
        { itemName: regex },
        { description: regex },
        { location: regex },
        { distinctiveCharacteristics: regex }
      ];
    }

    const sortMap: Record<NonNullable<ItemListQuery['sortBy']>, Record<string, 1 | -1>> = {
      date_desc: { dateLost: -1, createdAt: -1 },
      date_asc: { dateLost: 1, createdAt: 1 },
      created_desc: { createdAt: -1 }
    };
    const sort = sortMap[query.sortBy ?? 'created_desc'];
    const skip = (query.page - 1) * query.limit;

    const [items, total] = await Promise.all([
      LostItemModel.find(filter)
        .sort(sort)
        .skip(skip)
        .limit(query.limit)
        .lean()
        .exec(),
      LostItemModel.countDocuments(filter).exec()
    ]);

    return {
      items: items as unknown as ILostItem[],
      total,
      page: query.page,
      limit: query.limit,
      totalPages: Math.max(1, Math.ceil(total / query.limit))
    };
  },

  async updateById(
    id: string,
    updates: Partial<ILostItem>,
    unsetFields?: string[]
  ): Promise<ILostItem | null> {
    const updateQuery: Record<string, unknown> = { $set: updates };
    if (unsetFields && unsetFields.length > 0) {
      updateQuery.$unset = Object.fromEntries(unsetFields.map((f) => [f, 1]));
    }
    return LostItemModel.findByIdAndUpdate(
      id,
      updateQuery,
      { new: true, runValidators: true }
    )
      .select('+privateOwnershipClues')
      .exec();
  },

  async deleteById(id: string): Promise<ILostItem | null> {
    return LostItemModel.findByIdAndDelete(id).exec();
  }
};
