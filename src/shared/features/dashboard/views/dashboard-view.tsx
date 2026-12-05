"use client"

import { useEffect, useState } from "react"
import { dashboardService } from "@/src/shared/apis/services/dashboard.service"
import type {
  DashboardKPISummaryCards,
  SalesChartPeriod,
  SalesChartSeriesData,
} from "@/src/shared/apis/services/dashboard.service"
import { KpiCards } from "@/src/shared/features/dashboard/components/kpi-cards"
import { QuickActions } from "@/src/shared/features/dashboard/components/quick-actions"
import { SalesChartCard } from "@/src/shared/features/dashboard/components/sales-chart-card"

export function DashboardView() {
  const [dashboardKPISummaryCards, setDashboardKPISummaryCards] =
    useState<DashboardKPISummaryCards | null>(null)
  const [period, setPeriod] = useState<SalesChartPeriod>("month")
  const [salesChartSeriesData, setSalesChartSeriesData] =
    useState<SalesChartSeriesData | null>(null)

  useEffect(() => {
    const fetchDashboardKPISummaryCards = async () => {
      try {
        const result = await dashboardService.getDashboardKPISummaryCards()
        setDashboardKPISummaryCards(result)
      } catch (error) {
        console.error("Error fetching dashboard KPI summary cards:", error)
      }
    }

    void fetchDashboardKPISummaryCards()
  }, [])

  useEffect(() => {
    let isCurrentRequest = true

    const fetchSalesChartSeriesData = async () => {
      try {
        const result = await dashboardService.getSalesChartSeriesData(period)
        if (isCurrentRequest) {
          setSalesChartSeriesData(result)
        }
      } catch (error) {
        if (isCurrentRequest) {
          console.error("Error fetching sales chart series data:", error)
        }
      }
    }

    void fetchSalesChartSeriesData()

    return () => {
      isCurrentRequest = false
    }
  }, [period])

  return (
    <>
      <KpiCards kpiCards={dashboardKPISummaryCards} />
      <QuickActions />
      <SalesChartCard
        seriesData={salesChartSeriesData}
        period={period}
        onPeriodChange={setPeriod}
      />
    </>
  )
}

export default DashboardView
