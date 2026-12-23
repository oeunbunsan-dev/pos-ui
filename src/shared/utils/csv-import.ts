import { parseXlsxWorkbook, type XlsxSheet } from "./xlsx-reader"

export type ImportSheetData = XlsxSheet

export type ImportFieldKey =
  | "name"
  | "upc"
  | "sourceNo"
  | "baseUnit"
  | "costPrice"
  | "sellingPrice"
  | "quantity"
  | "totalUsd"
  | "categoryFullPath"
  | "notes"

export type ColumnMapping = Record<ImportFieldKey, number>

export interface AutoDetectResult {
  headerRowIndex: number
  headers: string[]
  mapping: ColumnMapping
  confidence: "high" | "medium" | "low"
  isErpNoAsSku: boolean
}

export interface ParseWithMappingResult {
  rows: ParsedCsvRow[]
  skippedSummaryRows: number
  detectedSheetTotal: number | null
}

export function createEmptyColumnMapping(): ColumnMapping {
  return {
    name: -1,
    upc: -1,
    sourceNo: -1,
    baseUnit: -1,
    costPrice: -1,
    sellingPrice: -1,
    quantity: -1,
    totalUsd: -1,
    categoryFullPath: -1,
    notes: -1,
  }
}

export function indexToExcelCol(index: number): string {
  let n = index + 1
  let result = ""
  while (n > 0) {
    const rem = (n - 1) % 26
    result = String.fromCharCode(65 + rem) + result
    n = Math.floor((n - 1) / 26)
  }
  return result
}

export interface ParsedCsvRow {
  rowKey: string
  sourceNo: string
  name: string
  upc: string
  categoryFullPath: string
  baseUnit: string
  costPrice: number
  sellingPrice: number
  quantity: number | null
  totalUsd: number | null
  notes: string
  needsReview: boolean
  warnings: CsvRowWarning[]
}

export type CsvRowWarning =
  | "ocr_uncertain"
  | "math_mismatch"
  | "duplicate_name"
  | "duplicate_price_diff"
  | "missing_cost_price"
  | "missing_selling_price"
  | "missing_unit"

const OCR_UNCERTAIN_PATTERNS = [
  /\.\.\./,
  /…/,
  /អានមិនច្បាស់/,
  /អានតាមរូបភាព/,
  /ក្នុងវង់ក្រចក/,
  /\?\?/,
  /\bunclear\b/i,
  /\bunreadable\b/i,
]

const UNIT_NOTE_PATTERN =
  /\s*\(([^)]*(?:អានតាមរូបភាព|អានមិនច្បាស់|ocr|approx)[^)]*)\)\s*/gi

const INVISIBLE_CHARS_PATTERN = /[\u200B-\u200D\uFEFF]/g

export function cleanInvisibleSpaces(value: string): string {
  return value.replace(INVISIBLE_CHARS_PATTERN, "").replace(/\s+/g, " ").trim()
}

function detectCsvDelimiter(text: string): string {
  const sampleLines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 5)
  if (sampleLines.length === 0) return ","

  const candidates = [",", "\t", ";"] as const
  let best = ","
  let bestScore = -1

  for (const delim of candidates) {
    let score = 0
    for (const line of sampleLines) {
      let inQuotes = false
      let count = 0
      for (let i = 0; i < line.length; i += 1) {
        const ch = line[i]
        if (ch === '"') inQuotes = !inQuotes
        else if (!inQuotes && ch === delim) count += 1
      }
      score += count
    }
    if (score > bestScore) {
      bestScore = score
      best = delim
    }
  }

  return bestScore > 0 ? best : ","
}

export function parseCsvMatrix(text: string): string[][] {
  const cleaned = text.replace(/^\uFEFF/, "")
  const delimiter = detectCsvDelimiter(cleaned)
  const rows: string[][] = []
  let currentRow: string[] = []
  let currentField = ""
  let inQuotes = false

  for (let i = 0; i < cleaned.length; i += 1) {
    const ch = cleaned[i]
    const next = cleaned[i + 1]

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentField += '"'
        i += 1
      } else if (ch === '"') {
        inQuotes = false
      } else {
        currentField += ch
      }
    } else if (ch === '"') {
      inQuotes = true
    } else if (ch === delimiter) {
      currentRow.push(currentField.trim())
      currentField = ""
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && next === "\n") {
        i += 1
      }
      currentRow.push(currentField.trim())
      if (currentRow.some((cell) => cell.length > 0)) {
        rows.push(currentRow)
      }
      currentRow = []
      currentField = ""
    } else {
      currentField += ch
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField.trim())
    if (currentRow.some((cell) => cell.length > 0)) {
      rows.push(currentRow)
    }
  }

  return rows
}

export function normalizeCsvHeader(header: string): string {
  return header
    .replace(/^\uFEFF/, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
}

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

export function isOcrUncertainText(value: string): boolean {
  return OCR_UNCERTAIN_PATTERNS.some((pattern) => pattern.test(value))
}

export function cleanUnitText(rawUnit: string): {
  unit: string
  extractedNote: string
} {
  const trimmed = cleanInvisibleSpaces(rawUnit)
  if (!trimmed) return { unit: "", extractedNote: "" }

  const notes: string[] = []
  const cleaned = trimmed
    .replace(UNIT_NOTE_PATTERN, (_match, inner: string) => {
      notes.push(inner.trim())
      return " "
    })
    .trim()

  return {
    unit: cleaned,
    extractedNote: notes.join("; "),
  }
}

export function recomputeRowWarnings(rows: ParsedCsvRow[]): ParsedCsvRow[] {
  const nameGroups = new Map<string, ParsedCsvRow[]>()
  for (const row of rows) {
    const key = row.name.trim().toLowerCase()
    if (!key) continue
    const list = nameGroups.get(key) ?? []
    list.push(row)
    nameGroups.set(key, list)
  }

  return rows.map((row) => {
    const warnings: CsvRowWarning[] = []
    if (
      isOcrUncertainText(row.name) ||
      isOcrUncertainText(row.baseUnit) ||
      isOcrUncertainText(row.notes)
    ) {
      warnings.push("ocr_uncertain")
    }

    if (row.costPrice <= 0) {
      warnings.push("missing_cost_price")
    }

    if (
      row.totalUsd !== null &&
      row.quantity !== null &&
      row.quantity > 0 &&
      Math.abs(roundMoney(row.quantity * row.costPrice) - roundMoney(row.totalUsd)) > 0.02
    ) {
      warnings.push("math_mismatch")
    }

    const group = nameGroups.get(row.name.trim().toLowerCase()) ?? []
    if (group.length > 1) {
      const distinctPrices = new Set(group.map((g) => roundMoney(g.costPrice)))
      if (distinctPrices.size > 1) {
        warnings.push("duplicate_price_diff")
      } else {
        warnings.push("duplicate_name")
      }
    }

    if (row.sellingPrice <= 0) {
      warnings.push("missing_selling_price")
    }

    if (!row.baseUnit.trim()) {
      warnings.push("missing_unit")
    }

    return {
      ...row,
      warnings,
    }
  })
}

export interface ParseInvoiceCsvOptions {
  defaultCategory: string
  defaultBaseUnit?: string
  markupPercent?: number
}

function normalizeUnicodeHeader(header: string): string {
  return header
    .replace(/^\uFEFF/, "")
    .replace(INVISIBLE_CHARS_PATTERN, "")
    .toLowerCase()
    .replace(/[\s()[\]{}$%.,:/\\#_-]+/g, "")
}

const NAME_EXACT_ALIASES = [
  "name",
  "itemname",
  "productname",
  "product",
  "description",
  "itemdescription",
  "goods",
  "nameofgoods",
  "goodsname",
  "item",
  "items",
  "title",
  "particulars",
  "merchandise",
  "productdescription",
  "ឈ្មោះ",
  "ឈ្មោះទំនិញ",
  "មុខទំនិញ",
  "បរិយាយ",
]

const NAME_CONTAINS_KEYWORDS = ["nameofgoods", "itemname", "productname", "description", "goods", "ឈ្មោះទំនិញ", "មុខទំនិញ"]

const SOURCE_NO_ALIASES = ["sourceno", "lineno", "row", "index", "seq", "srno", "slno", "លរ"]
const PLAIN_NO_ALIASES = ["no", "num", "number"]

const UPC_ALIASES = [
  "upc",
  "upceanisbn",
  "barcode",
  "ean",
  "sku",
  "code",
  "itemno",
  "itemcode",
  "productcode",
  "partno",
  "partnumber",
  "កូដ",
  "បាកូដ",
]

const CATEGORY_ALIASES = [
  "categoryfullpath",
  "category",
  "categoryname",
  "group",
  "department",
  "ប្រភេទ",
]

const UNIT_ALIASES = [
  "unit",
  "baseunit",
  "unitname",
  "uom",
  "unitofmeasurecode",
  "unitofmeasure",
  "pkg",
  "pack",
  "packing",
  "ឯកតា",
  "ខ្នាត",
]

const COST_EXACT_ALIASES = [
  "costprice",
  "cost",
  "unitcost",
  "unitpriceusd",
  "unitpriceinclvat",
  "unitpriceexclvat",
  "purchaseprice",
  "buyprice",
  "costusd",
  "rate",
  "unitrate",
  "តម្លៃរាយ",
  "តម្លៃឯកតា",
  "តម្លៃទិញ",
]

const SELLING_ALIASES = [
  "sellingprice",
  "saleprice",
  "retailprice",
  "sellingpriceusd",
  "តម្លៃលក់",
]

const GENERIC_PRICE_ALIASES = ["price", "unitprice", "priceusd", "តម្លៃ"]

const QTY_ALIASES = [
  "quantity",
  "qty",
  "qnty",
  "stock",
  "count",
  "orderqty",
  "receivedqty",
  "បរិមាណ",
  "ចំនួន",
]

const TOTAL_ALIASES = [
  "totalusd",
  "total",
  "linetotal",
  "amount",
  "amountusd",
  "subtotal",
  "totalprice",
  "totalcost",
  "lineamountinclvat",
  "lineamountexclvat",
  "lineamount",
  "extprice",
  "extendedprice",
  "សរុប",
  "ទឹកប្រាក់",
  "តម្លៃសរុប",
]

const NOTES_ALIASES = [
  "notes",
  "note",
  "remark",
  "remarks",
  "comment",
  "comments",
  "locationcode",
  "ផ្សេងៗ",
  "កំណត់ចំណាំ",
]

const SUMMARY_ROW_PATTERN =
  /^(?:grand\s*)?(?:sub\s*)?(?:total|sum|balance|vat|tax|discount|shipping|delivery|net\s*amount|amount\s*due|សរុប|សរុបរួម|បញ្ចុះតម្លៃ)(?:\s*[:：\-])?$/i

function isSummaryLabel(value: string): boolean {
  const cleaned = cleanInvisibleSpaces(value)
  if (!cleaned) return false
  return SUMMARY_ROW_PATTERN.test(cleaned)
}

function matchHeaderAliases(
  asciiHeaders: string[],
  unicodeHeaders: string[],
  aliases: string[],
  usedCols: Set<number>,
  containsKeywords: string[] = [],
): number {
  for (let i = 0; i < asciiHeaders.length; i += 1) {
    if (usedCols.has(i)) continue
    const a = asciiHeaders[i] ?? ""
    const u = unicodeHeaders[i] ?? ""
    if ((a && aliases.includes(a)) || (u && aliases.includes(u))) {
      return i
    }
  }

  if (containsKeywords.length > 0) {
    for (let i = 0; i < asciiHeaders.length; i += 1) {
      if (usedCols.has(i)) continue
      const a = asciiHeaders[i] ?? ""
      const u = unicodeHeaders[i] ?? ""
      if (
        containsKeywords.some(
          (kw) => (a && a.includes(kw)) || (u && u.includes(kw)),
        )
      ) {
        return i
      }
    }
  }

  return -1
}

function mapHeadersForRow(
  rawRow: string[],
  preferInvoiceStyle: boolean,
): {
  mapping: ColumnMapping
  score: number
  isErpNoAsSku: boolean
} {
  const asciiHeaders = rawRow.map(normalizeCsvHeader)
  const unicodeHeaders = rawRow.map(normalizeUnicodeHeader)
  const used = new Set<number>()
  const mapping = createEmptyColumnMapping()
  let score = 0

  const assign = (field: ImportFieldKey, idx: number, weight: number) => {
    if (idx >= 0 && !used.has(idx)) {
      mapping[field] = idx
      used.add(idx)
      score += weight
    }
  }

  const nameIdx = matchHeaderAliases(
    asciiHeaders,
    unicodeHeaders,
    NAME_EXACT_ALIASES,
    used,
    NAME_CONTAINS_KEYWORDS,
  )
  assign("name", nameIdx, 4)

  const explicitUpcIdx = matchHeaderAliases(asciiHeaders, unicodeHeaders, UPC_ALIASES, used)
  const explicitSourceNoIdx = matchHeaderAliases(
    asciiHeaders,
    unicodeHeaders,
    SOURCE_NO_ALIASES,
    used,
  )
  const plainNoIdx = matchHeaderAliases(asciiHeaders, unicodeHeaders, PLAIN_NO_ALIASES, used)

  const isErpNoAsSku =
    explicitUpcIdx === -1 &&
    plainNoIdx !== -1 &&
    (asciiHeaders.includes("description") ||
      asciiHeaders.includes("unitofmeasurecode") ||
      asciiHeaders.includes("type"))

  if (explicitUpcIdx !== -1) {
    assign("upc", explicitUpcIdx, 2)
  } else if (isErpNoAsSku) {
    assign("upc", plainNoIdx, 2)
  }

  if (explicitSourceNoIdx !== -1) {
    assign("sourceNo", explicitSourceNoIdx, 1.5)
  } else if (!isErpNoAsSku && plainNoIdx !== -1) {
    assign("sourceNo", plainNoIdx, 1.5)
  }

  assign(
    "categoryFullPath",
    matchHeaderAliases(asciiHeaders, unicodeHeaders, CATEGORY_ALIASES, used),
    1.5,
  )
  assign(
    "baseUnit",
    matchHeaderAliases(asciiHeaders, unicodeHeaders, UNIT_ALIASES, used),
    2,
  )
  assign(
    "quantity",
    matchHeaderAliases(asciiHeaders, unicodeHeaders, QTY_ALIASES, used, ["qty", "quantity"]),
    2.5,
  )
  assign(
    "totalUsd",
    matchHeaderAliases(asciiHeaders, unicodeHeaders, TOTAL_ALIASES, used, ["amount", "total"]),
    2,
  )

  const explicitCostIdx = matchHeaderAliases(
    asciiHeaders,
    unicodeHeaders,
    COST_EXACT_ALIASES,
    used,
    ["unitcost", "costprice", "unitprice"],
  )
  const explicitSellingIdx = matchHeaderAliases(
    asciiHeaders,
    unicodeHeaders,
    SELLING_ALIASES,
    used,
  )
  const genericPriceIdx = matchHeaderAliases(
    asciiHeaders,
    unicodeHeaders,
    GENERIC_PRICE_ALIASES,
    used,
    ["price"],
  )

  const isInvoiceStyle =
    preferInvoiceStyle ||
    explicitCostIdx !== -1 ||
    mapping.totalUsd !== -1 ||
    mapping.sourceNo !== -1 ||
    isErpNoAsSku

  if (explicitCostIdx !== -1) {
    assign("costPrice", explicitCostIdx, 2.5)
  } else if (isInvoiceStyle && genericPriceIdx !== -1) {
    assign("costPrice", genericPriceIdx, 2)
  }

  if (explicitSellingIdx !== -1) {
    assign("sellingPrice", explicitSellingIdx, 2)
  } else if (!isInvoiceStyle && genericPriceIdx !== -1) {
    assign("sellingPrice", genericPriceIdx, 2)
  }

  assign(
    "notes",
    matchHeaderAliases(asciiHeaders, unicodeHeaders, NOTES_ALIASES, used),
    1,
  )

  return { mapping, score, isErpNoAsSku }
}

export function detectHeaderAndMapping(
  matrix: string[][],
  preferInvoiceStyle = true,
): AutoDetectResult {
  if (matrix.length === 0) {
    return {
      headerRowIndex: -1,
      headers: [],
      mapping: createEmptyColumnMapping(),
      confidence: "low",
      isErpNoAsSku: false,
    }
  }

  const scanLimit = Math.min(matrix.length, 20)
  let bestIdx = -1
  let bestScore = -1
  let bestMapping = createEmptyColumnMapping()
  let bestIsErp = false

  for (let i = 0; i < scanLimit; i += 1) {
    const row = matrix[i] ?? []
    const nonEmptyCount = row.filter((c) => cleanInvisibleSpaces(c).length > 0).length
    if (nonEmptyCount === 0) continue

    const result = mapHeadersForRow(row, preferInvoiceStyle)
    // Prefer rows that actually match multiple columns over single-cell title banners
    const effectiveScore = nonEmptyCount >= 2 ? result.score : result.score * 0.5
    if (effectiveScore > bestScore) {
      bestScore = effectiveScore
      bestIdx = i
      bestMapping = result.mapping
      bestIsErp = result.isErpNoAsSku
    }
  }

  if (bestIdx === -1 || bestScore <= 0) {
    // Fallback: pick first row with >= 2 non-empty cells (or row 0) so user can map manually
    const fallbackIdx = matrix.findIndex(
      (row) => row.filter((c) => cleanInvisibleSpaces(c).length > 0).length >= 2,
    )
    const chosenIdx = fallbackIdx >= 0 ? fallbackIdx : 0
    return {
      headerRowIndex: chosenIdx,
      headers: matrix[chosenIdx] ?? [],
      mapping: createEmptyColumnMapping(),
      confidence: "low",
      isErpNoAsSku: false,
    }
  }

  const hasName = bestMapping.name >= 0
  const hasCostOrTotal = bestMapping.costPrice >= 0 || bestMapping.totalUsd >= 0
  const hasQty = bestMapping.quantity >= 0

  const confidence: AutoDetectResult["confidence"] =
    hasName && (hasCostOrTotal || hasQty) && bestScore >= 6
      ? "high"
      : hasName
        ? "medium"
        : "low"

  return {
    headerRowIndex: bestIdx,
    headers: matrix[bestIdx] ?? [],
    mapping: bestMapping,
    confidence,
    isErpNoAsSku: bestIsErp,
  }
}

export function parseImportMatrixWithMapping(
  matrix: string[][],
  headerRowIndex: number,
  mapping: ColumnMapping,
  options: ParseInvoiceCsvOptions,
): ParseWithMappingResult {
  if (matrix.length === 0 || mapping.name < 0) {
    return { rows: [], skippedSummaryRows: 0, detectedSheetTotal: null }
  }

  const startRow = headerRowIndex >= 0 ? headerRowIndex + 1 : 0
  const markupMultiplier =
    options.markupPercent && options.markupPercent > 0
      ? 1 + options.markupPercent / 100
      : 0

  const parsed: ParsedCsvRow[] = []
  let skippedSummaryRows = 0
  let detectedSheetTotal: number | null = null

  for (let i = startRow; i < matrix.length; i += 1) {
    const cols = matrix[i] ?? []
    const rawName = cleanInvisibleSpaces(cols[mapping.name] ?? "")
    const firstNonEmptyCell = cleanInvisibleSpaces(
      cols.find((c) => cleanInvisibleSpaces(c).length > 0) ?? "",
    )

    const rawTotalStr =
      mapping.totalUsd >= 0 ? (cols[mapping.totalUsd] ?? "").trim() : ""
    const parsedTotalVal =
      rawTotalStr === ""
        ? null
        : Number.parseFloat(rawTotalStr.replace(/[^0-9.-]/g, ""))
    const validTotal =
      parsedTotalVal !== null && Number.isFinite(parsedTotalVal)
        ? roundMoney(parsedTotalVal)
        : null

    // Detect summary/total rows (e.g. "TOTAL" in col A with empty name, or "TOTAL" in name col)
    const isSummary =
      isSummaryLabel(firstNonEmptyCell) || isSummaryLabel(rawName)
    if (isSummary) {
      skippedSummaryRows += 1
      if (validTotal !== null && validTotal > 0) {
        detectedSheetTotal = validTotal
      }
      continue
    }

    if (!rawName) continue

    const sourceNo =
      mapping.sourceNo >= 0
        ? cleanInvisibleSpaces(cols[mapping.sourceNo] ?? "")
        : String(parsed.length + 1)
    const rawUpc =
      mapping.upc >= 0 ? cleanInvisibleSpaces(cols[mapping.upc] ?? "") : ""
    const rawCategory =
      mapping.categoryFullPath >= 0
        ? cleanInvisibleSpaces(cols[mapping.categoryFullPath] ?? "")
        : ""
    const rawUnit =
      mapping.baseUnit >= 0 ? (cols[mapping.baseUnit] ?? "").trim() : ""
    const { unit: cleanedUnit, extractedNote } = cleanUnitText(rawUnit)

    const rawCostStr =
      mapping.costPrice >= 0 ? (cols[mapping.costPrice] ?? "") : ""
    const rawCostVal = Number.parseFloat(rawCostStr.replace(/[^0-9.-]/g, ""))

    const rawSellingStr =
      mapping.sellingPrice >= 0 ? (cols[mapping.sellingPrice] ?? "") : ""
    const rawSellingVal = Number.parseFloat(
      rawSellingStr.replace(/[^0-9.-]/g, ""),
    )

    const rawQtyStr =
      mapping.quantity >= 0 ? (cols[mapping.quantity] ?? "").trim() : ""
    const parsedQty =
      rawQtyStr === "" || rawQtyStr.toLowerCase() === "not set"
        ? null
        : Number.parseInt(rawQtyStr.replace(/[^0-9-]/g, ""), 10)
    const quantity =
      parsedQty !== null && Number.isFinite(parsedQty)
        ? Math.max(0, parsedQty)
        : null

    const rawNotes =
      mapping.notes >= 0 ? cleanInvisibleSpaces(cols[mapping.notes] ?? "") : ""
    const combinedNotes = [rawNotes, extractedNote].filter(Boolean).join("; ")

    let costPrice = Number.isFinite(rawCostVal)
      ? Math.max(0, roundMoney(rawCostVal))
      : 0

    // Derive unit cost from line total / quantity if no unit cost column is mapped
    if (
      costPrice === 0 &&
      mapping.costPrice < 0 &&
      validTotal !== null &&
      validTotal > 0 &&
      quantity !== null &&
      quantity > 0
    ) {
      costPrice = roundMoney(validTotal / quantity)
    }

    let sellingPrice = Number.isFinite(rawSellingVal)
      ? Math.max(0, roundMoney(rawSellingVal))
      : 0

    if (sellingPrice === 0 && costPrice > 0 && markupMultiplier > 0) {
      sellingPrice = roundMoney(costPrice * markupMultiplier)
    }

    const ocrFlagged =
      isOcrUncertainText(rawName) ||
      isOcrUncertainText(rawUnit) ||
      isOcrUncertainText(combinedNotes)

    parsed.push({
      rowKey: `row-${i}-${rawUpc || sourceNo || i}`,
      sourceNo,
      name: rawName,
      upc: rawUpc,
      categoryFullPath: rawCategory || options.defaultCategory,
      baseUnit: cleanedUnit || options.defaultBaseUnit || "",
      costPrice,
      sellingPrice,
      quantity,
      totalUsd: validTotal,
      notes: combinedNotes,
      needsReview: ocrFlagged || costPrice <= 0,
      warnings: [],
    })
  }

  return {
    rows: recomputeRowWarnings(parsed),
    skippedSummaryRows,
    detectedSheetTotal,
  }
}

export function parseImportMatrix(
  matrix: string[][],
  options: ParseInvoiceCsvOptions,
): ParsedCsvRow[] {
  if (matrix.length < 2) return []
  const detected = detectHeaderAndMapping(matrix, false)
  if (detected.mapping.name < 0) return []
  return parseImportMatrixWithMapping(
    matrix,
    detected.headerRowIndex,
    detected.mapping,
    options,
  ).rows
}

export function parseImportCsv(
  text: string,
  options: ParseInvoiceCsvOptions,
): ParsedCsvRow[] {
  return parseImportMatrix(parseCsvMatrix(text), options)
}

export async function readImportFileSheets(
  file: File,
): Promise<ImportSheetData[]> {
  const lower = file.name.toLowerCase()
  if (lower.endsWith(".xlsx")) {
    const buffer = await file.arrayBuffer()
    return parseXlsxWorkbook(buffer)
  }

  const text = await file.text()
  const matrix = parseCsvMatrix(text)
  return [{ name: file.name, matrix }]
}

export async function parseImportFile(
  file: File,
  options: ParseInvoiceCsvOptions,
): Promise<ParsedCsvRow[]> {
  const sheets = await readImportFileSheets(file)
  const firstMatrix = sheets[0]?.matrix ?? []
  return parseImportMatrix(firstMatrix, options)
}

export function mergeDuplicateRowsByNameAndPrice(
  rows: ParsedCsvRow[],
): ParsedCsvRow[] {
  const merged: ParsedCsvRow[] = []
  const indexByKey = new Map<string, number>()

  for (const row of rows) {
    const key = `${row.name.trim().toLowerCase()}::${roundMoney(row.costPrice)}`
    const existingIdx = indexByKey.get(key)
    if (existingIdx !== undefined) {
      const target = merged[existingIdx]!
      const nextQty = (target.quantity ?? 0) + (row.quantity ?? 0)
      const nextTotal =
        target.totalUsd !== null || row.totalUsd !== null
          ? roundMoney((target.totalUsd ?? 0) + (row.totalUsd ?? 0))
          : null
      const sourceNos = [target.sourceNo, row.sourceNo].filter(Boolean).join("+")
      merged[existingIdx] = {
        ...target,
        sourceNo: sourceNos,
        quantity: nextQty,
        totalUsd: nextTotal,
        needsReview: target.needsReview || row.needsReview,
        notes: [target.notes, row.notes].filter(Boolean).join("; "),
      }
    } else {
      indexByKey.set(key, merged.length)
      merged.push({ ...row })
    }
  }

  return recomputeRowWarnings(merged)
}
