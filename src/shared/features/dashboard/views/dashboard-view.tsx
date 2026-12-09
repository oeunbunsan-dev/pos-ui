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
  const [salesChartByPeriod, setSalesChartByPeriod] = useState<
    Partial<Record<SalesChartPeriod, SalesChartSeriesData>>
  >({})

  useEffect(() => {
    let isCurrentRequest = true

    const fetchDashboardKPISummaryCards = async () => {
      try {
        const summaryResult =
          await dashboardService.getDashboardKPISummaryCards()
        if (isCurrentRequest) {
          setDashboardKPISummaryCards(summaryResult)
        }
      } catch (error) {
        if (isCurrentRequest) {
          console.error("Error fetching dashboard KPI summary cards:", error)
        }
      }
    }

    void fetchDashboardKPISummaryCards()

    return () => {
      isCurrentRequest = false
    }
  }, [])

  const currentSalesChartData = salesChartByPeriod[period] ?? null

  useEffect(() => {
    if (currentSalesChartData) {
      return
    }

    let isCurrentRequest = true

    const fetchSalesChartSeriesData = async () => {
      try {
        const result = await dashboardService.getSalesChartSeriesData(period)
        if (isCurrentRequest) {
          setSalesChartByPeriod((prev) => ({
            ...prev,
            [period]: result,
          }))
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
  }, [period, currentSalesChartData])

  return (
    <>
      <KpiCards kpiCards={dashboardKPISummaryCards} />
      <QuickActions />
      <SalesChartCard
        seriesData={currentSalesChartData}
        period={period}
        onPeriodChange={setPeriod}
      />
    </>
  )
}

export default DashboardView
