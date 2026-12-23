import { apiInstance } from "../core"
import { notifyStockAlertsUpdated } from "@/src/shared/utils/stock-alerts-events"

export type ItemSearchField = "all" | "name" | "upc" | "category"

export type ItemStockStatus =
  | "all"
  | "in_stock"
  | "low_stock"
  | "out_of_stock"
  | "untracked"

export interface ItemListParams {
  search?: string
  field?: ItemSearchField
  category?: string
  stockStatus?: ItemStockStatus
  needsReview?: boolean
  page?: number
  limit?: number
}

export interface ItemUnitApiRecord {
  id: string
  itemId: string
  unitName: string
  conversionFactor: number
  barcode?: string | null
  costPrice: number | string
  sellingPrice: number | string
  isBaseUnit: boolean
  isDefaultSale: boolean
  isDefaultReceive: boolean
}

export interface ItemUnitInput {
  id?: string
  unitName: string
  conversionFactor: number
  barcode?: string | null
  costPrice: number
  sellingPrice: number
  isBaseUnit?: boolean
  isDefaultSale?: boolean
  isDefaultReceive?: boolean
}

export interface ItemApiRecord {
  id: string
  name: string
  upc?: string | null
  categoryFullPath: string
  baseUnit?: string
  costPrice: number | string
  sellingPrice: number | string
  quantity: number | null
  lowStockThreshold?: number
  imageUrl?: string | null
  isKit?: boolean
  needsReview?: boolean
  notes?: string | null
  units?: ItemUnitApiRecord[]
  matchedUnit?: ItemUnitApiRecord | null
}

export interface ItemInput {
  name: string
  upc?: string
  categoryFullPath: string
  baseUnit?: string
  costPrice: number
  sellingPrice: number
  quantity: number | null
  lowStockThreshold?: number
  imageUrl?: string | null
  needsReview?: boolean
  notes?: string | null
  units?: ItemUnitInput[]
}

export type BulkImportMode = "create_only" | "upsert_by_upc" | "upsert_by_name"
export type BulkImportStockMode = "add_stock" | "replace_stock" | "keep_stock"

export interface MatchImportCandidate {
  id: string
  name: string
  upc: string | null
  baseUnit: string
  costPrice: number
  sellingPrice: number
  quantity: number | null
  confidence: number
  costDiff: number
}

export type MatchImportType =
  | "supplier_alias"
  | "exact_upc"
  | "exact_name"
  | "suggested"
  | "none"

export interface MatchImportRowResult {
  rowKey: string
  matchType: MatchImportType
  matchedItem: MatchImportCandidate | null
  suggestions: MatchImportCandidate[]
}

export interface MatchImportResponse {
  matches: MatchImportRowResult[]
}

export interface BulkImportItemRowInput {
  sourceNo?: string | null
  matchedItemId?: string | null
  supplierSku?: string | null
  supplierItemName?: string | null
  name: string
  upc?: string | null
  categoryFullPath?: string
  baseUnit?: string
  costPrice?: number
  sellingPrice?: number
  quantity?: number | null
  lowStockThreshold?: number
  needsReview?: boolean
  notes?: string | null
}

export interface BulkImportItemsInput {
  supplierId?: string | null
  mode?: BulkImportMode
  stockMode?: BulkImportStockMode
  autoGenerateUpc?: boolean
  defaultCategory?: string
  defaultBaseUnit?: string
  items: BulkImportItemRowInput[]
}

export interface BulkImportItemsResponse {
  summary: {
    total: number
    created: number
    updated: number
    skipped: number
    failed: number
  }
  results: Array<{
    index: number
    sourceNo: string | null
    name: string
    status: "created" | "updated" | "skipped" | "failed"
    itemId?: string
    upc?: string | null
    error?: string
  }>
}

export interface ItemListResponse {
  data: ItemApiRecord[]
  meta: {
    total: number
    page: number
    limit: number
    totalPages: number
  }
}

export interface ItemCategoryRecord {
  id: string
  name: string
  fullPath?: string | null
  parentId?: string | null
}

export interface ItemCategoryInput {
  name: string
  parentId?: string | null
}

function normalizeCategoryRecord(
  entry: unknown,
  fallbackIndex = 0,
): ItemCategoryRecord | null {
  if (typeof entry === "string") {
    const trimmed = entry.trim()
    if (!trimmed) return null
    return {
      id: trimmed,
      name: trimmed,
      fullPath: trimmed,
    }
  }

  if (!entry || typeof entry !== "object") {
    return null
  }

  const record = entry as Record<string, unknown>
  const name =
    typeof record.name === "string"
      ? record.name.trim()
      : typeof record.fullPath === "string"
        ? record.fullPath.trim()
        : typeof record.categoryFullPath === "string"
          ? record.categoryFullPath.trim()
          : ""
  const fullPath =
    typeof record.fullPath === "string"
      ? record.fullPath.trim()
      : typeof record.categoryFullPath === "string"
        ? record.categoryFullPath.trim()
        : name

  if (!name && !fullPath) {
    return null
  }

  const id =
    typeof record.id === "string" || typeof record.id === "number"
      ? String(record.id)
      : fullPath || name || `category-${fallbackIndex}`

  return {
    id,
    name: name || fullPath,
    fullPath: fullPath || name,
    parentId:
      typeof record.parentId === "string" || record.parentId === null
        ? record.parentId
        : undefined,
  }
}

function unwrapCategoryList(payload: unknown): ItemCategoryRecord[] {
  const rawList = Array.isArray(payload)
    ? payload
    : payload &&
        typeof payload === "object" &&
        "data" in payload &&
        Array.isArray((payload as { data: unknown }).data)
      ? (payload as { data: unknown[] }).data
      : []

  return rawList
    .map((entry, index) => normalizeCategoryRecord(entry, index))
    .filter((item): item is ItemCategoryRecord => item !== null)
}

function unwrapCategoryRecord(
  payload: unknown,
  fallbackName?: string,
): ItemCategoryRecord {
  const candidate =
    payload &&
    typeof payload === "object" &&
    "data" in payload &&
    (payload as { data: unknown }).data
      ? (payload as { data: unknown }).data
      : payload

  const normalized = normalizeCategoryRecord(candidate)
  if (normalized) {
    return normalized
  }

  if (fallbackName) {
    return {
      id: fallbackName,
      name: fallbackName,
      fullPath: fallbackName,
    }
  }

  throw new Error("Invalid category response from server")
}

export interface GenerateItemUpcResponse {
  upc: string
}

class ItemService {
  listItems = async (
    params: ItemListParams = {},
  ): Promise<ItemListResponse> => {
    const response = await apiInstance.get<ItemListResponse>("/items", {
      params,
    })
    return response.data
  }

  createItem = async (itemData: ItemInput): Promise<ItemApiRecord> => {
    const response = await apiInstance.post<ItemApiRecord>("/items", itemData)
    notifyStockAlertsUpdated()
    return response.data
  }

  getItemById = async (itemId: string): Promise<ItemApiRecord> => {
    const response = await apiInstance.get<ItemApiRecord>(`/items/${itemId}`)
    return response.data
  }

  updateItem = async (
    itemId: string,
    itemData: Partial<ItemInput>,
  ): Promise<ItemApiRecord> => {
    const response = await apiInstance.patch<ItemApiRecord>(
      `/items/${itemId}`,
      itemData,
    )
    notifyStockAlertsUpdated()
    return response.data
  }

  deleteItem = async (itemId: string): Promise<void> => {
    await apiInstance.delete(`/items/${itemId}`)
    notifyStockAlertsUpdated()
  }

  bulkDeleteItems = async (itemIds: string[]): Promise<void> => {
    await apiInstance.post("/items/bulk-delete", { ids: itemIds })
    notifyStockAlertsUpdated()
  }

  matchImportRows = async (payload: {
    supplierId?: string | null
    rows: Array<{
      rowKey: string
      upc?: string | null
      name: string
      costPrice?: number
    }>
  }): Promise<MatchImportResponse> => {
    const response = await apiInstance.post<
      { data: MatchImportResponse } | MatchImportResponse
    >("/items/match-import", payload)
    const body = response.data
    if (body && typeof body === "object" && "data" in body && body.data) {
      return body.data
    }
    return body as MatchImportResponse
  }

  bulkImportItems = async (
    payload: BulkImportItemsInput,
  ): Promise<BulkImportItemsResponse> => {
    const response = await apiInstance.post<
      { data: BulkImportItemsResponse } | BulkImportItemsResponse
    >("/items/bulk-import", payload)
    notifyStockAlertsUpdated()
    const body = response.data
    if (body && typeof body === "object" && "data" in body && body.data) {
      return body.data
    }
    return body as BulkImportItemsResponse
  }

  duplicateItem = async (itemId: string): Promise<ItemApiRecord> => {
    const response = await apiInstance.post<ItemApiRecord>(
      `/items/${itemId}/duplicate`,
    )
    notifyStockAlertsUpdated()
    return response.data
  }

  getItemByUpc = async (upc: string): Promise<ItemApiRecord> => {
    const response = await apiInstance.get<
      ItemApiRecord | { data: ItemApiRecord }
    >(`/items/upc/${encodeURIComponent(upc)}`)
    const payload = response.data
    if ("data" in payload && payload.data && typeof payload.data === "object") {
      return payload.data
    }
    return payload as ItemApiRecord
  }

  generateItemUpc = async (): Promise<GenerateItemUpcResponse> => {
    const response = await apiInstance.post<
      GenerateItemUpcResponse | { data?: { upc?: string } } | string
    >("/items/generate-upc")
    const payload = response.data
    if (typeof payload === "string") {
      return { upc: payload }
    }
    if ("upc" in payload && typeof payload.upc === "string") {
      return { upc: payload.upc }
    }
    if (
      "data" in payload &&
      payload.data &&
      typeof payload.data.upc === "string"
    ) {
      return { upc: payload.data.upc }
    }
    throw new Error("Invalid UPC response from server")
  }

  listItemCategories = async (): Promise<ItemCategoryRecord[]> => {
    const response = await apiInstance.get<unknown>("/categories")
    return unwrapCategoryList(response.data)
  }

  createItemCategory = async (
    categoryData: ItemCategoryInput,
  ): Promise<ItemCategoryRecord> => {
    const payload: Record<string, unknown> = {
      name: categoryData.name.trim(),
    }
    if (categoryData.parentId) {
      payload.parentId = categoryData.parentId
    }
    const response = await apiInstance.post<unknown>("/categories", payload)
    return unwrapCategoryRecord(response.data, categoryData.name.trim())
  }

  getItemCategoryById = async (
    categoryId: string,
  ): Promise<ItemCategoryRecord> => {
    const response = await apiInstance.get<unknown>(
      `/categories/${categoryId}`,
    )
    return unwrapCategoryRecord(response.data)
  }

  updateItemCategory = async (
    categoryId: string,
    categoryData: Partial<ItemCategoryInput>,
  ): Promise<ItemCategoryRecord> => {
    const response = await apiInstance.patch<unknown>(
      `/categories/${categoryId}`,
      categoryData,
    )
    return unwrapCategoryRecord(response.data, categoryData.name?.trim())
  }

  deleteItemCategory = async (categoryId: string): Promise<void> => {
    await apiInstance.delete(`/categories/${categoryId}`)
  }
}

export const itemService = new ItemService()
