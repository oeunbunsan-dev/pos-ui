import { apiInstance } from "../core"

export interface MasterUnitRecord {
  id: string
  name: string
  shortName: string | null
  description: string | null
  defaultConversionFactor: number
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface MasterUnitInput {
  name: string
  shortName?: string | null
  description?: string | null
  defaultConversionFactor?: number
  isActive?: boolean
}

export interface UnitPresetEntryApi {
  unitName: string
  conversionFactor: number
  isDefaultSale?: boolean
  isDefaultReceive?: boolean
}

export interface UnitPresetApiRecord {
  id: string
  name: string
  categoryName?: string | null
  brandName?: string | null
  baseUnit?: string | null
  description: string | null
  units: UnitPresetEntryApi[]
  createdAt: string
  updatedAt: string
}

export interface UnitPresetInput {
  name: string
  categoryName?: string | null
  brandName?: string | null
  baseUnit?: string | null
  description?: string | null
  units: UnitPresetEntryApi[]
}

function unwrapData<T>(payload: T | { data: T }): T {
  if (
    payload &&
    typeof payload === "object" &&
    "data" in payload &&
    (payload as { data: T }).data !== undefined
  ) {
    return (payload as { data: T }).data
  }
  return payload as T
}

class UnitService {
  listUnits = async (params?: {
    search?: string
    activeOnly?: boolean
  }): Promise<MasterUnitRecord[]> => {
    const response = await apiInstance.get<
      MasterUnitRecord[] | { data: MasterUnitRecord[] }
    >("/units", { params })
    const data = unwrapData(response.data)
    return Array.isArray(data) ? data : []
  }

  createUnit = async (input: MasterUnitInput): Promise<MasterUnitRecord> => {
    const response = await apiInstance.post<
      MasterUnitRecord | { data: MasterUnitRecord }
    >("/units", input)
    return unwrapData(response.data)
  }

  updateUnit = async (
    id: string,
    input: Partial<MasterUnitInput>
  ): Promise<MasterUnitRecord> => {
    const response = await apiInstance.patch<
      MasterUnitRecord | { data: MasterUnitRecord }
    >(`/units/${id}`, input)
    return unwrapData(response.data)
  }

  deleteUnit = async (id: string): Promise<void> => {
    await apiInstance.delete(`/units/${id}`)
  }

  listPresets = async (params?: {
    category?: string
    brand?: string
  }): Promise<UnitPresetApiRecord[]> => {
    const response = await apiInstance.get<
      UnitPresetApiRecord[] | { data: UnitPresetApiRecord[] }
    >("/units/presets", { params })
    const data = unwrapData(response.data)
    return Array.isArray(data) ? data : []
  }

  createPreset = async (
    input: UnitPresetInput
  ): Promise<UnitPresetApiRecord> => {
    const response = await apiInstance.post<
      UnitPresetApiRecord | { data: UnitPresetApiRecord }
    >("/units/presets", input)
    return unwrapData(response.data)
  }

  updatePreset = async (
    id: string,
    input: Partial<UnitPresetInput>
  ): Promise<UnitPresetApiRecord> => {
    const response = await apiInstance.patch<
      UnitPresetApiRecord | { data: UnitPresetApiRecord }
    >(`/units/presets/${id}`, input)
    return unwrapData(response.data)
  }

  deletePreset = async (id: string): Promise<void> => {
    await apiInstance.delete(`/units/presets/${id}`)
  }
}

export const unitService = new UnitService()
