"use client"

import { Check, Globe, RotateCcw, Sparkles, Type } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import {
  ENGLISH_FONT_VARS,
  KHMER_FONT_VARS,
  type EnglishFontId,
  type KhmerFontId,
  type Locale,
} from "@/src/shared/i18n/translations"
import {
  DEFAULT_STORE_SETTINGS,
  useAppSettings,
} from "@/src/shared/providers/app-settings-provider"

export function StoreSettingsView() {
  const {
    locale,
    khmerFont,
    englishFont,
    t,
    setLocale,
    setKhmerFont,
    setEnglishFont,
    resetSettings,
  } = useAppSettings()

  const isDefault =
    locale === DEFAULT_STORE_SETTINGS.locale &&
    khmerFont === DEFAULT_STORE_SETTINGS.khmerFont &&
    englishFont === DEFAULT_STORE_SETTINGS.englishFont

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

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h2 className="text-xl font-semibold tracking-tight text-foreground">
            {t.settings.title}
          </h2>
          <p className="text-sm text-muted-foreground">{t.settings.subtitle}</p>
        </div>

        <div className="flex items-center gap-2">
          <Badge
            variant="secondary"
            className="h-7 gap-1.5 rounded-full bg-emerald-500/10 px-3 text-xs font-medium text-emerald-700 dark:text-emerald-300"
          >
            <Check className="size-3.5" />
            {t.common.savedChanges}
          </Badge>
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

      {/* Language (i18n) Card */}
      <Card className="shadow-xs">
        <CardHeader>
          <div className="flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-lg bg-blue-500/10 text-blue-600 ring-1 ring-blue-500/15">
              <Globe className="size-4.5" />
            </div>
            <div>
              <CardTitle className="text-base">
                {t.settings.languageCardTitle}
              </CardTitle>
              <CardDescription>{t.settings.languageCardDesc}</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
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
        </CardContent>
      </Card>

      {/* Font Customization Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Khmer Fonts */}
        <Card className="shadow-xs">
          <CardHeader>
            <div className="flex items-center gap-2.5">
              <div className="flex size-9 items-center justify-center rounded-lg bg-violet-500/10 text-violet-600 ring-1 ring-violet-500/15">
                <Type className="size-4.5" />
              </div>
              <div>
                <CardTitle className="text-base">
                  {t.settings.khmerFontTitle}
                </CardTitle>
                <CardDescription>{t.settings.khmerFontDesc}</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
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
          </CardContent>
        </Card>

        {/* English Fonts */}
        <Card className="shadow-xs">
          <CardHeader>
            <div className="flex items-center gap-2.5">
              <div className="flex size-9 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 ring-1 ring-emerald-500/15">
                <Type className="size-4.5" />
              </div>
              <div>
                <CardTitle className="text-base">
                  {t.settings.englishFontTitle}
                </CardTitle>
                <CardDescription>{t.settings.englishFontDesc}</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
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
          </CardContent>
        </Card>
      </div>

      {/* Live Preview Card */}
      <Card className="shadow-xs">
        <CardHeader>
          <div className="flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 ring-1 ring-amber-500/15">
              <Sparkles className="size-4.5" />
            </div>
            <div>
              <CardTitle className="text-base">
                {t.settings.previewTitle}
              </CardTitle>
              <CardDescription>{t.settings.previewDesc}</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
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
        </CardContent>
      </Card>
    </div>
  )
}

export default StoreSettingsView
