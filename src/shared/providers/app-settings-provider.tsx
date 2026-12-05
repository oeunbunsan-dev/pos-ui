"use client"

import * as React from "react"

import {
  ENGLISH_FONT_VARS,
  KHMER_FONT_VARS,
  TRANSLATIONS,
  type EnglishFontId,
  type KhmerFontId,
  type Locale,
  type TranslationDictionary,
} from "@/src/shared/i18n/translations"

const STORAGE_KEY = "ekran_pos_store_settings_v1"

export interface StoreSettingsState {
  locale: Locale
  khmerFont: KhmerFontId
  englishFont: EnglishFontId
}

export const DEFAULT_STORE_SETTINGS: StoreSettingsState = {
  locale: "km",
  khmerFont: "kantumruy-pro",
  englishFont: "google-sans",
}

const DEFAULT_SNAPSHOT = JSON.stringify(DEFAULT_STORE_SETTINGS)

interface AppSettingsContextValue extends StoreSettingsState {
  t: TranslationDictionary
  setLocale: (locale: Locale) => void
  setKhmerFont: (font: KhmerFontId) => void
  setEnglishFont: (font: EnglishFontId) => void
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
    return { locale, khmerFont, englishFont }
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
  }, [settings.locale, settings.khmerFont, settings.englishFont])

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
      resetSettings,
    }),
    [settings, setLocale, setKhmerFont, setEnglishFont, resetSettings]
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
