import { apiInstance } from "../core"

export interface SupplierListParams {
  search?: string
  location?: string
  page?: number
  limit?: number
}

export interface SupplierApiRecord {
  id: string
  personId: number
  companyName: string
  contactName?: string | null
  email?: string | null
  phoneNumber?: string | null
  accountNumber?: string | null
  location: string
  address?: string | null
  balance: number | string
}

export interface SupplierInput {
  companyName: string
  contactName?: string
  email?: string
  phoneNumber?: string
  accountNumber?: string
  location: string
  address?: string
  balance?: number
}

export interface SupplierListResponse {
  data: SupplierApiRecord[]
  meta: {
    total: number
    page: number
    limit: number
    totalPages: number
  }
}

export interface SupplierReceivingLine {
  id: string
  itemId: string | null
  itemName: string
  unitName: string
  conversionFactor: number
  upc: string | null
  unitCost: number
  baseUnitCost: number
  quantity: number
  baseQuantity: number
  lineTotal: number
}

export interface SupplierReceivingRecord {
  id: string
  poNumber: string
  mode: "receive" | "return"
  employeeId: string
  employeeName: string | null
  location: string
  paymentType: "cash" | "bank" | "credit"
  notes: string | null
  totalUnits: number
  totalCost: number
  createdAt: string
  lines: SupplierReceivingLine[]
}

export interface SupplierSuppliedItemSummary {
  itemId: string
  itemName: string
  upc: string | null
  baseUnit: string
  lastUnitCost: number
  lastUnitName: string
  lastConversionFactor: number
  lastBaseUnitCost: number
  minBaseUnitCost: number
  maxBaseUnitCost: number
  avgBaseUnitCost: number
  totalBaseQty: number
  orderCount: number
  lastReceivedAt: string
  lastPoNumber: string
  otherSuppliersCount: number
  bestMarketBaseCost: number
  bestSupplierId: string
  bestSupplierName: string
  isBestPrice: boolean
  priceDiff: number
  priceDiffPercent: number
}

export interface SupplierHistoryResponse {
  data: {
    supplier: SupplierApiRecord
    summary: {
      totalOrders: number
      receiveOrders: number
      returnOrders: number
      totalPurchased: number
      totalReturned: number
      netSpent: number
      totalUnitsReceived: number
      distinctItemsCount: number
      lastOrderAt: string | null
    }
    receivings: SupplierReceivingRecord[]
    suppliedItems: SupplierSuppliedItemSummary[]
  }
  meta: {
    total: number
    page: number
    limit: number
    totalPages: number
  }
}

export interface SupplierPriceOffer {
  supplierId: string
  supplierName: string
  location: string
  phoneNumber: string | null
  lastUnitCost: number
  lastUnitName: string
  conversionFactor: number
  lastBaseUnitCost: number
  minBaseUnitCost: number
  maxBaseUnitCost: number
  avgBaseUnitCost: number
  totalBaseQty: number
  orderCount: number
  lastReceivedAt: string
  lastPoNumber: string | null
  isBestPrice: boolean
  diffFromBest: number
  diffFromBestPercent: number
}

export interface ItemPriceComparisonRecord {
  itemId: string
  itemName: string
  upc: string | null
  categoryFullPath: string
  baseUnit: string
  currentCostPrice: number
  sellingPrice: number
  supplierCount: number
  lowestBaseCost: number
  highestBaseCost: number
  priceSpread: number
  priceSpreadPercent: number
  bestSupplierId: string | null
  bestSupplierName: string | null
  offers: SupplierPriceOffer[]
}

export interface SupplierPriceComparisonResponse {
  data: {
    summary: {
      totalTrackedItems: number
      totalComparableItems: number
      avgSavingsPercent: number
    }
    items: ItemPriceComparisonRecord[]
  }
  meta: {
    total: number
    page: number
    limit: number
    totalPages: number
  }
}

class SupplierService {
  // List suppliers with search, location filter, and pagination
  getSuppliers = async (
    params: SupplierListParams = {},
  ): Promise<SupplierListResponse> => {
    const res = await apiInstance.get<SupplierListResponse>("/suppliers", {
      params,
    })
    return res.data
  }

  // Create a new supplier
  createSupplier = async (data: SupplierInput): Promise<SupplierApiRecord> => {
    const res = await apiInstance.post<SupplierApiRecord>("/suppliers", data)
    return res.data
  }

  // Get supplier by id
  getSupplierById = async (id: string): Promise<SupplierApiRecord> => {
    const res = await apiInstance.get<SupplierApiRecord>(`/suppliers/${id}`)
    return res.data
  }

  // Get supplier receiving history & supplied items benchmark
  getSupplierHistory = async (
    id: string,
    params: { page?: number; limit?: number; mode?: "receive" | "return" } = {},
  ): Promise<SupplierHistoryResponse> => {
    const res = await apiInstance.get<SupplierHistoryResponse>(
      `/suppliers/${id}/history`,
      { params },
    )
    return res.data
  }

  // Compare item prices across suppliers
  getPriceComparison = async (
    params: {
      page?: number
      limit?: number
      search?: string
      supplierId?: string
      onlyMultiSupplier?: boolean
    } = {},
  ): Promise<SupplierPriceComparisonResponse> => {
    const res = await apiInstance.get<SupplierPriceComparisonResponse>(
      "/suppliers/price-comparison",
      { params },
    )
    return res.data
  }

  // Update supplier details
  updateSupplier = async (
    id: string,
    data: Partial<SupplierInput>,
  ): Promise<SupplierApiRecord> => {
    const res = await apiInstance.patch<SupplierApiRecord>(
      `/suppliers/${id}`,
      data,
    )
    return res.data
  }

  // Delete a supplier
  deleteSupplier = async (id: string): Promise<void> => {
    await apiInstance.delete(`/suppliers/${id}`)
  }

  // Bulk delete suppliers by IDs
  bulkDeleteSuppliers = async (ids: string[]): Promise<void> => {
    await apiInstance.post("/suppliers/bulk-delete", { ids })
  }
}

export const supplierService = new SupplierService()
