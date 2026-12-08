import { apiRequest } from './apiClient';
import type {
  ItemCategory,
  ItemReport,
  PaginatedResult,
  ReportEditEntry
} from '@/types/domain';

export interface CreateReportInput {
  itemName: string;
  category: ItemCategory;
  description: string;
  date: string;
  approximateTime?: string;
  location: string;
  coordinates?: { lat: number; lng: number };
  distinctiveCharacteristics: string[];
  additionalInfo?: string;
  privateOwnershipClues?: string;
  imageFile?: File | null;
}

export interface UpdateReportInput extends Partial<CreateReportInput> {
  removeImage?: boolean;
}

interface RawServerItem {
  _id: string;
  userId: string;
  itemName: string;
  category: ItemCategory;
  description: string;
  dateLost?: string;
  dateFound?: string;
  approximateTime?: string;
  location: string;
  coordinates?: { type: 'Point'; coordinates: [number, number] };
  imageUrl?: string;
  distinctiveCharacteristics: string[];
  additionalInfo?: string;
  hasPrivateClues?: boolean;
  editHistory?: ReportEditEntry[];
  status: ItemReport['status'];
  createdAt: string;
  updatedAt: string;
}

function normalizeServerItem(raw: RawServerItem, reportType: 'lost' | 'found'): ItemReport {
  return {
    _id: raw._id,
    userId: raw.userId,
    reportType,
    itemName: raw.itemName,
    category: raw.category,
    description: raw.description,
    dateReported: raw.dateLost ?? raw.dateFound ?? raw.createdAt,
    approximateTime: raw.approximateTime,
    location: raw.location,
    coordinates: raw.coordinates,
    imageUrl: raw.imageUrl,
    distinctiveCharacteristics: raw.distinctiveCharacteristics ?? [],
    additionalInfo: raw.additionalInfo,
    hasPrivateClues: raw.hasPrivateClues ?? Boolean(raw.additionalInfo),
    editHistory: raw.editHistory ?? [],
    status: raw.status,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
    isDemo: false
  };
}

function buildReportPayload(input: CreateReportInput, dateField: 'dateLost' | 'dateFound'): FormData | Record<string, unknown> {
  if (input.imageFile) {
    const formData = new FormData();
    formData.append('itemName', input.itemName);
    formData.append('category', input.category);
    formData.append('description', input.description);
    formData.append(dateField, input.date);
    if (input.approximateTime) formData.append('approximateTime', input.approximateTime);
    formData.append('location', input.location);
    if (input.coordinates) {
      formData.append('coordinates', JSON.stringify(input.coordinates));
    }
    formData.append(
      'distinctiveCharacteristics',
      JSON.stringify(input.distinctiveCharacteristics)
    );
    if (input.additionalInfo) formData.append('additionalInfo', input.additionalInfo);
    if (input.privateOwnershipClues) {
      formData.append('privateOwnershipClues', input.privateOwnershipClues);
    }
    formData.append('image', input.imageFile);
    return formData;
  }

  return {
    itemName: input.itemName,
    category: input.category,
    description: input.description,
    [dateField]: input.date,
    approximateTime: input.approximateTime || undefined,
    location: input.location,
    coordinates: input.coordinates,
    distinctiveCharacteristics: input.distinctiveCharacteristics,
    additionalInfo: input.additionalInfo || undefined,
    privateOwnershipClues: input.privateOwnershipClues || undefined
  };
}

export const reportService = {
  async createLostItem(input: CreateReportInput): Promise<ItemReport> {
    const body = buildReportPayload(input, 'dateLost');
    const data = await apiRequest<{
      item: RawServerItem;
      workflowId?: string | null;
      matchesCreatedCount?: number;
    }>('/lost-items', {
      method: 'POST',
      body
    });
    const normalized = normalizeServerItem(data.item, 'lost');
    normalized.workflowId = data.workflowId;
    normalized.matchesCreatedCount = data.matchesCreatedCount;
    return normalized;
  },

  async createFoundItem(input: CreateReportInput): Promise<ItemReport> {
    const body = buildReportPayload(input, 'dateFound');
    const data = await apiRequest<{
      item: RawServerItem;
      workflowId?: string | null;
      matchesCreatedCount?: number;
    }>('/found-items', {
      method: 'POST',
      body
    });
    const normalized = normalizeServerItem(data.item, 'found');
    normalized.workflowId = data.workflowId;
    normalized.matchesCreatedCount = data.matchesCreatedCount;
    return normalized;
  },

  async listLostItems(params: { mine?: boolean; category?: string; search?: string; page?: number; limit?: number } = {}): Promise<PaginatedResult<ItemReport>> {
    const query = new URLSearchParams();
    if (params.mine) query.set('mine', 'true');
    if (params.category) query.set('category', params.category);
    if (params.search) query.set('search', params.search);
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));

    const qs = query.toString();
    const data = await apiRequest<PaginatedResult<RawServerItem>>(
      `/lost-items${qs ? `?${qs}` : ''}`
    );
    return {
      ...data,
      items: data.items.map((item) => normalizeServerItem(item, 'lost'))
    };
  },

  async listFoundItems(params: { mine?: boolean; category?: string; search?: string; page?: number; limit?: number } = {}): Promise<PaginatedResult<ItemReport>> {
    const query = new URLSearchParams();
    if (params.mine) query.set('mine', 'true');
    if (params.category) query.set('category', params.category);
    if (params.search) query.set('search', params.search);
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));

    const qs = query.toString();
    const data = await apiRequest<PaginatedResult<RawServerItem>>(
      `/found-items${qs ? `?${qs}` : ''}`
    );
    return {
      ...data,
      items: data.items.map((item) => normalizeServerItem(item, 'found'))
    };
  },

  async getLostItem(id: string): Promise<ItemReport> {
    const data = await apiRequest<{ item: RawServerItem }>(`/lost-items/${id}`);
    return normalizeServerItem(data.item, 'lost');
  },

  async getFoundItem(id: string): Promise<ItemReport> {
    const data = await apiRequest<{ item: RawServerItem }>(`/found-items/${id}`);
    return normalizeServerItem(data.item, 'found');
  },

  async updateLostItem(
    id: string,
    input: UpdateReportInput
  ): Promise<{ item: ItemReport; materialChange: boolean; changedFields: string[] }> {
    const body = buildUpdatePayload(input, 'dateLost');
    const data = await apiRequest<{
      item: RawServerItem;
      materialChange?: boolean;
      changedFields?: string[];
    }>(`/lost-items/${id}`, {
      method: 'PATCH',
      body
    });
    return {
      item: normalizeServerItem(data.item, 'lost'),
      materialChange: Boolean(data.materialChange),
      changedFields: data.changedFields ?? []
    };
  },

  async updateFoundItem(
    id: string,
    input: UpdateReportInput
  ): Promise<{ item: ItemReport; materialChange: boolean; changedFields: string[] }> {
    const body = buildUpdatePayload(input, 'dateFound');
    const data = await apiRequest<{
      item: RawServerItem;
      materialChange?: boolean;
      changedFields?: string[];
    }>(`/found-items/${id}`, {
      method: 'PATCH',
      body
    });
    return {
      item: normalizeServerItem(data.item, 'found'),
      materialChange: Boolean(data.materialChange),
      changedFields: data.changedFields ?? []
    };
  },

  async deleteLostItem(id: string): Promise<void> {
    await apiRequest(`/lost-items/${id}`, { method: 'DELETE' });
  },

  async deleteFoundItem(id: string): Promise<void> {
    await apiRequest(`/found-items/${id}`, { method: 'DELETE' });
  }
};

function buildUpdatePayload(
  input: UpdateReportInput,
  dateField: 'dateLost' | 'dateFound'
): FormData | Record<string, unknown> {
  if (input.imageFile) {
    const formData = new FormData();
    if (input.itemName !== undefined) formData.append('itemName', input.itemName);
    if (input.category !== undefined) formData.append('category', input.category);
    if (input.description !== undefined) formData.append('description', input.description);
    if (input.date !== undefined) formData.append(dateField, input.date);
    if (input.approximateTime !== undefined) {
      formData.append('approximateTime', input.approximateTime);
    }
    if (input.location !== undefined) formData.append('location', input.location);
    if (input.coordinates) {
      formData.append('coordinates', JSON.stringify(input.coordinates));
    }
    if (input.distinctiveCharacteristics !== undefined) {
      formData.append(
        'distinctiveCharacteristics',
        JSON.stringify(input.distinctiveCharacteristics)
      );
    }
    if (input.additionalInfo !== undefined) {
      formData.append('additionalInfo', input.additionalInfo);
    }
    if (input.privateOwnershipClues !== undefined) {
      formData.append('privateOwnershipClues', input.privateOwnershipClues);
    }
    formData.append('image', input.imageFile);
    return formData;
  }

  const jsonBody: Record<string, unknown> = {};
  if (input.itemName !== undefined) jsonBody.itemName = input.itemName;
  if (input.category !== undefined) jsonBody.category = input.category;
  if (input.description !== undefined) jsonBody.description = input.description;
  if (input.date !== undefined) jsonBody[dateField] = input.date;
  if (input.approximateTime !== undefined) jsonBody.approximateTime = input.approximateTime;
  if (input.location !== undefined) jsonBody.location = input.location;
  if (input.coordinates !== undefined) jsonBody.coordinates = input.coordinates;
  if (input.distinctiveCharacteristics !== undefined) {
    jsonBody.distinctiveCharacteristics = input.distinctiveCharacteristics;
  }
  if (input.additionalInfo !== undefined) jsonBody.additionalInfo = input.additionalInfo;
  if (input.privateOwnershipClues !== undefined) {
    jsonBody.privateOwnershipClues = input.privateOwnershipClues;
  }
  if (input.removeImage) jsonBody.removeImage = true;
  return jsonBody;
}
