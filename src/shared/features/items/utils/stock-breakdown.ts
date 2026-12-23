export interface StockUnitLike {
  unitName: string
  conversionFactor: number
  isBaseUnit?: boolean
}

export interface StockBreakdown {
  totalBase: number
  baseUnitName: string
  hasPackagingBreakdown: boolean
  majorUnitName: string | null
  majorUnitCount: number
  majorConversionFactor: number
  remainderBase: number
  /** Human-readable breakdown, e.g. "2 កេស + 10 pcs" or "2 កេស" or "34 pcs" */
  formatted: string
  /** Always in base unit, e.g. "34 pcs" */
  baseFormatted: string
}

/**
 * Formats a base-unit stock quantity into a human-readable breakdown using
 * the largest packaging unit that fits into `quantity`, plus any loose base
 * units remaining.
 *
 * Examples (baseUnit = "pcs", units = [កេស ×12, កន្លះកេស ×6]):
 *  - 34 -> "2 កេស + 10 pcs"
 *  - 24 -> "2 កេស"
 *  - 5  -> "5 pcs"
 *  - 0  -> "0 pcs"
 */
export function formatStockBreakdown(
  quantity: number,
  units?: StockUnitLike[],
  baseUnit?: string
): StockBreakdown {
  const baseUnitName =
    baseUnit?.trim() ||
    units?.find((u) => u.isBaseUnit)?.unitName?.trim() ||
    "pcs"

  const safeQty = Math.max(0, Math.floor(quantity))
  const baseFormatted = `${safeQty.toLocaleString()} ${baseUnitName}`

  const packagingUnits = (units ?? [])
    .filter(
      (u) =>
        !u.isBaseUnit &&
        u.conversionFactor > 1 &&
        u.unitName.trim().length > 0
    )
    .sort((a, b) => b.conversionFactor - a.conversionFactor)

  // Pick the largest packaging unit that fits at least once into safeQty
  const majorUnit = packagingUnits.find((u) => safeQty >= u.conversionFactor)

  if (!majorUnit) {
    return {
      totalBase: safeQty,
      baseUnitName,
      hasPackagingBreakdown: false,
      majorUnitName: null,
      majorUnitCount: 0,
      majorConversionFactor: 1,
      remainderBase: safeQty,
      formatted: baseFormatted,
      baseFormatted,
    }
  }

  const majorUnitName = majorUnit.unitName.trim()
  const majorUnitCount = Math.floor(safeQty / majorUnit.conversionFactor)
  const remainderBase = safeQty % majorUnit.conversionFactor

  const formatted =
    remainderBase > 0
      ? `${majorUnitCount.toLocaleString()} ${majorUnitName} + ${remainderBase.toLocaleString()} ${baseUnitName}`
      : `${majorUnitCount.toLocaleString()} ${majorUnitName}`

  return {
    totalBase: safeQty,
    baseUnitName,
    hasPackagingBreakdown: true,
    majorUnitName,
    majorUnitCount,
    majorConversionFactor: majorUnit.conversionFactor,
    remainderBase,
    formatted,
    baseFormatted,
  }
}
