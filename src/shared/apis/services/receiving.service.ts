import { apiInstance } from "../core"
import { notifyStockAlertsUpdated } from "@/src/shared/utils/stock-alerts-events"

export type ReceivingModeApi = "receive" | "return"
export type ReceivingPaymentTypeApi = "cash" | "bank" | "credit"

export interface ReceivingNewItemPayload {
  name: string
  upc?: string | null
  categoryFullPath?: string
  baseUnit?: string
  sellingPrice?: number
  needsReview?: boolean
  notes?: string | null
  autoGenerateUpc?: boolean
}

export interface CreateReceivingLineInput {
  itemId?: string | null
  itemUnitId?: string | null
  sourceLineNo?: string | null
  supplierSku?: string | null
  supplierItemName?: string | null
  newItem?: ReceivingNewItemPayload
  unitCost: number
  quantity: number
}

export interface CreateReceivingInput {
  mode: ReceivingModeApi
  supplierId: string
  poNumber?: string
  location?: string
  paymentType: ReceivingPaymentTypeApi
  notes?: string | null
  lines: CreateReceivingLineInput[]
}

export interface ReceivingLineApiRecord {
  id: string
  receivingId: string
  itemId: string | null
  itemUnitId: string | null
  itemName: string
  unitName: string
  sourceLineNo: string | null
  conversionFactor: number
  upc: string | null
  unitCost: number
  quantity: number
  baseQuantity: number
  lineTotal: number
}

export interface ReceivingApiRecord {
  id: string
  poNumber: string
  mode: ReceivingModeApi
  supplierId: string
  supplierName: string | null
  employeeId: string
  employeeName: string | null
  location: string
  paymentType: ReceivingPaymentTypeApi
  notes: string | null
  totalUnits: number
  totalCost: number
  createdAt: string
  lines?: ReceivingLineApiRecord[]
}

export interface ReceivingListResponse {
  data: ReceivingApiRecord[]
  meta: {
    total: number
    page: number
    limit: number
    totalPages: number
  }
}

class ReceivingService {
  listReceivings = async (params: {
    page?: number
    limit?: number
    mode?: ReceivingModeApi
    supplierId?: string
  } = {}): Promise<ReceivingListResponse> => {
    const response = await apiInstance.get<ReceivingListResponse>("/receivings", {
      params,
    })
    return response.data
  }

  createReceiving = async (
    payload: CreateReceivingInput,
  ): Promise<ReceivingApiRecord> => {
    const response = await apiInstance.post<
      { data: ReceivingApiRecord } | ReceivingApiRecord
    >("/receivings", payload)
    notifyStockAlertsUpdated()
    const body = response.data
    if (body && typeof body === "object" && "data" in body && body.data) {
      return body.data
    }
    return body as ReceivingApiRecord
  }
}

export const receivingService = new ReceivingService()
