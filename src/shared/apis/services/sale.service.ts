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
  heldSaleId?: string | null
  paymentMethod: SalePaymentMethod
  discountPercent?: number
  paid: number
  lines: CreateSaleLineInput[]
}

export interface CreateHeldSaleInput {
  customerId?: string | null
  note?: string | null
  discountPercent?: number
  lines: CreateSaleLineInput[]
}

export interface HeldSaleLineSnapshot {
  itemId: string
  itemUnitId?: string | null
  itemName: string
  unitName: string
  conversionFactor: number
  unitPrice: number
  quantity: number
  discountType?: "percent" | "amount"
  discountValue?: number
}

export interface HydratedHeldSaleLine extends HeldSaleLineSnapshot {
  item: {
    id: string
    name: string
    upc: string
    categoryFullPath: string
    baseUnit: string
    sellingPrice: number
    quantity: number | null
    lowStockThreshold: number
    imageUrl: string | null
    units: Array<{
      id: string
      unitName: string
      conversionFactor: number
      barcode: string | null
      costPrice: number
      sellingPrice: number
      isBaseUnit: boolean
      isDefaultSale: boolean
      isDefaultReceive: boolean
    }>
  }
}

export interface HeldSaleApiRecord {
  id: string
  holdCode: string
  note: string | null
  customerId: string | null
  customerName: string
  customerPhone?: string | null
  customerDebtBalance?: number
  employeeId: string
  employeeName: string | null
  discountPercent: number
  estimatedTotal: number
  itemCount: number
  lines: HeldSaleLineSnapshot[]
  createdAt: string
  updatedAt: string
}

export interface HydratedHeldSaleApiRecord
  extends Omit<HeldSaleApiRecord, "lines"> {
  lines: HydratedHeldSaleLine[]
  warnings: string[]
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

export interface RepaySaleInput {
  amount: number
  paymentMethod?: SalePaymentMethod
  note?: string | null
}

export interface SaleListParams {
  search?: string
  status?: SaleStatus
  debtStatus?: "in_debt" | "paid"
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

  // Record a debt repayment against an invoice
  repaySale = async (
    id: string,
    payload: RepaySaleInput,
  ): Promise<SaleApiRecord> => {
    const res = await apiInstance.post<
      SaleApiRecord | { message?: string; data: SaleApiRecord }
    >(`/sales/${id}/repay`, payload)
    return unwrapSaleRecord(res.data)
  }

  // Pause/hold current cart without deducting stock
  holdSale = async (
    payload: CreateHeldSaleInput,
  ): Promise<HeldSaleApiRecord> => {
    const res = await apiInstance.post<{
      message?: string
      data: HeldSaleApiRecord
    }>("/sales/held", payload)
    return res.data.data
  }

  // List all active paused/held sales
  listHeldSales = async (): Promise<HeldSaleApiRecord[]> => {
    const res = await apiInstance.get<{ data: HeldSaleApiRecord[] }>(
      "/sales/held",
    )
    return Array.isArray(res.data?.data) ? res.data.data : []
  }

  // Get hydrated paused sale with live item prices & units for resuming
  getHeldSaleById = async (id: string): Promise<HydratedHeldSaleApiRecord> => {
    const res = await apiInstance.get<{ data: HydratedHeldSaleApiRecord }>(
      `/sales/held/${id}`,
    )
    return res.data.data
  }

  // Discard a paused sale
  deleteHeldSale = async (id: string): Promise<void> => {
    await apiInstance.delete(`/sales/held/${id}`)
  }
}

export const saleService = new SaleService()
