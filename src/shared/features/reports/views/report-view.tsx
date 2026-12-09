"use client"

import * as React from "react"
import {
  Banknote,
  Calendar,
  CreditCard,
  DollarSign,
  Download,
  Printer,
  QrCode,
  Receipt,
  TrendingUp,
  Wallet,
} from "lucide-react"
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  reportService,
  type ReportItemRowApi,
  type ReportOverviewResponse,
  type ReportPaymentRowApi,
  type ReportSaleRowApi,
  type ReportSalesResponse,
} from "@/src/shared/apis/services/report.service"
import type {
  DetailedSaleRow,
  PaymentSummaryRow,
  RangeMetrics,
  ReportRange,
  SummaryItemRow,
} from "@/src/shared/features/reports/data/report-data"
import {
  formatKhr,
  formatUsd,
  type PaymentMethod,
} from "@/src/shared/features/sales/data/sale-data"
import { useAppSettings } from "@/src/shared/providers/app-settings-provider"

type ReportTab = "sales" | "items" | "payments"

interface ReportOverviewState extends RangeMetrics {
  avgOrderValue?: number
  profitMargin?: number
}

const EMPTY_METRICS: ReportOverviewState = {
  grossSales: 0,
  netProfit: 0,
  transactions: 0,
  chart: [],
}

function toNumber(value: number | string | undefined | null): number {
  if (typeof value === "number") return Number.isNaN(value) ? 0 : value
  if (typeof value === "string") {
    const parsed = Number(value)
    return Number.isNaN(parsed) ? 0 : parsed
  }
  return 0
}

function mapOverviewResponse(
  response: ReportOverviewResponse,
): ReportOverviewState {
  return {
    grossSales: toNumber(response.grossSales),
    netProfit: toNumber(response.netProfit),
    transactions: toNumber(response.transactions),
    avgOrderValue:
      response.avgOrderValue !== undefined
        ? toNumber(response.avgOrderValue)
        : undefined,
    profitMargin:
      response.profitMargin !== undefined
        ? toNumber(response.profitMargin)
        : undefined,
    chart: Array.isArray(response.chart)
      ? response.chart.map((point) => ({
          label: point.label,
          revenue: toNumber(point.revenue),
          profit: toNumber(point.profit),
        }))
      : [],
  }
}

function mapDetailedSalesRows(
  response: ReportSalesResponse | ReportSaleRowApi[],
): DetailedSaleRow[] {
  const rows = Array.isArray(response) ? response : response.data ?? []
  return rows.map((row, index) => ({
    id: row.id ?? `${row.invoiceNo}-${index}`,
    invoiceNo: row.invoiceNo,
    dateTime: row.dateTime,
    customer: row.customer ?? "",
    itemsCount: toNumber(row.itemsCount),
    paymentMethod: row.paymentMethod,
    total: toNumber(row.total),
    profit: toNumber(row.profit),
    status: row.status,
  }))
}

function mapSummaryItemRows(
  response: ReportItemRowApi[] | { data: ReportItemRowApi[] },
): SummaryItemRow[] {
  const rows = Array.isArray(response) ? response : response.data ?? []
  return rows.map((row, index) => ({
    id: row.id ?? row.itemId ?? `${row.name}-${index}`,
    name: row.name,
    category: row.category ?? "",
    qtySold: toNumber(row.qtySold),
    revenue: toNumber(row.revenue),
    cost: toNumber(row.cost),
    profit: toNumber(row.profit),
  }))
}

function mapPaymentSummaryRows(
  response: ReportPaymentRowApi[] | { data: ReportPaymentRowApi[] },
): PaymentSummaryRow[] {
  const rows = Array.isArray(response) ? response : response.data ?? []
  return rows.map((row) => ({
    method: row.method ?? row.paymentMethod ?? "cash",
    transactions: toNumber(row.transactions),
    total: toNumber(row.total),
    share: toNumber(row.share),
  }))
}

export function ReportView() {
  const { t } = useAppSettings()

  const [range, setRange] = React.useState<ReportRange>("week")
  const [activeTab, setActiveTab] = React.useState<ReportTab>("sales")
  const [metrics, setMetrics] =
    React.useState<ReportOverviewState>(EMPTY_METRICS)
  const [detailedSales, setDetailedSales] = React.useState<DetailedSaleRow[]>(
    []
  )
  const [summaryItems, setSummaryItems] = React.useState<SummaryItemRow[]>([])
  const [paymentSummary, setPaymentSummary] = React.useState<
    PaymentSummaryRow[]
  >([])
  const [hasRequestError, setHasRequestError] = React.useState(false)

  React.useEffect(() => {
    let isCurrentRequest = true

    const fetchReports = async () => {
      try {
        const [overviewRes, salesRes, itemsRes, paymentsRes] =
          await Promise.all([
            reportService.getSalesProfitOverview({ range }),
            reportService.getDetailedSales({ range, page: 1, limit: 20 }),
            reportService.getItemPerformance({ range }),
            reportService.getPaymentBreakdown({ range }),
          ])

        if (isCurrentRequest) {
          setMetrics(mapOverviewResponse(overviewRes))
          setDetailedSales(mapDetailedSalesRows(salesRes))
          setSummaryItems(mapSummaryItemRows(itemsRes))
          setPaymentSummary(mapPaymentSummaryRows(paymentsRes))
          setHasRequestError(false)
        }
      } catch (error) {
        if (isCurrentRequest) {
          console.error("Error fetching report data:", error)
          setHasRequestError(true)
        }
      }
    }

    void fetchReports()

    return () => {
      isCurrentRequest = false
    }
  }, [range])

  const avgOrder =
    metrics.avgOrderValue ??
    (metrics.transactions > 0 ? metrics.grossSales / metrics.transactions : 0)
  const profitMargin =
    metrics.profitMargin ??
    (metrics.grossSales > 0
      ? (metrics.netProfit / metrics.grossSales) * 100
      : 0)

  const rangeLabels: Record<ReportRange, string> = {
    today: t.reports.rangeToday,
    week: t.reports.rangeWeek,
    month: t.reports.rangeMonth,
    year: t.reports.rangeYear,
  }

  const chartConfig = React.useMemo(
    () =>
      ({
        revenue: {
          label: t.reports.revenueLabel,
          color: "var(--chart-1)",
        },
        profit: {
          label: t.reports.profitLabel,
          color: "var(--chart-2)",
        },
      }) satisfies ChartConfig,
    [t.reports.revenueLabel, t.reports.profitLabel]
  )

  const paymentLabel = (method: PaymentMethod) =>
    method === "cash"
      ? t.sales.cash
      : method === "khqr"
        ? t.sales.khqr
        : t.sales.card

  const paymentIcon = (method: PaymentMethod) =>
    method === "cash" ? Banknote : method === "khqr" ? QrCode : CreditCard

  const handleExportCsv = () => {
    let lines: string[] = []
    let filename = "report.csv"

    if (activeTab === "sales") {
      filename = "detailed-sales-report.csv"
      lines = [
        "Invoice,Date,Customer,Items,Payment,Total,Profit,Status",
        ...detailedSales.map((r) =>
          [
            r.invoiceNo,
            `"${r.dateTime.replace(/"/g, '""')}"`,
            `"${r.customer.replace(/"/g, '""')}"`,
            r.itemsCount,
            r.paymentMethod,
            r.total.toFixed(2),
            r.profit.toFixed(2),
            r.status,
          ].join(",")
        ),
      ]
    } else if (activeTab === "items") {
      filename = "summary-items-report.csv"
      lines = [
        "Item,Category,Qty Sold,Revenue,Cost,Profit",
        ...summaryItems.map((r) =>
          [
            `"${r.name.replace(/"/g, '""')}"`,
            `"${r.category.replace(/"/g, '""')}"`,
            r.qtySold,
            r.revenue.toFixed(2),
            r.cost.toFixed(2),
            r.profit.toFixed(2),
          ].join(",")
        ),
      ]
    } else {
      filename = "payment-summary-report.csv"
      lines = [
        "Method,Transactions,Total,Share %",
        ...paymentSummary.map((r) =>
          [r.method, r.transactions, r.total.toFixed(2), `${r.share}%`].join(",")
        ),
      ]
    }

    const blob = new Blob([lines.join("\n")], {
      type: "text/csv;charset=utf-8;",
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = filename
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Header Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">{t.reports.subtitle}</p>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={range}
            onValueChange={(value) => {
              if (value) setRange(value as ReportRange)
            }}
          >
            <SelectTrigger className="h-9 w-44 bg-background">
              <div className="flex items-center gap-2">
                <Calendar className="size-3.5 text-blue-600" />
                <SelectValue>{rangeLabels[range]}</SelectValue>
              </div>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="today">{t.reports.rangeToday}</SelectItem>
              <SelectItem value="week">{t.reports.rangeWeek}</SelectItem>
              <SelectItem value="month">{t.reports.rangeMonth}</SelectItem>
              <SelectItem value="year">{t.reports.rangeYear}</SelectItem>
            </SelectContent>
          </Select>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExportCsv}
            className="h-9"
          >
            <Download className="size-4" />
            <span>{t.reports.exportCsv}</span>
          </Button>

          <Button
            type="button"
            size="sm"
            onClick={() => window.print()}
            className="h-9 bg-blue-600 text-white hover:bg-blue-700"
          >
            <Printer className="size-4" />
            <span>{t.reports.print}</span>
          </Button>
        </div>
      </div>

      {hasRequestError && (
        <p role="alert" className="text-sm text-destructive">
          {t.reports.requestError}
        </p>
      )}

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="overflow-hidden py-0 shadow-xs">
          <div className="h-1 w-full bg-gradient-to-r from-blue-500 to-sky-400" />
          <CardContent className="flex items-start justify-between gap-3 p-5">
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground">
                {t.reports.grossSales}
              </p>
              <p className="text-2xl font-bold text-blue-600 tabular-nums">
                {formatUsd(metrics.grossSales)}
              </p>
              <p className="text-[11px] text-muted-foreground tabular-nums">
                {formatKhr(metrics.grossSales)}
              </p>
            </div>
            <div className="flex size-10 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600 ring-1 ring-blue-500/20">
              <DollarSign className="size-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="overflow-hidden py-0 shadow-xs">
          <div className="h-1 w-full bg-gradient-to-r from-emerald-500 to-teal-400" />
          <CardContent className="flex items-start justify-between gap-3 p-5">
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground">
                {t.reports.netProfit}
              </p>
              <p className="text-2xl font-bold text-emerald-600 tabular-nums">
                {formatUsd(metrics.netProfit)}
              </p>
              <p className="text-[11px] text-emerald-700 tabular-nums dark:text-emerald-300">
                {profitMargin.toFixed(1)}% {t.reports.margin}
              </p>
            </div>
            <div className="flex size-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 ring-1 ring-emerald-500/20">
              <TrendingUp className="size-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="overflow-hidden py-0 shadow-xs">
          <div className="h-1 w-full bg-gradient-to-r from-violet-500 to-indigo-400" />
          <CardContent className="flex items-start justify-between gap-3 p-5">
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground">
                {t.reports.transactions}
              </p>
              <p className="text-2xl font-bold text-violet-600 tabular-nums">
                {metrics.transactions.toLocaleString()}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {rangeLabels[range]} · {t.reports.orders}
              </p>
            </div>
            <div className="flex size-10 items-center justify-center rounded-xl bg-violet-500/10 text-violet-600 ring-1 ring-violet-500/20">
              <Receipt className="size-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="overflow-hidden py-0 shadow-xs">
          <div className="h-1 w-full bg-gradient-to-r from-amber-500 to-orange-400" />
          <CardContent className="flex items-start justify-between gap-3 p-5">
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground">
                {t.reports.avgOrderValue}
              </p>
              <p className="text-2xl font-bold text-amber-600 tabular-nums">
                {formatUsd(avgOrder)}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {t.reports.perOrder}
              </p>
            </div>
            <div className="flex size-10 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600 ring-1 ring-amber-500/20">
              <Wallet className="size-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Revenue vs Profit Chart */}
      <Card className="shadow-xs">
        <CardHeader className="border-b pb-4">
          <CardTitle className="text-base">{t.reports.chartTitle}</CardTitle>
          <CardDescription>{t.reports.chartDesc}</CardDescription>
        </CardHeader>
        <CardContent className="pt-4">
          <ChartContainer
            config={chartConfig}
            className="aspect-auto h-[260px] w-full"
          >
            <BarChart
              data={metrics.chart}
              margin={{ top: 8, right: 12, left: 4, bottom: 0 }}
            >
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
                width={52}
                fontSize={12}
                tickFormatter={(value: number) =>
                  value >= 1000 ? `$${(value / 1000).toFixed(0)}k` : `$${value}`
                }
              />
              <ChartTooltip
                cursor={{ fill: "var(--muted)", opacity: 0.45 }}
                content={<ChartTooltipContent />}
              />
              <Bar
                dataKey="revenue"
                fill="var(--color-revenue)"
                radius={[6, 6, 0, 0]}
                maxBarSize={36}
              />
              <Bar
                dataKey="profit"
                fill="var(--color-profit)"
                radius={[6, 6, 0, 0]}
                maxBarSize={36}
              />
            </BarChart>
          </ChartContainer>
        </CardContent>
      </Card>

      {/* Tabbed Detailed Reports */}
      <Card className="gap-0 overflow-hidden py-0 shadow-xs">
        <Tabs
          value={activeTab}
          onValueChange={(value) => setActiveTab(value as ReportTab)}
        >
          <div className="border-b px-5 py-3">
            <TabsList className="h-9 bg-muted/70">
              <TabsTrigger value="sales" className="px-3 text-xs">
                {t.reports.tabDetailedSales}
              </TabsTrigger>
              <TabsTrigger value="items" className="px-3 text-xs">
                {t.reports.tabSummaryItems}
              </TabsTrigger>
              <TabsTrigger value="payments" className="px-3 text-xs">
                {t.reports.tabPayments}
              </TabsTrigger>
            </TabsList>
          </div>

          {/* Detailed Sales Table */}
          <TabsContent value="sales" className="m-0">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/35 hover:bg-muted/35">
                  <TableHead className="pl-5 text-xs font-semibold text-muted-foreground">
                    {t.reports.invoiceNo}
                  </TableHead>
                  <TableHead className="text-xs font-semibold text-muted-foreground">
                    {t.reports.dateTime}
                  </TableHead>
                  <TableHead className="text-xs font-semibold text-muted-foreground">
                    {t.reports.customer}
                  </TableHead>
                  <TableHead className="text-xs font-semibold text-muted-foreground">
                    {t.reports.itemsCount}
                  </TableHead>
                  <TableHead className="text-xs font-semibold text-muted-foreground">
                    {t.reports.payment}
                  </TableHead>
                  <TableHead className="text-xs font-semibold text-muted-foreground">
                    {t.reports.total}
                  </TableHead>
                  <TableHead className="text-xs font-semibold text-muted-foreground">
                    {t.reports.profit}
                  </TableHead>
                  <TableHead className="pr-5 text-right text-xs font-semibold text-muted-foreground">
                    {t.reports.status}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {detailedSales.map((row) => {
                  const PayIcon = paymentIcon(row.paymentMethod)
                  return (
                    <TableRow key={row.id} className="h-13">
                      <TableCell className="pl-5 font-mono text-xs font-medium text-blue-600">
                        {row.invoiceNo}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground tabular-nums">
                        {row.dateTime}
                      </TableCell>
                      <TableCell className="font-medium text-foreground">
                        {row.customer}
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {row.itemsCount}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="secondary"
                          className="gap-1 rounded-md px-2 text-xs font-normal"
                        >
                          <PayIcon className="size-3" />
                          {paymentLabel(row.paymentMethod)}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-semibold tabular-nums">
                        {formatUsd(row.total)}
                      </TableCell>
                      <TableCell className="text-emerald-600 tabular-nums">
                        +{formatUsd(row.profit)}
                      </TableCell>
                      <TableCell className="pr-5 text-right">
                        <Badge
                          variant="secondary"
                          className={
                            row.status === "completed"
                              ? "rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                              : "rounded-full bg-rose-500/10 text-rose-700 dark:text-rose-300"
                          }
                        >
                          {row.status === "completed"
                            ? t.reports.completed
                            : t.reports.refunded}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </TabsContent>

          {/* Summary Items Table */}
          <TabsContent value="items" className="m-0">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/35 hover:bg-muted/35">
                  <TableHead className="pl-5 text-xs font-semibold text-muted-foreground">
                    {t.reports.itemName}
                  </TableHead>
                  <TableHead className="text-xs font-semibold text-muted-foreground">
                    {t.reports.category}
                  </TableHead>
                  <TableHead className="text-xs font-semibold text-muted-foreground">
                    {t.reports.qtySold}
                  </TableHead>
                  <TableHead className="text-xs font-semibold text-muted-foreground">
                    {t.reports.revenue}
                  </TableHead>
                  <TableHead className="text-xs font-semibold text-muted-foreground">
                    {t.reports.cost}
                  </TableHead>
                  <TableHead className="pr-5 text-right text-xs font-semibold text-muted-foreground">
                    {t.reports.profit}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {summaryItems.map((row) => (
                  <TableRow key={row.id} className="h-13">
                    <TableCell className="pl-5 font-medium text-foreground">
                      {row.name}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="secondary"
                        className="rounded-md bg-muted/80 px-2 text-xs font-normal"
                      >
                        {row.category}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-medium tabular-nums">
                      {row.qtySold}
                    </TableCell>
                    <TableCell className="font-semibold tabular-nums">
                      {formatUsd(row.revenue)}
                    </TableCell>
                    <TableCell className="text-muted-foreground tabular-nums">
                      {formatUsd(row.cost)}
                    </TableCell>
                    <TableCell className="pr-5 text-right font-semibold text-emerald-600 tabular-nums">
                      +{formatUsd(row.profit)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TabsContent>

          {/* Payment Summary Table */}
          <TabsContent value="payments" className="m-0">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/35 hover:bg-muted/35">
                  <TableHead className="pl-5 text-xs font-semibold text-muted-foreground">
                    {t.reports.paymentMethod}
                  </TableHead>
                  <TableHead className="text-xs font-semibold text-muted-foreground">
                    {t.reports.transactions}
                  </TableHead>
                  <TableHead className="text-xs font-semibold text-muted-foreground">
                    {t.reports.total}
                  </TableHead>
                  <TableHead className="w-56 pr-5 text-xs font-semibold text-muted-foreground">
                    {t.reports.share}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paymentSummary.map((row) => {
                  const Icon = paymentIcon(row.method)
                  return (
                    <TableRow key={row.method} className="h-14">
                      <TableCell className="pl-5">
                        <div className="flex items-center gap-2.5">
                          <div className="flex size-8 items-center justify-center rounded-lg bg-blue-500/10 text-blue-600">
                            <Icon className="size-4" />
                          </div>
                          <span className="font-medium text-foreground">
                            {paymentLabel(row.method)}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {row.transactions}
                      </TableCell>
                      <TableCell className="tabular-nums">
                        <p className="font-semibold text-foreground">
                          {formatUsd(row.total)}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {formatKhr(row.total)}
                        </p>
                      </TableCell>
                      <TableCell className="pr-5">
                        <div className="flex items-center gap-2.5">
                          <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                            <div
                              className="h-full rounded-full bg-blue-600"
                              style={{ width: `${row.share}%` }}
                            />
                          </div>
                          <span className="w-10 text-right text-xs font-semibold tabular-nums">
                            {row.share}%
                          </span>
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </TabsContent>
        </Tabs>
      </Card>
    </div>
  )
}

export default ReportView
