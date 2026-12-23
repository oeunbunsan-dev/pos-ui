import { apiInstance } from "../core"
import { notifyStockAlertsUpdated } from "@/src/shared/utils/stock-alerts-events"

export type SalePaymentMethod = "cash" | "khqr" | "card"
export type SaleStatus = "completed" | "refunded"

export interface CreateSaleLineInput {
  itemId: string
  itemUnitId?: string | null
  quantity: number
  discountType?: "percent" | "amount"
  discountValue?: number
}

export interface CreateSaleInput {
  customerId?: string | null
  paymentMethod: SalePaymentMethod
  discountPercent?: number
  paid: number
  lines: CreateSaleLineInput[]
}

export interface SaleLineApiRecord {
  id: string
  saleId?: string
  itemId: string
  itemUnitId?: string | null
  itemName: string
  unitName?: string
  conversionFactor?: number
  unitPrice: number | string
  unitCost?: number | string
  quantity: number
  baseQuantity?: number
  discountType?: "percent" | "amount"
  discountValue?: number | string
  discountAmount?: number | string
  lineTotal: number | string
  lineProfit?: number | string
}

export interface SaleApiRecord {
  id: string
  invoiceNo: string
  customerId?: string | null
  customerName?: string | null
  employeeId?: string
  employeeName?: string | null
  paymentMethod: SalePaymentMethod
  subtotal: number | string
  discountPercent: number | string
  discountAmount: number | string
  total: number | string
  previousDebt?: number | string
  totalDebt?: number | string
  khrRate?: number
  totalKhr?: number
  paid: number | string
  remainingDebt?: number | string
  change: number | string
  status: SaleStatus
  createdAt: string
  lines?: SaleLineApiRecord[]
}

export interface SaleListParams {
  search?: string
  status?: SaleStatus
  paymentMethod?: SalePaymentMethod
  from?: string
  to?: string
  page?: number
  limit?: number
}

export interface SaleListResponse {
  data: SaleApiRecord[]
  meta: {
    total: number
    page: number
    limit: number
    totalPages: number
  }
}

function unwrapSaleRecord(
  payload: SaleApiRecord | { data?: SaleApiRecord },
): SaleApiRecord {
  if (
    payload &&
    typeof payload === "object" &&
    "data" in payload &&
    payload.data &&
    typeof payload.data === "object"
  ) {
    return payload.data
  }
  return payload as SaleApiRecord
}

class SaleService {
  // Create a POS sale with atomic stock deduction and receipt
  createSale = async (sale: CreateSaleInput): Promise<SaleApiRecord> => {
    const res = await apiInstance.post<
      SaleApiRecord | { message?: string; data: SaleApiRecord }
    >("/sales", sale)
    notifyStockAlertsUpdated()
    return unwrapSaleRecord(res.data)
  }

  // List sales with filters and pagination
  listSales = async (
    params: SaleListParams = {},
  ): Promise<SaleListResponse> => {
    const res = await apiInstance.get<SaleListResponse>("/sales", { params })
    return res.data
  }

  // Get full receipt details by sale ID
  getSaleById = async (id: string): Promise<SaleApiRecord> => {
    const res = await apiInstance.get<SaleApiRecord | { data: SaleApiRecord }>(
      `/sales/${id}`,
    )
    return unwrapSaleRecord(res.data)
  }

  // Refund a completed sale and restore item stock
  refundSale = async (id: string): Promise<SaleApiRecord> => {
    const res = await apiInstance.post<
      SaleApiRecord | { message?: string; data: SaleApiRecord }
    >(`/sales/${id}/refund`)
    notifyStockAlertsUpdated()
    return unwrapSaleRecord(res.data)
  }
}

export const saleService = new SaleService()
