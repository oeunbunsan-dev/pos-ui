import { apiInstance } from "../core"

export interface StoreSettingsApiRecord {
  storeName: string
  storeSubtitle: string
  locale: "km" | "en"
  khmerFont: "kantumruy-pro" | "koulen"
  englishFont: "google-sans" | "inter"
  khrRate: number
  updatedAt?: string
}

export interface UpdateStoreSettingsInput {
  storeName?: string
  storeSubtitle?: string
  locale?: "km" | "en"
  khmerFont?: "kantumruy-pro" | "koulen"
  englishFont?: "google-sans" | "inter"
  khrRate?: number
}

export interface SyncExchangeRateResponse {
  synced: boolean
  source: string
  khrRate: number
  message: string
  settings: StoreSettingsApiRecord
}

class SettingsService {
  getSettings = async (): Promise<StoreSettingsApiRecord> => {
    const res = await apiInstance.get<StoreSettingsApiRecord>("/settings")
    return res.data
  }

  updateSettings = async (
    payload: UpdateStoreSettingsInput,
  ): Promise<StoreSettingsApiRecord> => {
    const res = await apiInstance.patch<StoreSettingsApiRecord>(
      "/settings",
      payload,
    )
    return res.data
  }

  syncExchangeRate = async (): Promise<SyncExchangeRateResponse> => {
    const res = await apiInstance.post<SyncExchangeRateResponse>(
      "/settings/sync-exchange-rate",
    )
    return res.data
  }
}

export const settingsService = new SettingsService()
