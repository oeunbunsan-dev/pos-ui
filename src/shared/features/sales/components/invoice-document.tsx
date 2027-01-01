"use client"

import * as React from "react"

import {
  DEFAULT_INVOICE_CONFIG,
  type InvoiceConfig,
} from "@/src/shared/apis/services/settings.service"
import { resolveImageUrl } from "@/src/shared/apis/services/upload.service"
import {
  computeCartLineKhrPricing,
  computeCartLinePricing,
  computeCartTotalsKhr,
  toKhrAmount,
  type CartLine,
  type CompletedSale,
  type SaleCurrency,
} from "@/src/shared/features/sales/data/sale-data"

export type InvoiceHeaderConfig = InvoiceConfig
export { DEFAULT_INVOICE_CONFIG }

export interface InvoicePageSlice {
  pageNumber: number
  totalPages: number
  isLastPage: boolean
  startIndex: number
  lines: CartLine[]
}

export function formatInvoiceUsd(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0
  return `$ ${safe.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

export function formatInvoiceKhrAmount(khrAmount: number): string {
  const safe = Number.isFinite(khrAmount) ? Math.round(khrAmount) : 0
  return `៛ ${safe.toLocaleString("en-US")}`
}

export function formatInvoiceKhr(usdAmount: number, khrRate: number): string {
  const safe = Number.isFinite(usdAmount) ? usdAmount : 0
  const riel = toKhrAmount(safe, khrRate)
  return formatInvoiceKhrAmount(riel)
}

export function formatInvoiceAmount(
  usdAmount: number,
  currency: SaleCurrency,
  khrRate: number,
): string {
  return currency === "khr"
    ? formatInvoiceKhr(usdAmount, khrRate)
    : formatInvoiceUsd(usdAmount)
}

export function formatInvoiceLineDiscount(
  line: CartLine,
  currency: SaleCurrency,
  khrRate: number,
): string {
  const { discountAmount } = computeCartLinePricing(line)
  if (discountAmount <= 0) return ""
  if (line.discountType !== "amount" && (line.discountValue ?? 0) > 0) {
    return `-${Number((line.discountValue ?? 0).toFixed(2))}%`
  }
  if (currency === "khr") {
    const { discountAmountKhr } = computeCartLineKhrPricing(line, khrRate)
    return `-${formatInvoiceKhrAmount(discountAmountKhr)}`
  }
  return `-${formatInvoiceAmount(discountAmount, currency, khrRate)}`
}

export function formatInvoiceDate(createdAt?: string, fallbackDate?: string): string {
  const parsed = createdAt ? new Date(createdAt) : null
  if (parsed && !Number.isNaN(parsed.getTime())) {
    const day = String(parsed.getDate()).padStart(2, "0")
    const month = String(parsed.getMonth() + 1).padStart(2, "0")
    const year = parsed.getFullYear()
    return `${day}/${month}/${year}`
  }

  if (fallbackDate) {
    const parsedFallback = new Date(fallbackDate)
    if (!Number.isNaN(parsedFallback.getTime())) {
      const day = String(parsedFallback.getDate()).padStart(2, "0")
      const month = String(parsedFallback.getMonth() + 1).padStart(2, "0")
      const year = parsedFallback.getFullYear()
      return `${day}/${month}/${year}`
    }
    return fallbackDate
  }

  const now = new Date()
  const day = String(now.getDate()).padStart(2, "0")
  const month = String(now.getMonth() + 1).padStart(2, "0")
  const year = now.getFullYear()
  return `${day}/${month}/${year}`
}

export function formatInvoiceQuantity(line: CartLine): string {
  const unit = line.unitName?.trim()
  if (!unit || unit.toLowerCase() === "pcs") {
    return String(line.quantity)
  }
  return `${line.quantity} ${unit}`
}

export function paginateInvoiceLines(
  lines: CartLine[],
  rowsPerPage: number = DEFAULT_INVOICE_CONFIG.rowsPerPage,
): InvoicePageSlice[] {
  const perPage = Math.max(1, rowsPerPage)
  if (lines.length === 0) {
    return [
      {
        pageNumber: 1,
        totalPages: 1,
        isLastPage: true,
        startIndex: 0,
        lines: [],
      },
    ]
  }

  const totalPages = Math.ceil(lines.length / perPage)
  const pages: InvoicePageSlice[] = []

  for (let i = 0; i < totalPages; i += 1) {
    const startIndex = i * perPage
    pages.push({
      pageNumber: i + 1,
      totalPages,
      isLastPage: i === totalPages - 1,
      startIndex,
      lines: lines.slice(startIndex, startIndex + perPage),
    })
  }

  return pages
}

/**
 * Deterministic 21x21 QR-style SVG matrix seeded from account string.
 * Used as fallback when a custom ABA KHQR image URL is not configured.
 */
function buildQrCells(seedText: string): boolean[][] {
  const size = 21
  const grid: boolean[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => false),
  )

  const placeFinder = (top: number, left: number) => {
    for (let r = 0; r < 7; r += 1) {
      for (let c = 0; c < 7; c += 1) {
        const isBorder = r === 0 || r === 6 || c === 0 || c === 6
        const isCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4
        grid[top + r][left + c] = isBorder || isCenter
      }
    }
  }

  placeFinder(0, 0)
  placeFinder(0, size - 7)
  placeFinder(size - 7, 0)

  // Timing patterns
  for (let i = 8; i < size - 8; i += 1) {
    grid[6][i] = i % 2 === 0
    grid[i][6] = i % 2 === 0
  }

  // Deterministic hash for data modules
  let hash = 2166136261
  for (let i = 0; i < seedText.length; i += 1) {
    hash ^= seedText.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }

  const isReserved = (r: number, c: number): boolean => {
    if (r < 8 && c < 8) return true
    if (r < 8 && c >= size - 8) return true
    if (r >= size - 8 && c < 8) return true
    if (r === 6 || c === 6) return true
    return false
  }

  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      if (isReserved(r, c)) continue
      hash ^= (r * 31 + c * 17) & 0xff
      hash = Math.imul(hash, 16777619)
      grid[r][c] = (hash >>> 24) % 2 === 0
    }
  }

  return grid
}

function buildQrSvgMarkup(seedText: string): string {
  const grid = buildQrCells(seedText)
  const size = grid.length
  const rects: string[] = []
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      if (grid[r][c]) {
        rects.push(`<rect x="${c}" y="${r}" width="1" height="1" />`)
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges" width="72" height="72" aria-label="Payment QR Code"><rect width="${size}" height="${size}" fill="#ffffff"/><g fill="#111111">${rects.join("")}</g></svg>`
}

function InvoiceQrCode({
  seedText,
  qrImageUrl,
}: {
  seedText: string
  qrImageUrl?: string
}) {
  const grid = React.useMemo(() => buildQrCells(seedText), [seedText])

  if (qrImageUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={qrImageUrl}
        alt="Payment QR Code"
        className="size-[72px] shrink-0 object-contain"
      />
    )
  }

  const size = grid.length
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${size} ${size}`}
      shapeRendering="crispEdges"
      className="size-[72px] shrink-0 bg-white"
      aria-label="Payment QR Code"
    >
      <rect width={size} height={size} fill="#ffffff" />
      <g fill="#111111">
        {grid.map((row, r) =>
          row.map((filled, c) =>
            filled ? (
              <rect key={`${r}-${c}`} x={c} y={r} width={1} height={1} />
            ) : null,
          ),
        )}
      </g>
    </svg>
  )
}

interface InvoicePageSheetProps {
  sale: CompletedSale
  page: InvoicePageSlice
  khrRate: number
  currency?: SaleCurrency
  config?: Partial<InvoiceHeaderConfig>
}

export function InvoicePageSheet({
  sale,
  page,
  khrRate,
  currency = "khr",
  config,
}: InvoicePageSheetProps) {
  const formatAmount = (amount: number) =>
    formatInvoiceAmount(amount, currency, khrRate)
  const isKhr = currency === "khr"
  const invoiceTotalKhr =
    sale.lines.length > 0
      ? computeCartTotalsKhr(sale.lines, khrRate, sale.discountPercent).totalKhr
      : toKhrAmount(sale.total, khrRate)
  const cfg = { ...DEFAULT_INVOICE_CONFIG, ...config }
  const invoiceDate = formatInvoiceDate(sale.createdAt, sale.date)
  const sellerName = (sale.sellerName?.trim() || cfg.defaultSellerName).toUpperCase()
  const previousDebt = Math.max(0, sale.previousDebt ?? 0)
  const totalWithDebt =
    sale.totalDebt !== undefined
      ? Math.max(0, sale.totalDebt)
      : sale.total + previousDebt
  const remainingBalance =
    sale.remainingDebt !== undefined
      ? Math.max(0, sale.remainingDebt)
      : Math.max(0, totalWithDebt - sale.paid)
  const formattedTotal = isKhr
    ? formatInvoiceKhrAmount(invoiceTotalKhr)
    : formatAmount(sale.total)
  const formattedPaid =
    isKhr && remainingBalance <= 0 && Math.abs(sale.paid - sale.total) < 0.005
      ? formatInvoiceKhrAmount(invoiceTotalKhr)
      : formatAmount(sale.paid)
  const emptyRowCount = Math.max(0, cfg.rowsPerPage - page.lines.length)
  const qrSeed = `${cfg.bankLabel}|${cfg.bankAccount}|${cfg.bankAccountName}`
  const resolvedQrUrl = resolveImageUrl(cfg.qrImageUrl) ?? undefined

  return (
    <div className="invoice-sheet w-full bg-white text-[#111111] shadow-xs ring-1 ring-neutral-200 px-5 pt-4 pb-6 select-text">
      {/* Top Store Header */}
      <div className="text-center">
        <h2
          className="text-[16px] leading-snug font-normal tracking-wide"
          style={{
            color: cfg.headerTextColor,
            fontFamily:
              "var(--font-moul), 'Khmer OS Muol Light', var(--font-khmer-active), serif",
          }}
        >
          {cfg.shopTitle}
        </h2>
      </div>

      {/* Sub-header: Location | Invoice Title | Phone Numbers */}
      <div className="mt-1.5 grid grid-cols-[1fr_auto_1fr] items-start gap-2 text-[11px] leading-tight">
        <div className="pt-0.5 text-left font-medium text-[#111111]">
          {cfg.shopAddress}
        </div>

        <div className="text-center" style={{ color: cfg.headerTextColor }}>
          {cfg.invoiceTitleKh && (
            <div
              className="text-[14px] leading-snug"
              style={{
                fontFamily:
                  "var(--font-moul), 'Khmer OS Muol Light', var(--font-khmer-active), serif",
              }}
            >
              {cfg.invoiceTitleKh}
            </div>
          )}
          {cfg.invoiceTitleEn && (
            <div className="text-[12px] font-bold tracking-[0.06em]">
              {cfg.invoiceTitleEn}
            </div>
          )}
        </div>

        <div className="pt-0.5 text-right font-semibold tabular-nums text-[#111111]">
          <div>{cfg.phoneLine1}</div>
          <div className="mt-0.5 text-left sm:pl-6">{cfg.phoneLine2}</div>
        </div>
      </div>

      {/* Customer & Invoice Info Boxes */}
      <div className="mt-2 grid grid-cols-[1fr_185px] gap-2 text-[11px] leading-[1.55]">
        {/* Left Box: Customer Info */}
        <div
          className="border px-2.5 py-1.5"
          style={{ borderColor: cfg.borderColor }}
        >
          <div className="grid grid-cols-[66px_8px_1fr] items-baseline">
            <span>អតិថិជន</span>
            <span>:</span>
            <span className="truncate font-semibold">{sale.customerName}</span>
          </div>
          <div className="grid grid-cols-[66px_8px_1fr] items-baseline">
            <span>អាសយដ្ឋាន</span>
            <span>:</span>
            <span className="truncate">{sale.customerAddress ?? ""}</span>
          </div>
          <div className="grid grid-cols-[66px_8px_1fr] items-baseline">
            <span>លេខទូរសព្ទ</span>
            <span>:</span>
            <span className="truncate tabular-nums">{sale.customerPhone ?? ""}</span>
          </div>
        </div>

        {/* Right Box: Invoice Metadata */}
        <div
          className="border px-2.5 py-1.5"
          style={{ borderColor: cfg.borderColor }}
        >
          <div className="grid grid-cols-[62px_8px_1fr] items-baseline">
            <span>Inv. N°</span>
            <span>:</span>
            <span className="truncate font-bold tabular-nums">{sale.invoiceNo}</span>
          </div>
          <div className="grid grid-cols-[62px_8px_1fr] items-baseline">
            <span>ថ្ងៃ ខែ ឆ្នាំ</span>
            <span>:</span>
            <span className="truncate font-semibold tabular-nums">{invoiceDate}</span>
          </div>
          <div className="grid grid-cols-[62px_8px_1fr] items-baseline">
            <span>អ្នកលក់</span>
            <span>:</span>
            <span className="truncate font-bold">{sellerName}</span>
          </div>
        </div>
      </div>

      {/* Items Table + Attached Summary Footer */}
      <table className="mt-2 w-full table-fixed border-collapse text-[11px] leading-tight">
        <colgroup>
          <col style={{ width: "6%" }} />
          <col style={{ width: "39%" }} />
          <col style={{ width: "12%" }} />
          <col style={{ width: "13.5%" }} />
          <col style={{ width: "13.5%" }} />
          <col style={{ width: "16%" }} />
        </colgroup>

        <thead>
          <tr
            className="h-[28px] text-center font-bold"
            style={{
              backgroundColor: cfg.tableHeaderBgColor,
              color: cfg.tableHeaderTextColor,
            }}
          >
            <th className="border px-1 py-1 font-bold" style={{ borderColor: cfg.borderColor }}>ល.រ</th>
            <th className="border px-2 py-1 font-bold" style={{ borderColor: cfg.borderColor }}>មុខទំនិញ</th>
            <th className="border px-1 py-1 font-bold" style={{ borderColor: cfg.borderColor }}>ចំនួន</th>
            <th className="border px-1.5 py-1 font-bold" style={{ borderColor: cfg.borderColor }}>តម្លៃរាយ</th>
            <th className="border px-1 py-1 font-bold" style={{ borderColor: cfg.borderColor }}>បញ្ចុះតម្លៃ</th>
            <th className="border px-1.5 py-1 font-bold" style={{ borderColor: cfg.borderColor }}>តម្លៃសរុប</th>
          </tr>
        </thead>

        <tbody>
          {page.lines.map((line, index) => {
            const rowNumber = page.startIndex + index + 1
            const isLastDataRow =
              index === page.lines.length - 1 && emptyRowCount === 0
            const rowBottomClass = isLastDataRow
              ? "border-b border-solid"
              : "border-b border-dotted border-[#333333]"
            const cellBorderStyle: React.CSSProperties = isLastDataRow
              ? { borderColor: cfg.borderColor }
              : { borderLeftColor: cfg.borderColor, borderRightColor: cfg.borderColor }
            const { netTotal } = computeCartLinePricing(line)
            const { netTotalKhr } = computeCartLineKhrPricing(line, khrRate)
            const discountText = formatInvoiceLineDiscount(
              line,
              currency,
              khrRate,
            )

            return (
              <tr key={line.lineKey} className="h-[25px]">
                <td
                  className={`border-x ${rowBottomClass} px-1 py-0.5 text-center tabular-nums`}
                  style={cellBorderStyle}
                >
                  {rowNumber}
                </td>
                <td
                  className={`border-x ${rowBottomClass} truncate px-2 py-0.5 text-left`}
                  style={cellBorderStyle}
                  title={line.item.name}
                >
                  {line.item.name}
                </td>
                <td
                  className={`border-x ${rowBottomClass} px-1 py-0.5 text-center tabular-nums`}
                  style={cellBorderStyle}
                >
                  {formatInvoiceQuantity(line)}
                </td>
                <td
                  className={`border-x ${rowBottomClass} px-1.5 py-0.5 text-right font-medium tabular-nums`}
                  style={{ ...cellBorderStyle, color: cfg.priceTextColor }}
                >
                  {formatAmount(line.unitPrice)}
                </td>
                <td
                  className={`border-x ${rowBottomClass} px-1.5 py-0.5 text-right font-medium tabular-nums`}
                  style={{ ...cellBorderStyle, color: cfg.discountTextColor }}
                >
                  {discountText}
                </td>
                <td
                  className={`border-x ${rowBottomClass} px-1.5 py-0.5 text-right font-medium tabular-nums`}
                  style={{ ...cellBorderStyle, color: cfg.priceTextColor }}
                >
                  {isKhr ? formatInvoiceKhrAmount(netTotalKhr) : formatAmount(netTotal)}
                </td>
              </tr>
            )
          })}

          {Array.from({ length: emptyRowCount }).map((_, idx) => {
            const isLastEmptyRow = idx === emptyRowCount - 1
            const rowBottomClass = isLastEmptyRow
              ? "border-b border-solid"
              : "border-b border-dotted border-[#333333]"
            const cellBorderStyle: React.CSSProperties = isLastEmptyRow
              ? { borderColor: cfg.borderColor }
              : { borderLeftColor: cfg.borderColor, borderRightColor: cfg.borderColor }

            return (
              <tr key={`empty-${idx}`} className="h-[25px]">
                <td className={`border-x ${rowBottomClass} px-1 py-0.5`} style={cellBorderStyle}>
                  &nbsp;
                </td>
                <td className={`border-x ${rowBottomClass} px-2 py-0.5`} style={cellBorderStyle}>
                  &nbsp;
                </td>
                <td className={`border-x ${rowBottomClass} px-1 py-0.5`} style={cellBorderStyle}>
                  &nbsp;
                </td>
                <td className={`border-x ${rowBottomClass} px-1.5 py-0.5`} style={cellBorderStyle}>
                  &nbsp;
                </td>
                <td className={`border-x ${rowBottomClass} px-1.5 py-0.5`} style={cellBorderStyle}>
                  &nbsp;
                </td>
                <td className={`border-x ${rowBottomClass} px-1.5 py-0.5`} style={cellBorderStyle}>
                  &nbsp;
                </td>
              </tr>
            )
          })}
        </tbody>

        <tfoot>
          {/* Row 1: ប្រាក់សរុប (Total Amount) + Left Footer Cell spanning all 3 summary rows */}
          <tr className="h-[25px]">
            <td
              colSpan={3}
              rowSpan={3}
              className="align-top pt-1.5 pr-2 pl-0.5 border-0"
            >
              <div className="flex flex-wrap items-center gap-x-4 gap-y-0.5 text-[10.5px]">
                <span className="italic">
                  Page : {page.pageNumber}/{page.totalPages}
                </span>
                {cfg.showExchangeRate && (
                  <span className="font-semibold tabular-nums">
                    អត្រាប្តូរប្រាក់ $1 = ៛ {khrRate.toLocaleString("en-US")}
                  </span>
                )}
              </div>

              {cfg.showBankInfo && (
                <div className="mt-2 flex items-center gap-3">
                  <InvoiceQrCode
                    seedText={qrSeed}
                    qrImageUrl={resolvedQrUrl}
                  />
                  <div className="space-y-1.5 text-[11px] font-bold leading-tight text-[#111111]">
                    {(cfg.bankLabel || cfg.bankAccount) && (
                      <div className="tabular-nums">
                        {cfg.bankLabel}
                        {cfg.bankLabel && cfg.bankAccount ? " : " : ""}
                        {cfg.bankAccount}
                      </div>
                    )}
                    {cfg.bankAccountName && (
                      <div>Name : {cfg.bankAccountName}</div>
                    )}
                  </div>
                </div>
              )}

              {cfg.footerNote && (
                <div className="mt-2 whitespace-pre-line text-[10.5px] leading-snug text-[#333333]">
                  {cfg.footerNote}
                </div>
              )}
            </td>
            <td
              className="border px-1.5 py-0.5 text-center font-semibold"
              style={{ borderColor: cfg.borderColor }}
            >
              ប្រាក់សរុប
            </td>
            <td
              colSpan={2}
              className="border px-2 py-0.5 text-right tabular-nums"
              style={{ borderColor: cfg.borderColor }}
            >
              {page.isLastPage ? (
                <span className="font-bold" style={{ color: cfg.totalTextColor }}>
                  {formattedTotal}
                </span>
              ) : (
                <span className="italic text-[#111111]">Continue...</span>
              )}
            </td>
          </tr>

          {/* Row 2: ប្រាក់ទទួលបាន (Amount Received) */}
          <tr className="h-[25px]">
            <td
              className="border px-1.5 py-0.5 text-center font-semibold"
              style={{ borderColor: cfg.borderColor }}
            >
              ប្រាក់ទទួលបាន
            </td>
            <td
              colSpan={2}
              className="border px-2 py-0.5 text-right font-medium tabular-nums"
              style={{ borderColor: cfg.borderColor, color: cfg.paidTextColor }}
            >
              {page.isLastPage ? formattedPaid : ""}
            </td>
          </tr>

          {/* Row 3: ប្រាក់ជំពាក់ (Amount Owed) */}
          <tr className="h-[25px]">
            <td
              className="border px-1.5 py-0.5 text-center font-semibold"
              style={{ borderColor: cfg.borderColor }}
            >
              ប្រាក់ជំពាក់
            </td>
            <td
              colSpan={2}
              className="border px-2 py-0.5 text-right font-bold tabular-nums"
              style={{ borderColor: cfg.borderColor, color: cfg.debtTextColor }}
            >
              {page.isLastPage ? formatAmount(remainingBalance) : ""}
            </td>
          </tr>
        </tfoot>
      </table>

      {/* Signature Row */}
      <div className="mt-5 grid grid-cols-2 text-center text-[11.5px] font-bold text-[#111111]">
        <div>{cfg.sellerSignatureLabel}</div>
        <div>{cfg.receiverSignatureLabel}</div>
      </div>
    </div>
  )
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
}

/**
 * Opens a dedicated print window containing clean A5 portrait invoice page(s)
 * matching the physical invoice layout (14 items per page, red prices, dotted rows,
 * Continue... on non-final pages).
 */
export function printInvoiceDocument(
  sale: CompletedSale,
  khrRate: number,
  config?: Partial<InvoiceHeaderConfig>,
  currency: SaleCurrency = "khr",
): boolean {
  const cfg = { ...DEFAULT_INVOICE_CONFIG, ...config }
  const isKhr = currency === "khr"
  const formatAmount = (amount: number) =>
    formatInvoiceAmount(amount, currency, khrRate)
  const invoiceTotalKhr =
    sale.lines.length > 0
      ? computeCartTotalsKhr(sale.lines, khrRate, sale.discountPercent).totalKhr
      : toKhrAmount(sale.total, khrRate)
  const pages = paginateInvoiceLines(sale.lines, cfg.rowsPerPage)
  const invoiceDate = formatInvoiceDate(sale.createdAt, sale.date)
  const sellerName = (sale.sellerName?.trim() || cfg.defaultSellerName).toUpperCase()
  const previousDebt = Math.max(0, sale.previousDebt ?? 0)
  const totalWithDebt =
    sale.totalDebt !== undefined
      ? Math.max(0, sale.totalDebt)
      : sale.total + previousDebt
  const remainingBalance =
    sale.remainingDebt !== undefined
      ? Math.max(0, sale.remainingDebt)
      : Math.max(0, totalWithDebt - sale.paid)
  const formattedTotal = isKhr
    ? formatInvoiceKhrAmount(invoiceTotalKhr)
    : formatAmount(sale.total)
  const formattedPaid =
    isKhr && remainingBalance <= 0 && Math.abs(sale.paid - sale.total) < 0.005
      ? formatInvoiceKhrAmount(invoiceTotalKhr)
      : formatAmount(sale.paid)
  const qrSeed = `${cfg.bankLabel}|${cfg.bankAccount}|${cfg.bankAccountName}`
  const resolvedQrUrl = resolveImageUrl(cfg.qrImageUrl)
  const qrHtml = resolvedQrUrl
    ? `<img src="${escapeHtml(resolvedQrUrl)}" alt="QR" class="qr-img" />`
    : buildQrSvgMarkup(qrSeed)

  const pagesHtml = pages
    .map((page) => {
      const emptyRowCount = Math.max(0, cfg.rowsPerPage - page.lines.length)

      const dataRowsHtml = page.lines
        .map((line, index) => {
          const rowNumber = page.startIndex + index + 1
          const isLast = index === page.lines.length - 1 && emptyRowCount === 0
          const rowClass = isLast ? "row-last" : "row-dotted"
          const { netTotal } = computeCartLinePricing(line)
          const { netTotalKhr } = computeCartLineKhrPricing(line, khrRate)
          const discountText = formatInvoiceLineDiscount(
            line,
            currency,
            khrRate,
          )

          return `<tr class="item-row ${rowClass}">
            <td class="col-no">${rowNumber}</td>
            <td class="col-item">${escapeHtml(line.item.name)}</td>
            <td class="col-qty">${escapeHtml(formatInvoiceQuantity(line))}</td>
            <td class="col-price">${escapeHtml(formatAmount(line.unitPrice))}</td>
            <td class="col-discount">${escapeHtml(discountText)}</td>
            <td class="col-total">${escapeHtml(isKhr ? formatInvoiceKhrAmount(netTotalKhr) : formatAmount(netTotal))}</td>
          </tr>`
        })
        .join("")

      const emptyRowsHtml = Array.from({ length: emptyRowCount })
        .map((_, idx) => {
          const isLast = idx === emptyRowCount - 1
          const rowClass = isLast ? "row-last" : "row-dotted"
          return `<tr class="item-row ${rowClass}">
            <td class="col-no">&nbsp;</td>
            <td class="col-item">&nbsp;</td>
            <td class="col-qty">&nbsp;</td>
            <td class="col-price">&nbsp;</td>
            <td class="col-discount">&nbsp;</td>
            <td class="col-total">&nbsp;</td>
          </tr>`
        })
        .join("")

      const grandTotalCell = page.isLastPage
        ? `<span class="total-val bold">${escapeHtml(formattedTotal)}</span>`
        : `<span class="continue-text">Continue...</span>`

      const paidCell = page.isLastPage
        ? `<span class="paid-val">${escapeHtml(formattedPaid)}</span>`
        : ""
      const balanceCell = page.isLastPage
        ? `<span class="debt-val bold">${escapeHtml(formatAmount(remainingBalance))}</span>`
        : ""

      return `<section class="invoice-page">
        <div class="shop-title">${escapeHtml(cfg.shopTitle)}</div>

        <div class="subheader">
          <div class="shop-address">${escapeHtml(cfg.shopAddress)}</div>
          <div class="invoice-heading">
            ${cfg.invoiceTitleKh ? `<div class="invoice-kh">${escapeHtml(cfg.invoiceTitleKh)}</div>` : ""}
            ${cfg.invoiceTitleEn ? `<div class="invoice-en">${escapeHtml(cfg.invoiceTitleEn)}</div>` : ""}
          </div>
          <div class="shop-phones">
            <div>${escapeHtml(cfg.phoneLine1)}</div>
            <div class="phone-line-2">${escapeHtml(cfg.phoneLine2)}</div>
          </div>
        </div>

        <div class="info-grid">
          <div class="info-box">
            <div class="info-row"><span>អតិថិជន</span><span>:</span><span class="bold">${escapeHtml(sale.customerName)}</span></div>
            <div class="info-row"><span>អាសយដ្ឋាន</span><span>:</span><span>${escapeHtml(sale.customerAddress ?? "")}</span></div>
            <div class="info-row"><span>លេខទូរសព្ទ</span><span>:</span><span>${escapeHtml(sale.customerPhone ?? "")}</span></div>
          </div>
          <div class="info-box">
            <div class="info-row meta-row"><span>Inv. N°</span><span>:</span><span class="bold">${escapeHtml(sale.invoiceNo)}</span></div>
            <div class="info-row meta-row"><span>ថ្ងៃ ខែ ឆ្នាំ</span><span>:</span><span class="bold">${escapeHtml(invoiceDate)}</span></div>
            <div class="info-row meta-row"><span>អ្នកលក់</span><span>:</span><span class="bold">${escapeHtml(sellerName)}</span></div>
          </div>
        </div>

        <table class="items-table">
          <colgroup>
            <col style="width: 6%" />
            <col style="width: 39%" />
            <col style="width: 12%" />
            <col style="width: 13.5%" />
            <col style="width: 13.5%" />
            <col style="width: 16%" />
          </colgroup>
          <thead>
            <tr>
              <th>ល.រ</th>
              <th>មុខទំនិញ</th>
              <th>ចំនួន</th>
              <th>តម្លៃរាយ</th>
              <th>បញ្ចុះតម្លៃ</th>
              <th>តម្លៃសរុប</th>
            </tr>
          </thead>
          <tbody>
            ${dataRowsHtml}
            ${emptyRowsHtml}
          </tbody>
          <tfoot>
            <tr class="summary-row">
              <td colspan="3" rowspan="3" class="footer-left-cell">
                <div class="meta-line">
                  <span class="page-num">Page : ${page.pageNumber}/${page.totalPages}</span>
                  ${cfg.showExchangeRate ? `<span class="exchange-rate">អត្រាប្តូរប្រាក់ $1 = ៛ ${escapeHtml(khrRate.toLocaleString("en-US"))}</span>` : ""}
                </div>
                ${
                  cfg.showBankInfo
                    ? `<div class="bank-row">
                  <div class="qr-box">${qrHtml}</div>
                  <div class="bank-info">
                    ${cfg.bankLabel || cfg.bankAccount ? `<div>${escapeHtml(cfg.bankLabel)}${cfg.bankLabel && cfg.bankAccount ? " : " : ""}${escapeHtml(cfg.bankAccount)}</div>` : ""}
                    ${cfg.bankAccountName ? `<div>Name : ${escapeHtml(cfg.bankAccountName)}</div>` : ""}
                  </div>
                </div>`
                    : ""
                }
                ${cfg.footerNote ? `<div style="margin-top:6px;font-size:10px;line-height:1.35;color:#333;white-space:pre-line;">${escapeHtml(cfg.footerNote)}</div>` : ""}
              </td>
              <td class="summary-label">ប្រាក់សរុប</td>
              <td colspan="2" class="summary-val">${grandTotalCell}</td>
            </tr>
            <tr class="summary-row">
              <td class="summary-label">ប្រាក់ទទួលបាន</td>
              <td colspan="2" class="summary-val">${paidCell}</td>
            </tr>
            <tr class="summary-row">
              <td class="summary-label">ប្រាក់ជំពាក់</td>
              <td colspan="2" class="summary-val">${balanceCell}</td>
            </tr>
          </tfoot>
        </table>

        <div class="signatures">
          <div>${escapeHtml(cfg.sellerSignatureLabel)}</div>
          <div>${escapeHtml(cfg.receiverSignatureLabel)}</div>
        </div>
      </section>`
    })
    .join("")

  const printWindow = window.open("", "_blank", "width=760,height=960")
  if (!printWindow) {
    window.print()
    return false
  }

  printWindow.document.write(`<!DOCTYPE html>
<html lang="km">
  <head>
    <meta charset="utf-8" />
    <title>Invoice ${escapeHtml(sale.invoiceNo)}</title>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Kantumruy+Pro:wght@400;500;600;700&family=Moul&display=swap" rel="stylesheet" />
    <style>
      @page {
        size: A5 portrait;
        margin: 6mm;
      }
      * {
        box-sizing: border-box;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }
      html, body {
        margin: 0;
        padding: 0;
        background: #ffffff;
        color: #111111;
        font-family: 'Kantumruy Pro', 'Khmer OS Siemreap', 'Khmer OS Battambang', system-ui, sans-serif;
        font-size: 11px;
        line-height: 1.35;
      }
      .invoice-page {
        width: 100%;
        max-width: 136mm;
        margin: 0 auto;
        page-break-after: always;
        break-after: page;
      }
      .invoice-page:last-child {
        page-break-after: auto;
        break-after: auto;
      }
      .shop-title {
        text-align: center;
        font-family: 'Moul', 'Khmer OS Muol Light', serif;
        font-size: 15px;
        line-height: 1.4;
        color: ${escapeHtml(cfg.headerTextColor)};
      }
      .subheader {
        margin-top: 3px;
        display: grid;
        grid-template-columns: 1fr auto 1fr;
        align-items: start;
        gap: 6px;
        font-size: 10.5px;
      }
      .shop-address {
        padding-top: 2px;
        font-weight: 500;
      }
      .invoice-heading {
        text-align: center;
        color: ${escapeHtml(cfg.headerTextColor)};
      }
      .invoice-kh {
        font-family: 'Moul', 'Khmer OS Muol Light', serif;
        font-size: 13px;
        line-height: 1.35;
      }
      .invoice-en {
        font-size: 11.5px;
        font-weight: 700;
        letter-spacing: 0.06em;
      }
      .shop-phones {
        padding-top: 2px;
        text-align: right;
        font-weight: 600;
        font-variant-numeric: tabular-nums;
      }
      .phone-line-2 {
        margin-top: 2px;
        text-align: left;
        padding-left: 16px;
      }
      .info-grid {
        margin-top: 5px;
        display: grid;
        grid-template-columns: 1fr 48mm;
        gap: 6px;
      }
      .info-box {
        border: 1px solid ${escapeHtml(cfg.borderColor)};
        padding: 4px 7px;
        font-size: 10.5px;
        line-height: 1.5;
      }
      .info-row {
        display: grid;
        grid-template-columns: 58px 8px 1fr;
        align-items: baseline;
      }
      .info-row.meta-row {
        grid-template-columns: 56px 8px 1fr;
      }
      .bold {
        font-weight: 700;
      }
      .items-table {
        margin-top: 6px;
        width: 100%;
        table-layout: fixed;
        border-collapse: collapse;
        font-size: 10.5px;
      }
      .items-table thead th {
        height: 24px;
        border: 1px solid ${escapeHtml(cfg.borderColor)};
        background-color: ${escapeHtml(cfg.tableHeaderBgColor)};
        color: ${escapeHtml(cfg.tableHeaderTextColor)};
        text-align: center;
        font-weight: 700;
        padding: 2px 4px;
      }
      .items-table tbody tr.item-row {
        height: 23px;
      }
      .items-table tbody td {
        border-left: 1px solid ${escapeHtml(cfg.borderColor)};
        border-right: 1px solid ${escapeHtml(cfg.borderColor)};
        padding: 1px 5px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .items-table tbody tr.row-dotted td {
        border-bottom: 1px dotted #333333;
      }
      .items-table tbody tr.row-last td {
        border-bottom: 1px solid ${escapeHtml(cfg.borderColor)};
      }
      .col-no {
        text-align: center;
        font-variant-numeric: tabular-nums;
      }
      .col-item {
        text-align: left;
      }
      .col-qty {
        text-align: center;
        font-variant-numeric: tabular-nums;
      }
      .col-price, .col-total {
        text-align: right;
        font-variant-numeric: tabular-nums;
        color: ${escapeHtml(cfg.priceTextColor)};
        font-weight: 500;
      }
      .col-discount {
        text-align: right;
        font-variant-numeric: tabular-nums;
        color: ${escapeHtml(cfg.discountTextColor)};
        font-weight: 500;
      }
      .total-val {
        color: ${escapeHtml(cfg.totalTextColor)};
      }
      .paid-val {
        color: ${escapeHtml(cfg.paidTextColor)};
      }
      .debt-val {
        color: ${escapeHtml(cfg.debtTextColor)};
      }
      .items-table tfoot tr.summary-row {
        height: 23px;
      }
      .footer-left-cell {
        vertical-align: top;
        border: 0;
        padding: 5px 8px 0 2px;
      }
      .meta-line {
        display: flex;
        flex-wrap: wrap;
        gap: 12px;
        font-size: 10px;
      }
      .page-num {
        font-style: italic;
      }
      .exchange-rate {
        font-weight: 600;
        font-variant-numeric: tabular-nums;
      }
      .bank-row {
        margin-top: 7px;
        display: flex;
        align-items: center;
        gap: 10px;
      }
      .qr-box svg, .qr-img {
        width: 68px;
        height: 68px;
        display: block;
      }
      .bank-info {
        font-size: 10.5px;
        font-weight: 700;
        line-height: 1.55;
        font-variant-numeric: tabular-nums;
      }
      .summary-label {
        border: 1px solid ${escapeHtml(cfg.borderColor)};
        text-align: center;
        font-weight: 600;
        padding: 1px 4px;
      }
      .summary-val {
        border: 1px solid ${escapeHtml(cfg.borderColor)};
        text-align: right;
        padding: 1px 6px;
        font-variant-numeric: tabular-nums;
      }
      .continue-text {
        font-style: italic;
      }
      .signatures {
        margin-top: 16px;
        display: grid;
        grid-template-columns: 1fr 1fr;
        text-align: center;
        font-size: 11px;
        font-weight: 700;
      }
      @media screen {
        body {
          background: #f1f5f9;
          padding: 16px;
        }
        .invoice-page {
          background: #ffffff;
          padding: 14px 18px 20px;
          margin-bottom: 16px;
          box-shadow: 0 1px 4px rgba(0,0,0,0.12);
        }
      }
    </style>
  </head>
  <body>
    ${pagesHtml}
    <script>
      window.onload = function() {
        if (document.fonts && document.fonts.ready) {
          document.fonts.ready.then(function() {
            window.print();
          });
        } else {
          window.print();
        }
      };
    </script>
  </body>
</html>`)
  printWindow.document.close()
  return true
}
