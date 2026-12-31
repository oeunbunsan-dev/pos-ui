"use client"

import * as React from "react"
import {
  ALargeSmall,
  ArrowLeftRight,
  Check,
  ChevronsDownUp,
  ChevronsUpDown,
  Globe,
  Loader2,
  Minus,
  Monitor,
  Moon,
  Paintbrush,
  Palette,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Sun,
  Type,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { toast } from "@/components/ui/toast"
import { CollapsibleSettingsCard } from "@/src/shared/features/settings/components/collapsible-settings-card"
import { InvoiceSettingsCard } from "@/src/shared/features/settings/components/invoice-settings-card"
import {
  ENGLISH_FONT_VARS,
  KHMER_FONT_VARS,
  type EnglishFontId,
  type KhmerFontId,
  type Locale,
} from "@/src/shared/i18n/translations"
import {
  DEFAULT_STORE_SETTINGS,
  FONT_SIZE_BOUNDS,
  KHR_RATE_BOUNDS,
  useAppSettings,
  type RadiusPreset,
  type ThemeMode,
} from "@/src/shared/providers/app-settings-provider"

const KHR_RATE_PRESETS = [4000, 4050, 4100, 4150] as const

const SIDEBAR_BG_PRESETS = [
  { name: "Midnight Slate", color: "#121826", isDefault: true },
  { name: "Deep Navy", color: "#0f172a" },
  { name: "Royal Indigo", color: "#1e1b4b" },
  { name: "Forest Emerald", color: "#062c24" },
  { name: "Warm Espresso", color: "#231915" },
  { name: "Charcoal Noir", color: "#18181b" },
  { name: "Deep Burgundy", color: "#2d111a" },
  { name: "Ocean Teal", color: "#0c2832" },
] as const

const SIDEBAR_ACCENT_PRESETS = [
  { name: "Blue", color: "#2563eb", isDefault: true },
  { name: "Indigo", color: "#4f46e5" },
  { name: "Emerald", color: "#059669" },
  { name: "Amber", color: "#d97706" },
  { name: "Rose", color: "#e11d48" },
  { name: "Violet", color: "#7c3aed" },
] as const

type SettingsSectionId =
  | "invoice"
  | "exchangeRate"
  | "sidebar"
  | "fontSize"
  | "display"
  | "language"
  | "khmerFont"
  | "englishFont"
  | "preview"

const ALL_SECTIONS_OPEN: Record<SettingsSectionId, boolean> = {
  invoice: true,
  exchangeRate: true,
  sidebar: true,
  fontSize: true,
  display: true,
  language: true,
  khmerFont: true,
  englishFont: true,
  preview: true,
}

const ALL_SECTIONS_CLOSED: Record<SettingsSectionId, boolean> = {
  invoice: false,
  exchangeRate: false,
  sidebar: false,
  fontSize: false,
  display: false,
  language: false,
  khmerFont: false,
  englishFont: false,
  preview: false,
}

function extractSliderNumber(value: number | readonly number[]): number {
  return Array.isArray(value) ? (value[0] ?? 0) : (value as number)
}

export function StoreSettingsView() {
  const {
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
    t,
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
    saveKhrRate,
    syncExchangeRate,
    resetSettings,
  } = useAppSettings()

  const [manualRateDraft, setManualRateDraft] = React.useState<string | null>(
    null
  )
  const [isSyncingRate, setIsSyncingRate] = React.useState(false)
  const [isSavingRate, setIsSavingRate] = React.useState(false)
  const [rateError, setRateError] = React.useState("")
  const [openSections, setOpenSections] =
    React.useState<Record<SettingsSectionId, boolean>>(ALL_SECTIONS_OPEN)

  const areAnySectionsOpen = React.useMemo(
    () => Object.values(openSections).some(Boolean),
    [openSections]
  )

  const setSectionOpen = React.useCallback(
    (section: SettingsSectionId, open: boolean) => {
      setOpenSections((prev) => ({ ...prev, [section]: open }))
    },
    []
  )

  const toggleAllSections = React.useCallback(() => {
    setOpenSections(areAnySectionsOpen ? ALL_SECTIONS_CLOSED : ALL_SECTIONS_OPEN)
  }, [areAnySectionsOpen])
  const manualRateInputRef = React.useRef<HTMLInputElement | null>(null)
  const manualRateInput = manualRateDraft ?? String(khrRate)

  const handleSyncExchangeRate = async () => {
    if (isSyncingRate || isSavingRate) return
    setRateError("")
    setIsSyncingRate(true)
    try {
      const result = await syncExchangeRate()
      setManualRateDraft(null)
      if (result.synced) {
        toast.add({
          type: "success",
          title: t.settings.exchangeRate.syncedSuccess,
          description: `$1.00 = ${result.khrRate.toLocaleString()} ៛ (${result.source})`,
        })
      } else {
        toast.add({
          type: "warning",
          title: t.settings.exchangeRate.syncFallbackTitle,
          description: t.settings.exchangeRate.syncFallbackDesc,
        })
        manualRateInputRef.current?.focus()
        manualRateInputRef.current?.select()
      }
    } catch {
      toast.add({
        type: "warning",
        title: t.settings.exchangeRate.syncFallbackTitle,
        description: t.settings.exchangeRate.syncFallbackDesc,
      })
      manualRateInputRef.current?.focus()
      manualRateInputRef.current?.select()
    } finally {
      setIsSyncingRate(false)
    }
  }

  const handleSaveManualRate = async (explicitRate?: number) => {
    if (isSavingRate || isSyncingRate) return
    const parsed =
      explicitRate !== undefined
        ? explicitRate
        : Number.parseInt(manualRateInput.trim(), 10)
    if (
      Number.isNaN(parsed) ||
      parsed < KHR_RATE_BOUNDS.min ||
      parsed > KHR_RATE_BOUNDS.max
    ) {
      setRateError(t.settings.exchangeRate.invalidRange)
      return
    }
    setRateError("")
    setIsSavingRate(true)
    try {
      const saved = await saveKhrRate(parsed)
      setManualRateDraft(null)
      toast.add({
        type: "success",
        title: t.settings.exchangeRate.savedSuccess,
        description: `$1.00 = ${saved.toLocaleString()} ៛`,
      })
    } catch {
      toast.add({
        type: "error",
        title: t.settings.exchangeRate.saveError,
      })
    } finally {
      setIsSavingRate(false)
    }
  }

  const isDefault =
    locale === DEFAULT_STORE_SETTINGS.locale &&
    khmerFont === DEFAULT_STORE_SETTINGS.khmerFont &&
    englishFont === DEFAULT_STORE_SETTINGS.englishFont &&
    theme === DEFAULT_STORE_SETTINGS.theme &&
    sidebarBgColor === DEFAULT_STORE_SETTINGS.sidebarBgColor &&
    sidebarAccentColor === DEFAULT_STORE_SETTINGS.sidebarAccentColor &&
    showSidebarFlower === DEFAULT_STORE_SETTINGS.showSidebarFlower &&
    sidebarFlowerOpacity === DEFAULT_STORE_SETTINGS.sidebarFlowerOpacity &&
    showDashboardCardDragon ===
      DEFAULT_STORE_SETTINGS.showDashboardCardDragon &&
    minFontSize === DEFAULT_STORE_SETTINGS.minFontSize &&
    fontSize === DEFAULT_STORE_SETTINGS.fontSize &&
    maxFontSize === DEFAULT_STORE_SETTINGS.maxFontSize &&
    borderRadius === DEFAULT_STORE_SETTINGS.borderRadius

  const effectiveFontSize = Math.min(
    maxFontSize,
    Math.max(minFontSize, fontSize)
  )

  const languageOptions: {
    id: Locale
    flag: string
    name: string
    nativeName: string
    isDefault?: boolean
  }[] = [
    {
      id: "km",
      flag: "🇰🇭",
      name: "Khmer",
      nativeName: "ភាសាខ្មែរ",
      isDefault: true,
    },
    {
      id: "en",
      flag: "🇺🇸",
      name: "English",
      nativeName: "English (US)",
    },
  ]

  const khmerFontOptions: {
    id: KhmerFontId
    name: string
    description: string
    sample: string
    isDefault?: boolean
  }[] = [
    {
      id: "kantumruy-pro",
      name: "Kantumruy Pro",
      description: t.settings.fonts.kantumruyProDesc,
      sample: "សួស្តី! ប្រព័ន្ធគ្រប់គ្រងការលក់ POS",
      isDefault: true,
    },
    {
      id: "koulen",
      name: "Koulen",
      description: t.settings.fonts.koulenDesc,
      sample: "សួស្តី! ប្រព័ន្ធគ្រប់គ្រងការលក់ POS",
    },
  ]

  const englishFontOptions: {
    id: EnglishFontId
    name: string
    description: string
    sample: string
    isDefault?: boolean
  }[] = [
    {
      id: "google-sans",
      name: "Google Sans",
      description: t.settings.fonts.googleSansDesc,
      sample: "Point of Sale · $30,450.00",
      isDefault: true,
    },
    {
      id: "inter",
      name: "Inter",
      description: t.settings.fonts.interDesc,
      sample: "Point of Sale · $30,450.00",
    },
  ]

  const themeOptions: { id: ThemeMode; label: string; icon: typeof Sun }[] = [
    { id: "light", label: t.settings.appearance.themeLight, icon: Sun },
    { id: "dark", label: t.settings.appearance.themeDark, icon: Moon },
    { id: "system", label: t.settings.appearance.themeSystem, icon: Monitor },
  ]

  const radiusOptions: {
    id: RadiusPreset
    label: string
    previewClass: string
  }[] = [
    {
      id: "sharp",
      label: t.settings.appearance.radiusSharp,
      previewClass: "rounded-[4px]",
    },
    {
      id: "default",
      label: t.settings.appearance.radiusDefault,
      previewClass: "rounded-[8px]",
    },
    {
      id: "soft",
      label: t.settings.appearance.radiusSoft,
      previewClass: "rounded-[12px]",
    },
    {
      id: "rounded",
      label: t.settings.appearance.radiusRounded,
      previewClass: "rounded-[16px]",
    },
  ]

  const fontSizePresets = [
    { label: t.settings.appearance.sizePresets.compact, size: 14 },
    { label: t.settings.appearance.sizePresets.normal, size: 16 },
    { label: t.settings.appearance.sizePresets.large, size: 18 },
    { label: t.settings.appearance.sizePresets.extraLarge, size: 20 },
  ]

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h2 className="text-xl font-semibold tracking-tight text-foreground">
            {t.settings.title}
          </h2>
          <p className="text-sm text-muted-foreground">{t.settings.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge
            variant="secondary"
            className="h-7 gap-1.5 rounded-full bg-emerald-500/10 px-3 text-xs font-medium text-emerald-700 dark:text-emerald-300"
          >
            <Check className="size-3.5" />
            {t.common.savedChanges}
          </Badge>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={toggleAllSections}
          >
            {areAnySectionsOpen ? (
              <ChevronsDownUp className="size-3.5" />
            ) : (
              <ChevronsUpDown className="size-3.5" />
            )}
            {areAnySectionsOpen
              ? locale === "km"
                ? "បង្រួមទាំងអស់"
                : "Collapse All"
              : locale === "km"
                ? "ពង្រីកទាំងអស់"
                : "Expand All"}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={resetSettings}
            disabled={isDefault}
          >
            <RotateCcw className="size-3.5" />
            {t.common.resetDefaults}
          </Button>
        </div>
      </div>

      {/* Invoice Header & Footer Card */}
      <InvoiceSettingsCard
        open={openSections.invoice}
        onOpenChange={(open) => setSectionOpen("invoice", open)}
      />

      {/* Exchange Rate (USD -> KHR) Card */}
      <CollapsibleSettingsCard
        open={openSections.exchangeRate}
        onOpenChange={(open) => setSectionOpen("exchangeRate", open)}
        icon={
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 ring-1 ring-emerald-500/15 dark:text-emerald-400">
            <ArrowLeftRight className="size-4.5" />
          </div>
        }
        title={t.settings.exchangeRate.cardTitle}
        description={t.settings.exchangeRate.cardDesc}
        headerAction={
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isSyncingRate || isSavingRate}
            onClick={() => void handleSyncExchangeRate()}
            className="shrink-0 gap-1.5"
          >
            <RefreshCw
              className={`size-3.5 ${isSyncingRate ? "animate-spin" : ""}`}
            />
            <span>
              {isSyncingRate
                ? t.settings.exchangeRate.syncingButton
                : t.settings.exchangeRate.syncButton}
            </span>
          </Button>
        }
        contentClassName="space-y-4"
      >
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-muted/30 px-4 py-3">
            <div className="space-y-0.5">
              <p className="text-xs font-medium text-muted-foreground">
                {t.settings.exchangeRate.currentRateLabel}
              </p>
              <p className="text-lg font-bold tracking-tight text-foreground tabular-nums">
                $1.00 = {khrRate.toLocaleString()} ៛
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Badge
                variant="secondary"
                className="rounded-full px-2.5 py-0.5 text-[11px] font-medium tabular-nums"
              >
                $10.00 = {(khrRate * 10).toLocaleString()} ៛
              </Badge>
              <Badge
                variant="outline"
                className="rounded-full px-2.5 py-0.5 text-[11px] font-medium"
              >
                {khrRateSource === "manual"
                  ? t.settings.exchangeRate.sourceManual
                  : `${t.settings.exchangeRate.sourceSynced} · ${khrRateSource}`}
              </Badge>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="manual-khr-rate" className="text-sm font-medium">
              {t.settings.exchangeRate.manualInputLabel}
            </Label>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Input
                  ref={manualRateInputRef}
                  id="manual-khr-rate"
                  type="number"
                  min={KHR_RATE_BOUNDS.min}
                  max={KHR_RATE_BOUNDS.max}
                  step={1}
                  value={manualRateInput}
                  onChange={(e) => {
                    setManualRateDraft(e.target.value)
                    if (rateError) setRateError("")
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault()
                      void handleSaveManualRate()
                    }
                  }}
                  className="pr-10 tabular-nums"
                  disabled={isSavingRate || isSyncingRate}
                />
                <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs font-medium text-muted-foreground">
                  ៛
                </span>
              </div>
              <Button
                type="button"
                disabled={isSavingRate || isSyncingRate}
                onClick={() => void handleSaveManualRate()}
                className="shrink-0 gap-1.5 bg-blue-600 text-white hover:bg-blue-700"
              >
                {isSavingRate ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Check className="size-3.5" />
                )}
                <span>
                  {isSavingRate
                    ? t.settings.exchangeRate.savingButton
                    : t.settings.exchangeRate.saveButton}
                </span>
              </Button>
            </div>
            {rateError ? (
              <p role="alert" className="text-xs text-destructive">
                {rateError}
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">
                {t.settings.exchangeRate.manualInputHint}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              {t.settings.exchangeRate.presetsLabel}:
            </span>
            {KHR_RATE_PRESETS.map((preset) => (
              <Button
                key={preset}
                type="button"
                variant={khrRate === preset ? "default" : "outline"}
                size="xs"
                disabled={isSavingRate || isSyncingRate}
                onClick={() => {
                  setManualRateDraft(String(preset))
                  void handleSaveManualRate(preset)
                }}
                className="rounded-full tabular-nums"
              >
                {preset.toLocaleString()} ៛
              </Button>
            ))}
          </div>
      </CollapsibleSettingsCard>

      {/* Sidebar Customization Card */}
      <CollapsibleSettingsCard
        open={openSections.sidebar}
        onOpenChange={(open) => setSectionOpen("sidebar", open)}
        icon={
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-600 ring-1 ring-indigo-500/15 dark:text-indigo-400">
            <Palette className="size-4.5" />
          </div>
        }
        title={t.settings.appearance.sidebarCardTitle}
        description={t.settings.appearance.sidebarCardDesc}
        contentClassName="space-y-6"
      >
          {/* Sidebar Background Color */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <Label className="text-sm font-medium text-foreground">
                  {t.settings.appearance.sidebarBgLabel}
                </Label>
                <p className="text-xs text-muted-foreground">
                  {t.settings.appearance.sidebarBgDesc}
                </p>
              </div>
              <label className="flex cursor-pointer items-center gap-2 rounded-lg border bg-background px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted/50">
                <input
                  type="color"
                  value={sidebarBgColor}
                  onChange={(e) => setSidebarBgColor(e.target.value)}
                  className="size-5 cursor-pointer rounded border-0 bg-transparent p-0"
                  aria-label={t.settings.appearance.customColorLabel}
                />
                <span>{t.settings.appearance.customColorLabel}</span>
                <span className="font-mono text-muted-foreground uppercase">
                  {sidebarBgColor}
                </span>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {SIDEBAR_BG_PRESETS.map((preset) => {
                const selected =
                  sidebarBgColor.toLowerCase() === preset.color.toLowerCase()
                return (
                  <button
                    key={preset.color}
                    type="button"
                    onClick={() => setSidebarBgColor(preset.color)}
                    className={`flex items-center gap-2.5 rounded-xl border p-2.5 text-left transition-all ${
                      selected
                        ? "border-blue-600 bg-blue-500/5 ring-2 ring-blue-600/20"
                        : "border-border bg-background hover:border-foreground/20 hover:bg-muted/40"
                    }`}
                  >
                    <span
                      className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-black/15 shadow-xs"
                      style={{ backgroundColor: preset.color }}
                    >
                      {selected && <Check className="size-3.5 text-white" />}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-foreground">
                        {preset.name}
                      </p>
                      <p className="font-mono text-[10px] text-muted-foreground uppercase">
                        {preset.color}
                      </p>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>

          <Separator />

          {/* Sidebar Accent Color & Flower Ornament */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Active Menu Highlight */}
            <div className="space-y-3">
              <div>
                <Label className="text-sm font-medium text-foreground">
                  {t.settings.appearance.sidebarAccentLabel}
                </Label>
                <p className="text-xs text-muted-foreground">
                  {t.settings.appearance.sidebarAccentDesc}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {SIDEBAR_ACCENT_PRESETS.map((preset) => {
                  const selected =
                    sidebarAccentColor.toLowerCase() ===
                    preset.color.toLowerCase()
                  return (
                    <button
                      key={preset.color}
                      type="button"
                      onClick={() => setSidebarAccentColor(preset.color)}
                      title={preset.name}
                      className={`flex size-9 items-center justify-center rounded-full border-2 transition-transform hover:scale-105 ${
                        selected
                          ? "border-foreground ring-2 ring-foreground/20"
                          : "border-transparent"
                      }`}
                      style={{ backgroundColor: preset.color }}
                    >
                      {selected && <Check className="size-4 text-white" />}
                    </button>
                  )
                })}
                <label className="ml-1 flex cursor-pointer items-center gap-1.5 rounded-full border bg-background px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-muted/50">
                  <input
                    type="color"
                    value={sidebarAccentColor}
                    onChange={(e) => setSidebarAccentColor(e.target.value)}
                    className="size-4 cursor-pointer rounded-full border-0 bg-transparent p-0"
                    aria-label={t.settings.appearance.customColorLabel}
                  />
                  <span className="font-mono text-[11px] uppercase">
                    {sidebarAccentColor}
                  </span>
                </label>
              </div>
            </div>

            {/* Flower Ornament Toggle + Opacity */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <Label
                    htmlFor="sidebar-flower-toggle"
                    className="text-sm font-medium text-foreground"
                  >
                    {t.settings.appearance.sidebarFlowerLabel}
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    {t.settings.appearance.sidebarFlowerDesc}
                  </p>
                </div>
                <Switch
                  id="sidebar-flower-toggle"
                  checked={showSidebarFlower}
                  onCheckedChange={setShowSidebarFlower}
                />
              </div>

              {showSidebarFlower && (
                <div className="space-y-2 rounded-xl border bg-muted/30 p-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-muted-foreground">
                      {t.settings.appearance.flowerOpacityLabel}
                    </span>
                    <span className="font-mono font-semibold text-foreground tabular-nums">
                      {sidebarFlowerOpacity}%
                    </span>
                  </div>
                  <Slider
                    min={0}
                    max={60}
                    step={5}
                    value={[sidebarFlowerOpacity]}
                    onValueChange={(value) =>
                      setSidebarFlowerOpacity(extractSliderNumber(value))
                    }
                  />
                </div>
              )}
            </div>
          </div>
      </CollapsibleSettingsCard>

      {/* Font Size & Theme Grid */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        {/* Font Size & Scale Card */}
        <CollapsibleSettingsCard
          open={openSections.fontSize}
          onOpenChange={(open) => setSectionOpen("fontSize", open)}
          icon={
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-sky-500/10 text-sky-600 ring-1 ring-sky-500/15 dark:text-sky-400">
              <ALargeSmall className="size-4.5" />
            </div>
          }
          title={t.settings.appearance.fontSizeCardTitle}
          description={t.settings.appearance.fontSizeCardDesc}
          headerAction={
            <Badge
              variant="outline"
              className="shrink-0 font-mono text-xs tabular-nums"
            >
              {effectiveFontSize}px
            </Badge>
          }
          contentClassName="space-y-5"
        >
            {/* Quick Size Presets */}
            <div className="grid grid-cols-4 gap-2">
              {fontSizePresets.map((preset) => {
                const active = effectiveFontSize === preset.size
                const disabled =
                  preset.size < minFontSize || preset.size > maxFontSize
                return (
                  <button
                    key={preset.size}
                    type="button"
                    disabled={disabled}
                    onClick={() => setFontSize(preset.size)}
                    className={`rounded-lg border px-2 py-2 text-center text-xs font-medium transition-all disabled:cursor-not-allowed disabled:opacity-40 ${
                      active
                        ? "border-blue-600 bg-blue-500/10 text-blue-700 ring-1 ring-blue-600/20 dark:text-blue-300"
                        : "border-border bg-background text-foreground hover:bg-muted/50"
                    }`}
                  >
                    <div>{preset.label}</div>
                    <div className="font-mono text-[10px] text-muted-foreground">
                      {preset.size}px
                    </div>
                  </button>
                )
              })}
            </div>

            {/* Base Font Size Slider */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <Label className="text-sm font-medium text-foreground">
                  {t.settings.appearance.baseFontSizeLabel}
                </Label>
                <span className="font-mono text-xs font-semibold text-foreground tabular-nums">
                  {effectiveFontSize}px
                </span>
              </div>
              <Slider
                min={minFontSize}
                max={maxFontSize}
                step={1}
                value={[effectiveFontSize]}
                onValueChange={(value) =>
                  setFontSize(extractSliderNumber(value))
                }
              />
            </div>

            {/* Min and Max Font Size Controls */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-2 rounded-xl border bg-muted/30 p-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-muted-foreground">
                    {t.settings.appearance.minFontSizeLabel}
                  </span>
                  <span className="font-mono text-xs font-semibold text-foreground tabular-nums">
                    {minFontSize}px
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-xs"
                    disabled={minFontSize <= FONT_SIZE_BOUNDS.minLimit}
                    onClick={() => setMinFontSize(minFontSize - 1)}
                    aria-label="Decrease min font size"
                  >
                    <Minus className="size-3" />
                  </Button>
                  <Slider
                    min={FONT_SIZE_BOUNDS.minLimit}
                    max={Math.min(maxFontSize, FONT_SIZE_BOUNDS.maxLimit - 2)}
                    step={1}
                    value={[minFontSize]}
                    onValueChange={(value) =>
                      setMinFontSize(extractSliderNumber(value))
                    }
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-xs"
                    disabled={minFontSize >= maxFontSize}
                    onClick={() => setMinFontSize(minFontSize + 1)}
                    aria-label="Increase min font size"
                  >
                    <Plus className="size-3" />
                  </Button>
                </div>
              </div>

              <div className="space-y-2 rounded-xl border bg-muted/30 p-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-muted-foreground">
                    {t.settings.appearance.maxFontSizeLabel}
                  </span>
                  <span className="font-mono text-xs font-semibold text-foreground tabular-nums">
                    {maxFontSize}px
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-xs"
                    disabled={maxFontSize <= minFontSize}
                    onClick={() => setMaxFontSize(maxFontSize - 1)}
                    aria-label="Decrease max font size"
                  >
                    <Minus className="size-3" />
                  </Button>
                  <Slider
                    min={Math.max(minFontSize, FONT_SIZE_BOUNDS.minLimit + 2)}
                    max={FONT_SIZE_BOUNDS.maxLimit}
                    step={1}
                    value={[maxFontSize]}
                    onValueChange={(value) =>
                      setMaxFontSize(extractSliderNumber(value))
                    }
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-xs"
                    disabled={maxFontSize >= FONT_SIZE_BOUNDS.maxLimit}
                    onClick={() => setMaxFontSize(maxFontSize + 1)}
                    aria-label="Increase max font size"
                  >
                    <Plus className="size-3" />
                  </Button>
                </div>
              </div>
            </div>
        </CollapsibleSettingsCard>

        {/* Theme & Interface Style Card */}
        <CollapsibleSettingsCard
          open={openSections.display}
          onOpenChange={(open) => setSectionOpen("display", open)}
          icon={
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-rose-500/10 text-rose-600 ring-1 ring-rose-500/15 dark:text-rose-400">
              <Paintbrush className="size-4.5" />
            </div>
          }
          title={t.settings.appearance.displayCardTitle}
          description={t.settings.appearance.displayCardDesc}
          contentClassName="space-y-5"
        >
            {/* Color Theme Mode */}
            <div className="space-y-2.5">
              <Label className="text-sm font-medium text-foreground">
                {t.settings.appearance.themeModeLabel}
              </Label>
              <div className="grid grid-cols-3 gap-2.5">
                {themeOptions.map((option) => {
                  const Icon = option.icon
                  const selected = theme === option.id
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => setTheme(option.id)}
                      className={`flex flex-col items-center gap-2 rounded-xl border p-3 text-center transition-all ${
                        selected
                          ? "border-blue-600 bg-blue-500/5 text-blue-700 ring-2 ring-blue-600/20 dark:text-blue-300"
                          : "border-border bg-background text-foreground hover:border-foreground/20 hover:bg-muted/40"
                      }`}
                    >
                      <Icon className="size-4.5" />
                      <span className="text-xs font-medium">
                        {option.label}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>

            <Separator />

            {/* Corner Roundness */}
            <div className="space-y-2.5">
              <Label className="text-sm font-medium text-foreground">
                {t.settings.appearance.borderRadiusLabel}
              </Label>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {radiusOptions.map((option) => {
                  const selected = borderRadius === option.id
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => setBorderRadius(option.id)}
                      className={`flex flex-col items-center gap-2 rounded-xl border p-3 text-center transition-all ${
                        selected
                          ? "border-blue-600 bg-blue-500/5 ring-2 ring-blue-600/20"
                          : "border-border bg-background hover:border-foreground/20 hover:bg-muted/40"
                      }`}
                    >
                      <div
                        className={`size-6 border-2 border-foreground/50 bg-muted ${option.previewClass}`}
                      />
                      <span className="text-xs font-medium text-foreground">
                        {option.label}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>

            <Separator />

            {/* Dashboard Card Dragon Ornament Toggle */}
            <div className="flex items-center justify-between gap-3">
              <div>
                <Label
                  htmlFor="dashboard-card-dragon-toggle"
                  className="text-sm font-medium text-foreground"
                >
                  {t.settings.appearance.dashboardCardDragonLabel}
                </Label>
                <p className="text-xs text-muted-foreground">
                  {t.settings.appearance.dashboardCardDragonDesc}
                </p>
              </div>
              <Switch
                id="dashboard-card-dragon-toggle"
                checked={showDashboardCardDragon}
                onCheckedChange={setShowDashboardCardDragon}
              />
            </div>
        </CollapsibleSettingsCard>
      </div>

      {/* Language (i18n) Card */}
      <CollapsibleSettingsCard
        open={openSections.language}
        onOpenChange={(open) => setSectionOpen("language", open)}
        icon={
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-blue-500/10 text-blue-600 ring-1 ring-blue-500/15">
            <Globe className="size-4.5" />
          </div>
        }
        title={t.settings.languageCardTitle}
        description={t.settings.languageCardDesc}
      >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {languageOptions.map((option) => {
              const selected = locale === option.id
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setLocale(option.id)}
                  className={`flex items-center justify-between rounded-xl border p-4 text-left transition-all ${
                    selected
                      ? "border-blue-600 bg-blue-500/5 ring-2 ring-blue-600/20"
                      : "border-border bg-background hover:border-foreground/20 hover:bg-muted/40"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="text-2xl leading-none" aria-hidden="true">
                      {option.flag}
                    </span>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-foreground">
                          {option.nativeName}
                        </span>
                        {option.isDefault && (
                          <Badge
                            variant="secondary"
                            className="h-4.5 px-1.5 text-[10px]"
                          >
                            {t.common.defaultBadge}
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {option.name}
                      </p>
                    </div>
                  </div>

                  <div
                    className={`flex size-5 items-center justify-center rounded-full border ${
                      selected
                        ? "border-blue-600 bg-blue-600 text-white"
                        : "border-muted-foreground/30"
                    }`}
                  >
                    {selected && <Check className="size-3" />}
                  </div>
                </button>
              )
            })}
          </div>
      </CollapsibleSettingsCard>

      {/* Font Customization Grid */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        {/* Khmer Fonts */}
        <CollapsibleSettingsCard
          open={openSections.khmerFont}
          onOpenChange={(open) => setSectionOpen("khmerFont", open)}
          icon={
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-violet-500/10 text-violet-600 ring-1 ring-violet-500/15">
              <Type className="size-4.5" />
            </div>
          }
          title={t.settings.khmerFontTitle}
          description={t.settings.khmerFontDesc}
          contentClassName="space-y-3"
        >
            {khmerFontOptions.map((font) => {
              const selected = khmerFont === font.id
              return (
                <button
                  key={font.id}
                  type="button"
                  onClick={() => setKhmerFont(font.id)}
                  className={`flex w-full flex-col gap-2.5 rounded-xl border p-4 text-left transition-all ${
                    selected
                      ? "border-blue-600 bg-blue-500/5 ring-2 ring-blue-600/20"
                      : "border-border bg-background hover:border-foreground/20 hover:bg-muted/40"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-foreground">
                        {font.name}
                      </span>
                      {font.isDefault && (
                        <Badge
                          variant="secondary"
                          className="h-4.5 px-1.5 text-[10px]"
                        >
                          {t.common.defaultBadge}
                        </Badge>
                      )}
                    </div>
                    {selected && (
                      <Badge className="h-5 gap-1 rounded-full bg-blue-600 px-2 text-[10px] text-white">
                        <Check className="size-3" />
                        {t.common.selectedBadge}
                      </Badge>
                    )}
                  </div>

                  <p className="text-xs text-muted-foreground">
                    {font.description}
                  </p>

                  <div
                    className="rounded-lg bg-muted/60 px-3 py-2 text-base text-foreground"
                    style={{
                      fontFamily: `${KHMER_FONT_VARS[font.id]}, sans-serif`,
                    }}
                  >
                    {font.sample}
                  </div>
                </button>
              )
            })}
        </CollapsibleSettingsCard>

        {/* English Fonts */}
        <CollapsibleSettingsCard
          open={openSections.englishFont}
          onOpenChange={(open) => setSectionOpen("englishFont", open)}
          icon={
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 ring-1 ring-emerald-500/15">
              <Type className="size-4.5" />
            </div>
          }
          title={t.settings.englishFontTitle}
          description={t.settings.englishFontDesc}
          contentClassName="space-y-3"
        >
            {englishFontOptions.map((font) => {
              const selected = englishFont === font.id
              return (
                <button
                  key={font.id}
                  type="button"
                  onClick={() => setEnglishFont(font.id)}
                  className={`flex w-full flex-col gap-2.5 rounded-xl border p-4 text-left transition-all ${
                    selected
                      ? "border-blue-600 bg-blue-500/5 ring-2 ring-blue-600/20"
                      : "border-border bg-background hover:border-foreground/20 hover:bg-muted/40"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-foreground">
                        {font.name}
                      </span>
                      {font.isDefault && (
                        <Badge
                          variant="secondary"
                          className="h-4.5 px-1.5 text-[10px]"
                        >
                          {t.common.defaultBadge}
                        </Badge>
                      )}
                    </div>
                    {selected && (
                      <Badge className="h-5 gap-1 rounded-full bg-blue-600 px-2 text-[10px] text-white">
                        <Check className="size-3" />
                        {t.common.selectedBadge}
                      </Badge>
                    )}
                  </div>

                  <p className="text-xs text-muted-foreground">
                    {font.description}
                  </p>

                  <div
                    className="rounded-lg bg-muted/60 px-3 py-2 text-base font-medium text-foreground tabular-nums"
                    style={{
                      fontFamily: `${ENGLISH_FONT_VARS[font.id]}, sans-serif`,
                    }}
                  >
                    {font.sample}
                  </div>
                </button>
              )
            })}
        </CollapsibleSettingsCard>
      </div>

      {/* Live Preview Card */}
      <CollapsibleSettingsCard
        open={openSections.preview}
        onOpenChange={(open) => setSectionOpen("preview", open)}
        icon={
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 ring-1 ring-amber-500/15">
            <Sparkles className="size-4.5" />
          </div>
        }
        title={t.settings.previewTitle}
        description={t.settings.previewDesc}
      >
          <div className="rounded-xl border bg-muted/30 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-lg font-semibold text-foreground">
                {t.settings.previewSampleTitle}
              </h3>
              <Badge variant="outline" className="font-mono text-xs">
                {t.settings.previewReceiptLabel}
              </Badge>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {t.settings.previewSampleSubtitle}
            </p>
            <Separator className="my-4" />
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-muted-foreground">
                {t.settings.previewTotalLabel}
              </span>
              <span className="text-2xl font-bold text-blue-600 tabular-nums">
                $30,450.00
              </span>
            </div>
          </div>
      </CollapsibleSettingsCard>
    </div>
  )
}

export default StoreSettingsView
