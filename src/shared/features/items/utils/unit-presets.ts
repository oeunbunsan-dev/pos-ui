export interface UnitPresetEntry {
  unitName: string
  conversionFactor: number
  isDefaultSale?: boolean
  isDefaultReceive?: boolean
}

export interface UnitPreset {
  id: string
  label: string
  categoryName?: string | null
  brandName?: string | null
  baseUnit?: string | null
  isCustom?: boolean
  units: UnitPresetEntry[]
}

const CUSTOM_PRESETS_KEY = "ekran_unit_presets_v1"

export function getBuiltInUnitPresets(locale: "en" | "km"): UnitPreset[] {
  if (locale === "km") {
    return [
      {
        id: "builtin-case-12",
        label: "កេស ×12 & កន្លះកេស ×6",
        units: [
          { unitName: "កន្លះកេស", conversionFactor: 6 },
          { unitName: "កេស", conversionFactor: 12, isDefaultReceive: true },
        ],
      },
      {
        id: "builtin-bev-24",
        label: "ភេសជ្ជៈ (×6 / ×24)",
        units: [
          { unitName: "កញ្ចប់", conversionFactor: 6 },
          { unitName: "កេស", conversionFactor: 24, isDefaultReceive: true },
        ],
      },
      {
        id: "builtin-dozen-12",
        label: "ឡូ (×12)",
        units: [
          { unitName: "ឡូ", conversionFactor: 12, isDefaultReceive: true },
        ],
      },
      {
        id: "builtin-box-10",
        label: "ប្រអប់ (×10)",
        units: [
          { unitName: "ប្រអប់", conversionFactor: 10, isDefaultReceive: true },
        ],
      },
    ]
  }

  return [
    {
      id: "builtin-case-12",
      label: "Case ×12 & Half ×6",
      units: [
        { unitName: "Half-case", conversionFactor: 6 },
        { unitName: "Case", conversionFactor: 12, isDefaultReceive: true },
      ],
    },
    {
      id: "builtin-bev-24",
      label: "Beverage (×6 / ×24)",
      units: [
        { unitName: "Pack", conversionFactor: 6 },
        { unitName: "Case", conversionFactor: 24, isDefaultReceive: true },
      ],
    },
    {
      id: "builtin-dozen-12",
      label: "Dozen (×12)",
      units: [
        { unitName: "Dozen", conversionFactor: 12, isDefaultReceive: true },
      ],
    },
    {
      id: "builtin-box-10",
      label: "Box (×10)",
      units: [
        { unitName: "Box", conversionFactor: 10, isDefaultReceive: true },
      ],
    },
  ]
}

export function loadCustomUnitPresets(): UnitPreset[] {
  if (typeof window === "undefined") return []
  try {
    const raw = window.localStorage.getItem(CUSTOM_PRESETS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (p): p is UnitPreset =>
        typeof p === "object" &&
        p !== null &&
        typeof p.id === "string" &&
        typeof p.label === "string" &&
        Array.isArray(p.units) &&
        p.units.length > 0
    )
  } catch {
    return []
  }
}

export function saveCustomUnitPreset(
  label: string,
  units: UnitPresetEntry[]
): UnitPreset[] {
  const existing = loadCustomUnitPresets()
  const nextPreset: UnitPreset = {
    id: `custom-${Date.now()}`,
    label: label.trim(),
    isCustom: true,
    units,
  }
  const updated = [...existing, nextPreset]
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(CUSTOM_PRESETS_KEY, JSON.stringify(updated))
    } catch {
      // Ignore storage quota errors
    }
  }
  return updated
}

export function deleteCustomUnitPreset(presetId: string): UnitPreset[] {
  const existing = loadCustomUnitPresets()
  const updated = existing.filter((p) => p.id !== presetId)
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(CUSTOM_PRESETS_KEY, JSON.stringify(updated))
    } catch {
      // Ignore storage quota errors
    }
  }
  return updated
}
