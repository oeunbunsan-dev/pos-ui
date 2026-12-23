"use client"

import * as React from "react"
import { Printer } from "lucide-react"

import { Button } from "@/components/ui/button"

// Standard Code 128 bar/space width patterns (indices 0..106)
const CODE128_PATTERNS = [
  "212222", "222122", "222221", "121223", "121322", "131222", "122213", "122312",
  "132212", "221213", "221312", "231212", "112232", "122132", "122231", "113222",
  "123122", "123221", "223211", "221132", "221231", "213212", "223112", "312131",
  "311222", "321122", "321221", "312212", "322112", "322211", "212123", "212321",
  "232121", "111323", "131123", "131321", "112313", "132113", "132311", "211313",
  "231113", "231311", "112133", "112331", "132131", "113123", "113321", "133121",
  "313121", "211331", "231131", "213113", "213311", "213131", "311123", "311321",
  "331121", "312113", "312311", "332111", "314111", "221411", "431111", "111224",
  "111422", "121124", "121421", "141122", "141221", "112214", "112412", "122114",
  "122411", "142112", "142211", "241211", "221114", "413111", "241112", "134111",
  "111242", "121142", "121241", "114212", "124112", "124211", "411212", "421112",
  "421211", "212141", "214121", "412121", "111143", "111341", "131141", "114113",
  "114311", "411113", "411311", "113141", "114131", "311141", "411131", "211412",
  "211214", "211232", "2331112",
] as const

interface BarcodeBar {
  x: number
  width: number
}

export function encodeCode128B(value: string): { bars: BarcodeBar[]; totalWidth: number } | null {
  const clean = value.trim()
  if (!clean) return null

  const codes: number[] = [104] // Start Code B
  let checksum = 104

  for (let i = 0; i < clean.length; i += 1) {
    const charCode = clean.charCodeAt(i)
    if (charCode < 32 || charCode > 126) return null
    const code = charCode - 32
    codes.push(code)
    checksum += code * (i + 1)
  }

  codes.push(checksum % 103)
  codes.push(106) // Stop pattern

  const bars: BarcodeBar[] = []
  let x = 10 // quiet zone

  for (const code of codes) {
    const pattern = CODE128_PATTERNS[code]
    for (let i = 0; i < pattern.length; i += 1) {
      const width = Number(pattern[i])
      if (i % 2 === 0) {
        bars.push({ x, width })
      }
      x += width
    }
  }

  return { bars, totalWidth: x + 10 }
}

export type BarcodeLabelPreset =
  | "thermal-40x30"
  | "thermal-50x30"
  | "thermal-35x22"
  | "a4-grid"

export interface BarcodeStickerItem {
  code: string
  itemName?: string
  price?: number | string
  copies?: number
}

export interface BarcodePrintOptions {
  preset?: BarcodeLabelPreset
  storeName?: string
  showStoreName?: boolean
  showUsdPrice?: boolean
  showKhrPrice?: boolean
  khrRate?: number
}

const THERMAL_DIMENSIONS: Record<
  Exclude<BarcodeLabelPreset, "a4-grid">,
  { widthMm: number; heightMm: number; svgHeightMm: number; fontPx: number }
> = {
  "thermal-40x30": { widthMm: 40, heightMm: 30, svgHeightMm: 11, fontPx: 8.5 },
  "thermal-50x30": { widthMm: 50, heightMm: 30, svgHeightMm: 12, fontPx: 9.5 },
  "thermal-35x22": { widthMm: 35, heightMm: 22, svgHeightMm: 8, fontPx: 7.5 },
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
}

function buildBarcodeSvgMarkup(code: string): string | null {
  const encoded = encodeCode128B(code)
  if (!encoded) return null

  const rects = encoded.bars
    .map(
      (bar) =>
        `<rect x="${bar.x}" y="3" width="${bar.width}" height="38" fill="#000000" />`
    )
    .join("")

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${encoded.totalWidth} 44" preserveAspectRatio="none" role="img" aria-label="Barcode ${escapeHtml(code)}"><rect x="0" y="0" width="${encoded.totalWidth}" height="44" fill="#ffffff" />${rects}</svg>`
}

export function printBarcodeStickers(
  items: BarcodeStickerItem[],
  options: BarcodePrintOptions = {},
): boolean {
  const {
    preset = "thermal-40x30",
    storeName = "",
    showStoreName = false,
    showUsdPrice = true,
    showKhrPrice = true,
    khrRate = 4100,
  } = options

  const validCards: string[] = []

  for (const item of items) {
    const cleanCode = item.code.trim()
    const svgMarkup = buildBarcodeSvgMarkup(cleanCode)
    if (!svgMarkup) continue

    const parsedPrice =
      typeof item.price === "number"
        ? item.price
        : Number.parseFloat(item.price ?? "")
    const hasPrice = Number.isFinite(parsedPrice)
    const usdText = hasPrice && showUsdPrice ? `$${parsedPrice.toFixed(2)}` : ""
    const khrText =
      hasPrice && showKhrPrice
        ? `${(Math.round((parsedPrice * khrRate) / 100) * 100).toLocaleString()} ៛`
        : ""
    const priceHtml =
      usdText || khrText
        ? `<div class="price">${usdText}${usdText && khrText ? " " : ""}${khrText ? `<span class="khr">${usdText ? `(${khrText})` : khrText}</span>` : ""}</div>`
        : ""

    const cardHtml = `<div class="sticker">
      ${showStoreName && storeName.trim() ? `<div class="store">${escapeHtml(storeName.trim())}</div>` : ""}
      ${item.itemName ? `<div class="name">${escapeHtml(item.itemName)}</div>` : ""}
      ${priceHtml}
      <div class="barcode">${svgMarkup}</div>
      <div class="code">${escapeHtml(cleanCode)}</div>
    </div>`

    const copies = Math.max(1, Math.min(500, Math.floor(item.copies ?? 1)))
    for (let c = 0; c < copies; c += 1) {
      validCards.push(cardHtml)
    }
  }

  if (validCards.length === 0) return false

  const isThermal = preset !== "a4-grid"
  const thermal = isThermal ? THERMAL_DIMENSIONS[preset] : null

  const printWindow = window.open("", "_blank", "width=760,height=600")
  if (!printWindow) return false

  const styles = isThermal && thermal
    ? `
      @page { size: ${thermal.widthMm}mm ${thermal.heightMm}mm; margin: 0; }
      * { box-sizing: border-box; margin: 0; padding: 0; }
      html, body { width: ${thermal.widthMm}mm; font-family: system-ui, -apple-system, sans-serif; background: #fff; }
      .sticker {
        width: ${thermal.widthMm}mm;
        height: ${thermal.heightMm}mm;
        padding: 1.5mm 2mm;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        text-align: center;
        overflow: hidden;
        page-break-after: always;
        break-after: page;
      }
      .sticker:last-child { page-break-after: auto; break-after: auto; }
      .store { font-size: ${Math.max(6.5, thermal.fontPx - 1.5)}px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; color: #334155; max-width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .name { font-size: ${thermal.fontPx}px; font-weight: 700; line-height: 1.15; max-width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-top: 0.5mm; }
      .price { font-size: ${thermal.fontPx}px; font-weight: 700; line-height: 1.15; margin: 0.4mm 0; }
      .khr { font-weight: 500; font-size: ${Math.max(6.5, thermal.fontPx - 1)}px; color: #334155; }
      .barcode { width: 100%; display: flex; justify-content: center; }
      svg { width: 96%; height: ${thermal.svgHeightMm}mm; display: block; }
      .code { font-family: monospace; font-size: ${Math.max(7, thermal.fontPx - 1)}px; letter-spacing: 0.08em; margin-top: 0.4mm; }
      @media screen {
        body { width: auto; padding: 16px; display: flex; flex-wrap: wrap; gap: 10px; background: #f8fafc; }
        .sticker { border: 1px dashed #94a3b8; border-radius: 4px; background: #fff; }
      }
    `
    : `
      @page { size: A4; margin: 8mm; }
      * { box-sizing: border-box; }
      body { font-family: system-ui, -apple-system, sans-serif; margin: 12px; background: #fff; }
      .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4mm; }
      .sticker {
        border: 1px dashed #cbd5e1;
        border-radius: 4px;
        padding: 3mm 2.5mm;
        text-align: center;
        page-break-inside: avoid;
        break-inside: avoid;
      }
      .store { font-size: 9px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; color: #475569; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .name { font-size: 11px; font-weight: 600; margin-top: 1px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .price { font-size: 11px; font-weight: 700; margin: 2px 0 3px; }
      .khr { font-weight: 500; color: #475569; font-size: 9.5px; }
      .code { font-family: monospace; font-size: 10px; letter-spacing: 0.08em; margin-top: 2px; }
      svg { width: 100%; height: 38px; display: block; }
      @media print {
        body { margin: 0; }
        .sticker { border: 0.5pt solid #e2e8f0; }
      }
    `

  const bodyContent = isThermal
    ? validCards.join("")
    : `<div class="grid">${validCards.join("")}</div>`

  printWindow.document.write(`<!DOCTYPE html>
<html>
  <head>
    <title>Barcode Labels (${validCards.length})</title>
    <style>${styles}</style>
  </head>
  <body>
    ${bodyContent}
    <script>window.onload = function() { window.print(); window.close(); };</script>
  </body>
</html>`)
  printWindow.document.close()
  return true
}

interface BarcodeStickerProps {
  code: string
  itemName?: string
  price?: string
  khrRate?: number
  printLabel: string
}

export function BarcodeSticker({
  code,
  itemName,
  price,
  khrRate,
  printLabel,
}: BarcodeStickerProps) {
  const encoded = React.useMemo(() => encodeCode128B(code), [code])

  if (!encoded) return null

  const handlePrint = () => {
    printBarcodeStickers([{ code, itemName, price }], { khrRate })
  }

  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border bg-muted/30 px-3 py-2.5">
      <div className="flex min-w-0 flex-1 flex-col items-center">
        <svg
          viewBox={`0 0 ${encoded.totalWidth} 44`}
          className="h-10 w-full max-w-[220px] text-foreground"
          role="img"
          aria-label={`Barcode ${code}`}
        >
          <rect
            x="0"
            y="0"
            width={encoded.totalWidth}
            height="44"
            fill="white"
          />
          {encoded.bars.map((bar, index) => (
            <rect
              key={index}
              x={bar.x}
              y="3"
              width={bar.width}
              height="38"
              fill="#000000"
            />
          ))}
        </svg>
        <span className="mt-1 font-mono text-[11px] tracking-widest text-muted-foreground">
          {code.trim()}
        </span>
      </div>

      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={handlePrint}
        className="shrink-0 gap-1.5"
      >
        <Printer className="size-3.5" />
        <span>{printLabel}</span>
      </Button>
    </div>
  )
}
