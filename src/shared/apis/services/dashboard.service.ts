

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
}

export const dashboardService = new DashboardService()