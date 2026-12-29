import { apiInstance } from "../core"

export interface InvoiceConfig {
  shopTitle: string
  shopAddress: string
  invoiceTitleKh: string
  invoiceTitleEn: string
  phoneLine1: string
  phoneLine2: string
  defaultSellerName: string
  showBankInfo: boolean
  bankLabel: string
  bankAccount: string
  bankAccountName: string
  qrImageUrl: string
  footerNote: string
  sellerSignatureLabel: string
  receiverSignatureLabel: string
  showExchangeRate: boolean
  rowsPerPage: number
  headerTextColor: string
  tableHeaderBgColor: string
  tableHeaderTextColor: string
  borderColor: string
  priceTextColor: string
  discountTextColor: string
  totalTextColor: string
  paidTextColor: string
  debtTextColor: string
}

export const DEFAULT_INVOICE_CONFIG: InvoiceConfig = {
  shopTitle: "មានលក់គ្រឿងបន្លាស់ម៉ូតូ និងប្រេងម៉ាស៊ីនគ្រប់ប្រភេទ",
  shopAddress: "ក្នុងបុរីត្រពាំងថ្លឹង",
  invoiceTitleKh: "វិក្កយបត្រ",
  invoiceTitleEn: "INVOICE",
  phoneLine1: "095 28 13 28 / 093 28 13 28",
  phoneLine2: "015 28 13 28",
  defaultSellerName: "NAICHY",
  showBankInfo: true,
  bankLabel: "ABA ($)",
  bankAccount: "002 020 691",
  bankAccountName: "Naychi NY",
  qrImageUrl: "",
  footerNote: "",
  sellerSignatureLabel: "អ្នកលក់",
  receiverSignatureLabel: "អ្នកទទួល",
  showExchangeRate: true,
  rowsPerPage: 14,
  headerTextColor: "#111111",
  tableHeaderBgColor: "#ffffff",
  tableHeaderTextColor: "#111111",
  borderColor: "#111111",
  priceTextColor: "#b91c1c",
  discountTextColor: "#15803d",
  totalTextColor: "#b91c1c",
  paidTextColor: "#111111",
  debtTextColor: "#dc2626",
}

export interface StoreSettingsApiRecord {
  storeName: string
  storeSubtitle: string
  locale: "km" | "en"
  khmerFont: "kantumruy-pro" | "koulen"
  englishFont: "google-sans" | "inter"
  khrRate: number
  invoiceConfig?: InvoiceConfig
  updatedAt?: string
}

export interface UpdateStoreSettingsInput {
  storeName?: string
  storeSubtitle?: string
  locale?: "km" | "en"
  khmerFont?: "kantumruy-pro" | "koulen"
  englishFont?: "google-sans" | "inter"
  khrRate?: number
  invoiceConfig?: Partial<InvoiceConfig>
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
