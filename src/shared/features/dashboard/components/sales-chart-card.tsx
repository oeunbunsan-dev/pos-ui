"use client"

import * as React from "react"
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts"

import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import type {
  SalesChartPeriod,
  SalesChartSeriesData,
} from "@/src/shared/apis/services/dashboard.service"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useAppSettings } from "@/src/shared/providers/app-settings-provider"

export function SalesChartCard({
  seriesData,
  period,
  onPeriodChange,
}: {
  seriesData: SalesChartSeriesData | null
  period: SalesChartPeriod
  onPeriodChange: (period: SalesChartPeriod) => void
}) {
  const { t } = useAppSettings()

  const chartConfig = React.useMemo(
    () =>
      ({
        sales: {
          label: t.chart.salesLabel,
          color: "var(--chart-1)",
        },
      }) satisfies ChartConfig,
    [t.chart.salesLabel]
  )

  const currentSeriesData =
    seriesData?.period === period ? seriesData : null
  const data = currentSeriesData?.data ?? []
  const peakPoint = currentSeriesData?.peak

  return (
    <Card className="shadow-xs">
      <CardHeader className="flex flex-col gap-4 border-b pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <CardTitle className="text-base font-semibold tracking-tight">
            {t.chart.title}
          </CardTitle>
          <CardDescription className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
            <span>
              {t.chart.totalRevenue}:{" "}
              <strong className="font-semibold text-foreground tabular-nums">
                {currentSeriesData
                  ? `$${currentSeriesData.totalRevenue.toLocaleString()}`
                  : "—"}
              </strong>
            </span>
            <span className="text-border">•</span>
            <span>
              {period === "month"
                ? `${t.chart.peakDay} ${peakPoint?.label ?? "—"}`
                : `${t.chart.peak} ${peakPoint?.label ?? "—"}`}
              :{" "}
              <strong className="font-semibold text-blue-600 tabular-nums">
                ${peakPoint?.sales.toLocaleString() ?? "—"}
              </strong>
            </span>
          </CardDescription>
        </div>

        <CardAction className="self-start sm:self-center">
          <Tabs
            value={period}
            onValueChange={(value) => {
              if (value === "month" || value === "week") {
                onPeriodChange(value)
              }
            }}
          >
            <TabsList className="h-8 bg-muted/80 p-0.5">
              <TabsTrigger value="month" className="px-3 text-xs">
                {t.chart.month}
              </TabsTrigger>
              <TabsTrigger value="week" className="px-3 text-xs">
                {t.chart.week}
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </CardAction>
      </CardHeader>

      <CardContent className="pt-4">
        <ChartContainer
          config={chartConfig}
          className="aspect-auto h-[320px] w-full"
        >
          <BarChart
            data={data}
            margin={{ top: 10, right: 12, left: 4, bottom: 0 }}
            barCategoryGap="24%"
          >
            <defs>
              <linearGradient id="salesBarGradient" x1="0" y1="0" x2="0" y2="1">
                <stop
                  offset="0%"
                  stopColor="var(--color-sales)"
                  stopOpacity={0.95}
                />
                <stop
                  offset="100%"
                  stopColor="var(--color-sales)"
                  stopOpacity={0.65}
                />
              </linearGradient>
            </defs>
            <CartesianGrid
              vertical={false}
              strokeDasharray="3 3"
              className="stroke-border/60"
            />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tickMargin={10}
              fontSize={12}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              width={48}
              fontSize={12}
              tickFormatter={(value: number) => value.toLocaleString()}
            />
            <ChartTooltip
              cursor={{ fill: "var(--muted)", opacity: 0.45 }}
              content={
                <ChartTooltipContent
                  labelFormatter={(label) =>
                    period === "month"
                      ? `${t.chart.dayPrefix} ${label}`
                      : `${label}`
                  }
                  formatter={(value) => (
                    <span className="font-mono font-semibold text-foreground tabular-nums">
                      ${Number(value).toLocaleString()}
                    </span>
                  )}
                />
              }
            />
            <Bar
              dataKey="sales"
              fill="url(#salesBarGradient)"
              radius={[6, 6, 0, 0]}
              maxBarSize={44}
            />
          </BarChart>
        </ChartContainer>
      </CardContent>
    </Card>
  )
}
