import { type FilterQuery } from 'mongoose';
import { FoundItemModel, type IFoundItem } from '../models/FoundItem.model.js';
import type { IGeoPoint, IImageMetadata, ItemCategory } from '../models/shared.schemas.js';
import type { ItemListQuery, PaginatedResult } from './lostItem.repository.js';

export interface CreateFoundItemData {
  userId: string;
  itemName: string;
  category: ItemCategory;
  description: string;
  dateFound: Date;
  approximateTime?: string;
  location: string;
  coordinates?: IGeoPoint;
  imageUrl?: string;
  imageMetadata?: IImageMetadata;
  distinctiveCharacteristics: string[];
  additionalInfo?: string;
}

export const foundItemRepository = {
  async create(data: CreateFoundItemData): Promise<IFoundItem> {
    const doc = new FoundItemModel(data);
    return doc.save();
  },

  async findById(id: string): Promise<IFoundItem | null> {
    return FoundItemModel.findById(id).exec();
  },

  async list(query: ItemListQuery): Promise<PaginatedResult<IFoundItem>> {
    const filter: FilterQuery<IFoundItem> = {};
    if (query.userId) filter.userId = query.userId;
    if (query.excludeUserId) filter.userId = { $ne: query.excludeUserId };
    if (query.category) filter.category = query.category;
    if (query.statuses?.length) filter.status = { $in: query.statuses };
    else if (query.status) filter.status = query.status;
    if (query.dateFrom || query.dateTo) {
      filter.dateFound = {};
      if (query.dateFrom) filter.dateFound.$gte = query.dateFrom;
      if (query.dateTo) filter.dateFound.$lte = query.dateTo;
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
      date_desc: { dateFound: -1, createdAt: -1 },
      date_asc: { dateFound: 1, createdAt: 1 },
      created_desc: { createdAt: -1 }
    };
    const sort = sortMap[query.sortBy ?? 'created_desc'];
    const skip = (query.page - 1) * query.limit;

    const [items, total] = await Promise.all([
      FoundItemModel.find(filter).sort(sort).skip(skip).limit(query.limit).lean().exec(),
      FoundItemModel.countDocuments(filter).exec()
    ]);

    return {
      items: items as unknown as IFoundItem[],
      total,
      page: query.page,
      limit: query.limit,
      totalPages: Math.max(1, Math.ceil(total / query.limit))
    };
  },

  async updateById(
    id: string,
    updates: Partial<IFoundItem>,
    unsetFields?: string[]
  ): Promise<IFoundItem | null> {
    const updateQuery: Record<string, unknown> = { $set: updates };
    if (unsetFields && unsetFields.length > 0) {
      updateQuery.$unset = Object.fromEntries(unsetFields.map((f) => [f, 1]));
    }
    return FoundItemModel.findByIdAndUpdate(id, updateQuery, { new: true, runValidators: true }).exec();
  },

  async deleteById(id: string): Promise<IFoundItem | null> {
    return FoundItemModel.findByIdAndDelete(id).exec();
  }
};
