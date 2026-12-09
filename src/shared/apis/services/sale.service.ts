import { apiInstance } from "../core"

export type SalePaymentMethod = "cash" | "khqr" | "card"
export type SaleStatus = "completed" | "refunded"

export interface CreateSaleLineInput {
  itemId: string
  quantity: number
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
  itemName: string
  unitPrice: number | string
  unitCost?: number | string
  quantity: number
  lineTotal: number | string
  lineProfit?: number | string
}

export interface SaleApiRecord {
  id: string
  invoiceNo: string
  customerId?: string | null
  customerName?: string | null
  employeeId?: string
  paymentMethod: SalePaymentMethod
  subtotal: number | string
  discountPercent: number | string
  discountAmount: number | string
  total: number | string
  khrRate?: number
  totalKhr?: number
  paid: number | string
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

class SaleService {
  // Create a POS sale with atomic stock deduction and receipt
  createSale = async (sale: CreateSaleInput): Promise<SaleApiRecord> => {
    const res = await apiInstance.post<SaleApiRecord>("/sales", sale)
    return res.data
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
    const res = await apiInstance.get<SaleApiRecord>(`/sales/${id}`)
    return res.data
  }

  // Refund a completed sale and restore item stock
  refundSale = async (id: string): Promise<SaleApiRecord> => {
    const res = await apiInstance.post<SaleApiRecord>(`/sales/${id}/refund`)
    return res.data
  }
}

export const saleService = new SaleService()
