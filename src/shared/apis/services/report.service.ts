import { apiInstance } from "../core"
import type { ReportRange } from "@/src/shared/features/reports/data/report-data"
import type { PaymentMethod } from "@/src/shared/features/sales/data/sale-data"

export interface ReportQueryParams {
  range?: ReportRange
  from?: string
  to?: string
}

export interface ReportSalesParams extends ReportQueryParams {
  page?: number
  limit?: number
}

export interface ReportChartPointApi {
  label: string
  revenue: number | string
  profit: number | string
}

export interface ReportOverviewResponse {
  grossSales: number | string
  netProfit: number | string
  transactions: number
  avgOrderValue?: number | string
  profitMargin?: number | string
  chart: ReportChartPointApi[]
}

export interface ReportSaleRowApi {
  id?: string
  invoiceNo: string
  dateTime: string
  customer?: string | null
  itemsCount: number
  paymentMethod: PaymentMethod
  total: number | string
  profit: number | string
  status: "completed" | "refunded"
}

export interface ReportSalesResponse {
  data: ReportSaleRowApi[]
  meta?: {
    total: number
    page: number
    limit: number
    totalPages: number
  }
}

export interface ReportItemRowApi {
  id?: string
  itemId?: string
  name: string
  category?: string | null
  qtySold: number
  revenue: number | string
  cost: number | string
  profit: number | string
}

export interface ReportPaymentRowApi {
  method?: PaymentMethod
  paymentMethod?: PaymentMethod
  transactions: number
  total: number | string
  share: number | string
}

class ReportService {
  // Get sales & profit overview KPIs and chart
  getSalesProfitOverview = async (
    params: ReportQueryParams = {},
  ): Promise<ReportOverviewResponse> => {
    const res = await apiInstance.get<ReportOverviewResponse>(
      "/reports/overview",
      { params },
    )
    return res.data
  }

  // Get detailed sales rows for the selected date range
  getDetailedSales = async (
    params: ReportSalesParams = {},
  ): Promise<ReportSalesResponse | ReportSaleRowApi[]> => {
    const res = await apiInstance.get<ReportSalesResponse | ReportSaleRowApi[]>(
      "/reports/sales",
      { params },
    )
    return res.data
  }

  // Get aggregated item performance (qty sold, revenue, cost, profit)
  getItemPerformance = async (
    params: ReportQueryParams = {},
  ): Promise<ReportItemRowApi[] | { data: ReportItemRowApi[] }> => {
    const res = await apiInstance.get<
      ReportItemRowApi[] | { data: ReportItemRowApi[] }
    >("/reports/items", { params })
    return res.data
  }

  // Get payment method breakdown (cash, khqr, card)
  getPaymentBreakdown = async (
    params: ReportQueryParams = {},
  ): Promise<ReportPaymentRowApi[] | { data: ReportPaymentRowApi[] }> => {
    const res = await apiInstance.get<
      ReportPaymentRowApi[] | { data: ReportPaymentRowApi[] }
    >("/reports/payments", { params })
    return res.data
  }
}

export const reportService = new ReportService()
