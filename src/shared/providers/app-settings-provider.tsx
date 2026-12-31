"use client"

import * as React from "react"

import {
  DEFAULT_INVOICE_CONFIG,
  settingsService,
  type InvoiceConfig,
  type SyncExchangeRateResponse,
} from "@/src/shared/apis/services/settings.service"
import {
  ENGLISH_FONT_VARS,
  KHMER_FONT_VARS,
  TRANSLATIONS,
  type EnglishFontId,
  type KhmerFontId,
  type Locale,
  type TranslationDictionary,
} from "@/src/shared/i18n/translations"
import tokenStorage, { isTokenExpired } from "@/src/shared/utils/token"

const STORAGE_KEY = "ekran_pos_store_settings_v1"

export type ThemeMode = "light" | "dark" | "system"
export type RadiusPreset = "sharp" | "default" | "soft" | "rounded"

export const RADIUS_VALUES: Record<RadiusPreset, string> = {
  sharp: "0.25rem",
  default: "0.625rem",
  soft: "0.875rem",
  rounded: "1.125rem",
}

export const FONT_SIZE_BOUNDS = {
  minLimit: 10,
  maxLimit: 28,
  baseMinLimit: 12,
  baseMaxLimit: 24,
} as const

export const KHR_RATE_BOUNDS = {
  min: 1000,
  max: 10000,
  defaultRate: 4100,
} as const

export interface StoreSettingsState {
  locale: Locale
  khmerFont: KhmerFontId
  englishFont: EnglishFontId
  theme: ThemeMode
  sidebarBgColor: string
  sidebarAccentColor: string
  showSidebarFlower: boolean
  sidebarFlowerOpacity: number
  showDashboardCardDragon: boolean
  minFontSize: number
  fontSize: number
  maxFontSize: number
  borderRadius: RadiusPreset
  khrRate: number
  khrRateSource: string
  khrRateUpdatedAt: string | null
  invoiceConfig: InvoiceConfig
}

export const DEFAULT_STORE_SETTINGS: StoreSettingsState = {
  locale: "km",
  khmerFont: "kantumruy-pro",
  englishFont: "google-sans",
  theme: "light",
  sidebarBgColor: "#121826",
  sidebarAccentColor: "#2563eb",
  showSidebarFlower: true,
  sidebarFlowerOpacity: 25,
  showDashboardCardDragon: true,
  minFontSize: 12,
  fontSize: 16,
  maxFontSize: 20,
  borderRadius: "default",
  khrRate: KHR_RATE_BOUNDS.defaultRate,
  khrRateSource: "manual",
  khrRateUpdatedAt: null,
  invoiceConfig: DEFAULT_INVOICE_CONFIG,
}

const DEFAULT_SNAPSHOT = JSON.stringify(DEFAULT_STORE_SETTINGS)

interface AppSettingsContextValue extends StoreSettingsState {
  t: TranslationDictionary
  setLocale: (locale: Locale) => void
  setKhmerFont: (font: KhmerFontId) => void
  setEnglishFont: (font: EnglishFontId) => void
  setTheme: (theme: ThemeMode) => void
  setSidebarBgColor: (color: string) => void
  setSidebarAccentColor: (color: string) => void
  setShowSidebarFlower: (show: boolean) => void
  setSidebarFlowerOpacity: (opacity: number) => void
  setShowDashboardCardDragon: (show: boolean) => void
  setMinFontSize: (size: number) => void
  setFontSize: (size: number) => void
  setMaxFontSize: (size: number) => void
  setBorderRadius: (radius: RadiusPreset) => void
  setKhrRate: (rate: number) => void
  saveKhrRate: (rate: number) => Promise<number>
  syncExchangeRate: () => Promise<SyncExchangeRateResponse>
  saveInvoiceConfig: (config: Partial<InvoiceConfig>) => Promise<InvoiceConfig>
  resetSettings: () => void
}

const AppSettingsContext = React.createContext<AppSettingsContextValue | null>(
  null
)

const listeners = new Set<() => void>()

function emitChange() {
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) {
      listener()
    }
  }
  window.addEventListener("storage", onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener("storage", onStorage)
  }
}

function getSnapshot(): string {
  try {
    return window.localStorage.getItem(STORAGE_KEY) ?? DEFAULT_SNAPSHOT
  } catch {
    return DEFAULT_SNAPSHOT
  }
}

function getServerSnapshot(): string {
  return DEFAULT_SNAPSHOT
}

function isValidHexColor(value: unknown): value is string {
  return typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value)
}

function clampNumber(value: unknown, fallback: number, min: number, max: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return fallback
  }
  return Math.min(max, Math.max(min, Math.round(value)))
}

function isLightHexColor(hex: string): boolean {
  const r = Number.parseInt(hex.slice(1, 3), 16)
  const g = Number.parseInt(hex.slice(3, 5), 16)
  const b = Number.parseInt(hex.slice(5, 7), 16)
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255
  return luminance > 0.62
}

function mergeInvoiceConfig(raw?: Partial<InvoiceConfig> | null): InvoiceConfig {
  const merged = { ...DEFAULT_INVOICE_CONFIG, ...(raw ?? {}) }
  return {
    ...merged,
    rowsPerPage: clampNumber(
      merged.rowsPerPage,
      DEFAULT_INVOICE_CONFIG.rowsPerPage,
      6,
      25
    ),
    showBankInfo:
      typeof merged.showBankInfo === "boolean"
        ? merged.showBankInfo
        : DEFAULT_INVOICE_CONFIG.showBankInfo,
    showExchangeRate:
      typeof merged.showExchangeRate === "boolean"
        ? merged.showExchangeRate
        : DEFAULT_INVOICE_CONFIG.showExchangeRate,
  }
}

function parseSettings(raw: string): StoreSettingsState {
  try {
    const parsed = JSON.parse(raw) as Partial<StoreSettingsState>
    const locale: Locale =
      parsed.locale === "km" || parsed.locale === "en"
        ? parsed.locale
        : DEFAULT_STORE_SETTINGS.locale
    const khmerFont: KhmerFontId =
      parsed.khmerFont === "kantumruy-pro" || parsed.khmerFont === "koulen"
        ? parsed.khmerFont
        : DEFAULT_STORE_SETTINGS.khmerFont
    const englishFont: EnglishFontId =
      parsed.englishFont === "google-sans" || parsed.englishFont === "inter"
        ? parsed.englishFont
        : DEFAULT_STORE_SETTINGS.englishFont
    const theme: ThemeMode =
      parsed.theme === "light" ||
      parsed.theme === "dark" ||
      parsed.theme === "system"
        ? parsed.theme
        : DEFAULT_STORE_SETTINGS.theme
    const sidebarBgColor = isValidHexColor(parsed.sidebarBgColor)
      ? parsed.sidebarBgColor
      : DEFAULT_STORE_SETTINGS.sidebarBgColor
    const sidebarAccentColor = isValidHexColor(parsed.sidebarAccentColor)
      ? parsed.sidebarAccentColor
      : DEFAULT_STORE_SETTINGS.sidebarAccentColor
    const showSidebarFlower =
      typeof parsed.showSidebarFlower === "boolean"
        ? parsed.showSidebarFlower
        : DEFAULT_STORE_SETTINGS.showSidebarFlower
    const sidebarFlowerOpacity = clampNumber(
      parsed.sidebarFlowerOpacity,
      DEFAULT_STORE_SETTINGS.sidebarFlowerOpacity,
      0,
      60
    )
    const showDashboardCardDragon =
      typeof parsed.showDashboardCardDragon === "boolean"
        ? parsed.showDashboardCardDragon
        : DEFAULT_STORE_SETTINGS.showDashboardCardDragon

    const minFontSize = clampNumber(
      parsed.minFontSize,
      DEFAULT_STORE_SETTINGS.minFontSize,
      FONT_SIZE_BOUNDS.minLimit,
      FONT_SIZE_BOUNDS.maxLimit - 2
    )
    const maxFontSize = clampNumber(
      parsed.maxFontSize,
      DEFAULT_STORE_SETTINGS.maxFontSize,
      Math.max(minFontSize, FONT_SIZE_BOUNDS.minLimit + 2),
      FONT_SIZE_BOUNDS.maxLimit
    )
    const fontSize = clampNumber(
      parsed.fontSize,
      DEFAULT_STORE_SETTINGS.fontSize,
      FONT_SIZE_BOUNDS.baseMinLimit,
      FONT_SIZE_BOUNDS.baseMaxLimit
    )

    const borderRadius: RadiusPreset =
      parsed.borderRadius === "sharp" ||
      parsed.borderRadius === "default" ||
      parsed.borderRadius === "soft" ||
      parsed.borderRadius === "rounded"
        ? parsed.borderRadius
        : DEFAULT_STORE_SETTINGS.borderRadius

    const khrRate = clampNumber(
      parsed.khrRate,
      DEFAULT_STORE_SETTINGS.khrRate,
      KHR_RATE_BOUNDS.min,
      KHR_RATE_BOUNDS.max
    )
    const khrRateSource =
      typeof parsed.khrRateSource === "string" && parsed.khrRateSource.trim()
        ? parsed.khrRateSource.trim()
        : DEFAULT_STORE_SETTINGS.khrRateSource
    const khrRateUpdatedAt =
      typeof parsed.khrRateUpdatedAt === "string"
        ? parsed.khrRateUpdatedAt
        : null
    const invoiceConfig = mergeInvoiceConfig(parsed.invoiceConfig)

    return {
      locale,
      khmerFont,
      englishFont,
      theme,
      sidebarBgColor,
      sidebarAccentColor,
      showSidebarFlower,
      sidebarFlowerOpacity,
      showDashboardCardDragon,
      minFontSize,
      fontSize,
      maxFontSize,
      borderRadius,
      khrRate,
      khrRateSource,
      khrRateUpdatedAt,
      invoiceConfig,
    }
  } catch {
    return DEFAULT_STORE_SETTINGS
  }
}

function writeSettings(next: StoreSettingsState) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch {
    // Ignore storage quota errors
  }
  emitChange()
}

export function AppSettingsProvider({
  children,
}: {
  children: React.ReactNode
}) {
  const rawSnapshot = React.useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot
  )
  const settings = React.useMemo(() => parseSettings(rawSnapshot), [rawSnapshot])

  React.useEffect(() => {
    const root = document.documentElement
    root.lang = settings.locale
    root.style.setProperty(
      "--font-khmer-active",
      KHMER_FONT_VARS[settings.khmerFont]
    )
    root.style.setProperty(
      "--font-english-active",
      ENGLISH_FONT_VARS[settings.englishFont]
    )

    // Theme mode
    const applyTheme = (mode: ThemeMode) => {
      if (mode === "dark") {
        root.classList.add("dark")
      } else if (mode === "light") {
        root.classList.remove("dark")
      } else {
        const prefersDark = window.matchMedia(
          "(prefers-color-scheme: dark)"
        ).matches
        root.classList.toggle("dark", prefersDark)
      }
    }
    applyTheme(settings.theme)

    let mediaQuery: MediaQueryList | null = null
    const handleMediaChange = () => applyTheme("system")
    if (settings.theme === "system") {
      mediaQuery = window.matchMedia("(prefers-color-scheme: dark)")
      mediaQuery.addEventListener("change", handleMediaChange)
    }

    // Sidebar colors (adapt foreground/border/hover automatically for light vs dark bg)
    const isLightSidebar = isLightHexColor(settings.sidebarBgColor)
    root.style.setProperty("--sidebar", settings.sidebarBgColor)
    root.style.setProperty("--sidebar-primary", settings.sidebarAccentColor)
    root.style.setProperty("--sidebar-ring", settings.sidebarAccentColor)
    root.style.setProperty(
      "--sidebar-foreground",
      isLightSidebar ? "#0f172a" : "#e9edf5"
    )
    root.style.setProperty(
      "--sidebar-accent",
      isLightSidebar ? "rgba(15, 23, 42, 0.08)" : "rgba(255, 255, 255, 0.1)"
    )
    root.style.setProperty(
      "--sidebar-accent-foreground",
      isLightSidebar ? "#0f172a" : "#ffffff"
    )
    root.style.setProperty(
      "--sidebar-border",
      isLightSidebar ? "rgba(15, 23, 42, 0.1)" : "rgba(255, 255, 255, 0.08)"
    )

    // Font sizes (clamped by minFontSize and maxFontSize)
    root.style.setProperty("--font-size-min", `${settings.minFontSize}px`)
    root.style.setProperty("--font-size-base", `${settings.fontSize}px`)
    root.style.setProperty("--font-size-max", `${settings.maxFontSize}px`)
    const effectiveFontSize = Math.min(
      settings.maxFontSize,
      Math.max(settings.minFontSize, settings.fontSize)
    )
    root.style.fontSize = `${effectiveFontSize}px`

    // Corner radius
    root.style.setProperty("--radius", RADIUS_VALUES[settings.borderRadius])

    return () => {
      if (mediaQuery) {
        mediaQuery.removeEventListener("change", handleMediaChange)
      }
    }
  }, [settings])

  const setLocale = React.useCallback(
    (locale: Locale) => {
      writeSettings({ ...settings, locale })
    },
    [settings]
  )

  const setKhmerFont = React.useCallback(
    (khmerFont: KhmerFontId) => {
      writeSettings({ ...settings, khmerFont })
    },
    [settings]
  )

  const setEnglishFont = React.useCallback(
    (englishFont: EnglishFontId) => {
      writeSettings({ ...settings, englishFont })
    },
    [settings]
  )

  const setTheme = React.useCallback(
    (theme: ThemeMode) => {
      writeSettings({ ...settings, theme })
    },
    [settings]
  )

  const setSidebarBgColor = React.useCallback(
    (sidebarBgColor: string) => {
      if (!isValidHexColor(sidebarBgColor)) return
      writeSettings({ ...settings, sidebarBgColor })
    },
    [settings]
  )

  const setSidebarAccentColor = React.useCallback(
    (sidebarAccentColor: string) => {
      if (!isValidHexColor(sidebarAccentColor)) return
      writeSettings({ ...settings, sidebarAccentColor })
    },
    [settings]
  )

  const setShowSidebarFlower = React.useCallback(
    (showSidebarFlower: boolean) => {
      writeSettings({ ...settings, showSidebarFlower })
    },
    [settings]
  )

  const setSidebarFlowerOpacity = React.useCallback(
    (sidebarFlowerOpacity: number) => {
      writeSettings({
        ...settings,
        sidebarFlowerOpacity: clampNumber(sidebarFlowerOpacity, 25, 0, 60),
      })
    },
    [settings]
  )

  const setShowDashboardCardDragon = React.useCallback(
    (showDashboardCardDragon: boolean) => {
      writeSettings({ ...settings, showDashboardCardDragon })
    },
    [settings]
  )

  const setMinFontSize = React.useCallback(
    (nextMin: number) => {
      const clampedMin = clampNumber(
        nextMin,
        settings.minFontSize,
        FONT_SIZE_BOUNDS.minLimit,
        FONT_SIZE_BOUNDS.maxLimit - 2
      )
      const adjustedMax = Math.max(settings.maxFontSize, clampedMin)
      const adjustedBase = Math.max(settings.fontSize, clampedMin)
      writeSettings({
        ...settings,
        minFontSize: clampedMin,
        fontSize: adjustedBase,
        maxFontSize: adjustedMax,
      })
    },
    [settings]
  )

  const setFontSize = React.useCallback(
    (nextBase: number) => {
      const clampedBase = clampNumber(
        nextBase,
        settings.fontSize,
        settings.minFontSize,
        settings.maxFontSize
      )
      writeSettings({ ...settings, fontSize: clampedBase })
    },
    [settings]
  )

  const setMaxFontSize = React.useCallback(
    (nextMax: number) => {
      const clampedMax = clampNumber(
        nextMax,
        settings.maxFontSize,
        FONT_SIZE_BOUNDS.minLimit + 2,
        FONT_SIZE_BOUNDS.maxLimit
      )
      const adjustedMin = Math.min(settings.minFontSize, clampedMax)
      const adjustedBase = Math.min(settings.fontSize, clampedMax)
      writeSettings({
        ...settings,
        minFontSize: adjustedMin,
        fontSize: adjustedBase,
        maxFontSize: clampedMax,
      })
    },
    [settings]
  )

  // Sync saved KHR exchange rate from pos-api when authenticated
  React.useEffect(() => {
    let active = true
    const hydrateRemoteSettings = async () => {
      try {
        const token = await tokenStorage.getAccessToken()
        if (!token || isTokenExpired(token)) return
        const remote = await settingsService.getSettings()
        if (!active) return
        const remoteRate = clampNumber(
          remote.khrRate,
          DEFAULT_STORE_SETTINGS.khrRate,
          KHR_RATE_BOUNDS.min,
          KHR_RATE_BOUNDS.max
        )
        const current = parseSettings(getSnapshot())
        const remoteInvoiceConfig = remote.invoiceConfig
          ? mergeInvoiceConfig(remote.invoiceConfig)
          : current.invoiceConfig
        const invoiceChanged =
          JSON.stringify(remoteInvoiceConfig) !==
          JSON.stringify(current.invoiceConfig)
        if (
          remoteRate !== current.khrRate ||
          invoiceChanged ||
          (remote.updatedAt && remote.updatedAt !== current.khrRateUpdatedAt)
        ) {
          writeSettings({
            ...current,
            khrRate: remoteRate,
            invoiceConfig: remoteInvoiceConfig,
            khrRateUpdatedAt: remote.updatedAt ?? current.khrRateUpdatedAt,
          })
        }
      } catch {
        // Ignore network/auth errors and keep local cached rate as fallback
      }
    }
    void hydrateRemoteSettings()
    return () => {
      active = false
    }
  }, [])

  const setBorderRadius = React.useCallback(
    (borderRadius: RadiusPreset) => {
      writeSettings({ ...settings, borderRadius })
    },
    [settings]
  )

  const setKhrRate = React.useCallback(
    (rate: number) => {
      const clamped = clampNumber(
        rate,
        settings.khrRate,
        KHR_RATE_BOUNDS.min,
        KHR_RATE_BOUNDS.max
      )
      writeSettings({
        ...settings,
        khrRate: clamped,
        khrRateSource: "manual",
        khrRateUpdatedAt: new Date().toISOString(),
      })
    },
    [settings]
  )

  const saveKhrRate = React.useCallback(
    async (rate: number): Promise<number> => {
      const clamped = clampNumber(
        rate,
        settings.khrRate,
        KHR_RATE_BOUNDS.min,
        KHR_RATE_BOUNDS.max
      )
      const updated = await settingsService.updateSettings({ khrRate: clamped })
      const savedRate = clampNumber(
        updated.khrRate,
        clamped,
        KHR_RATE_BOUNDS.min,
        KHR_RATE_BOUNDS.max
      )
      const latest = parseSettings(getSnapshot())
      writeSettings({
        ...latest,
        khrRate: savedRate,
        khrRateSource: "manual",
        khrRateUpdatedAt: updated.updatedAt ?? new Date().toISOString(),
      })
      return savedRate
    },
    [settings.khrRate]
  )

  const syncExchangeRate = React.useCallback(async () => {
    const result = await settingsService.syncExchangeRate()
    const nextRate = clampNumber(
      result.khrRate,
      settings.khrRate,
      KHR_RATE_BOUNDS.min,
      KHR_RATE_BOUNDS.max
    )
    const latest = parseSettings(getSnapshot())
    writeSettings({
      ...latest,
      khrRate: nextRate,
      khrRateSource: result.synced ? result.source : latest.khrRateSource,
      khrRateUpdatedAt:
        result.settings?.updatedAt ?? new Date().toISOString(),
    })
    return result
  }, [settings.khrRate])

  const saveInvoiceConfig = React.useCallback(
    async (config: Partial<InvoiceConfig>): Promise<InvoiceConfig> => {
      const updated = await settingsService.updateSettings({
        invoiceConfig: config,
      })
      const savedConfig = mergeInvoiceConfig(
        updated.invoiceConfig ?? { ...settings.invoiceConfig, ...config }
      )
      const latest = parseSettings(getSnapshot())
      writeSettings({
        ...latest,
        invoiceConfig: savedConfig,
        khrRateUpdatedAt: updated.updatedAt ?? latest.khrRateUpdatedAt,
      })
      return savedConfig
    },
    [settings.invoiceConfig]
  )

  const resetSettings = React.useCallback(() => {
    writeSettings(DEFAULT_STORE_SETTINGS)
  }, [])

  const value = React.useMemo<AppSettingsContextValue>(
    () => ({
      ...settings,
      t: TRANSLATIONS[settings.locale],
      setLocale,
      setKhmerFont,
      setEnglishFont,
      setTheme,
      setSidebarBgColor,
      setSidebarAccentColor,
      setShowSidebarFlower,
      setSidebarFlowerOpacity,
      setShowDashboardCardDragon,
      setMinFontSize,
      setFontSize,
      setMaxFontSize,
      setBorderRadius,
      setKhrRate,
      saveKhrRate,
      syncExchangeRate,
      saveInvoiceConfig,
      resetSettings,
    }),
    [
      settings,
      setLocale,
      setKhmerFont,
      setEnglishFont,
      setTheme,
      setSidebarBgColor,
      setSidebarAccentColor,
      setShowSidebarFlower,
      setSidebarFlowerOpacity,
      setShowDashboardCardDragon,
      setMinFontSize,
      setFontSize,
      setMaxFontSize,
      setBorderRadius,
      setKhrRate,
      saveKhrRate,
      syncExchangeRate,
      saveInvoiceConfig,
      resetSettings,
    ]
  )

  return (
    <AppSettingsContext.Provider value={value}>
      {children}
    </AppSettingsContext.Provider>
  )
}

export function useAppSettings() {
  const ctx = React.useContext(AppSettingsContext)
  if (!ctx) {
    throw new Error("useAppSettings must be used within AppSettingsProvider")
  }
  return ctx
}
