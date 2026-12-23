

import { apiInstance } from "../core"

export interface DashboardKPISummaryCards {
  totalSales: number
  totalSalesTrend: string
  totalCustomers: number
  totalCustomersTrend: string
  totalItems: number
  newItemsCount: number
  totalItemKits: number
}

export type SalesChartPeriod = "month" | "week"

export interface SalesChartPoint {
  label: string
  sales: number
  orders: number
}

export interface SalesChartSeriesData {
  period: SalesChartPeriod
  totalRevenue: number
  peak: SalesChartPoint
  data: SalesChartPoint[]
}

export interface StockAlertItem {
  id: string
  name: string
  upc: string | null
  categoryFullPath: string
  quantity: number
  lowStockThreshold: number
  imageUrl: string | null
  status: "out_of_stock" | "low_stock"
}

export interface DashboardStockAlerts {
  outOfStockCount: number
  lowStockCount: number
  items: StockAlertItem[]
}

class DashboardService {
  async getDashboardKPISummaryCards(): Promise<DashboardKPISummaryCards> {
    const res = await apiInstance.get("/dashboard/summary")
    return res.data
  }

  async getSalesChartSeriesData(
    period: SalesChartPeriod,
  ): Promise<SalesChartSeriesData> {
    const res = await apiInstance.get("/dashboard/sales-chart", {
      params: { period },
    })
    return res.data
  }

  async getStockAlerts(): Promise<DashboardStockAlerts> {
    const res = await apiInstance.get<DashboardStockAlerts>(
      "/dashboard/stock-alerts",
    )
    return res.data
  }

  async sendStockAlertsToTelegram(): Promise<{
    sent: boolean
    outOfStockCount: number
    lowStockCount: number
    message: string
  }> {
    const res = await apiInstance.post("/dashboard/stock-alerts/telegram")
    return res.data
  }
}

export const dashboardService = new DashboardService()