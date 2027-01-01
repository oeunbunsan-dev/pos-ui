"use client"

import * as React from "react"
import { Loader2, Plus } from "lucide-react"

import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxSeparator,
} from "@/components/ui/combobox"
import { toast } from "@/components/ui/toast"
import {
  unitService,
  type MasterUnitRecord,
} from "@/src/shared/apis/services/unit.service"
import { useAppSettings } from "@/src/shared/providers/app-settings-provider"

const CREATE_OPTION_PREFIX = "__create__:"

interface UnitOption {
  value: string
  name: string
  shortName?: string | null
  isCreate?: boolean
}

interface BaseUnitComboboxProps {
  id?: string
  value: string
  onChange: (value: string) => void
  masterUnits: MasterUnitRecord[]
  onUnitCreated?: (unit: MasterUnitRecord) => void
  disabled?: boolean
  placeholder?: string
}

export function BaseUnitCombobox({
  id,
  value,
  onChange,
  masterUnits,
  onUnitCreated,
  disabled = false,
  placeholder,
}: BaseUnitComboboxProps) {
  const { t } = useAppSettings()
  const [open, setOpen] = React.useState(false)
  const [draftInput, setDraftInput] = React.useState("")
  const [hasTyped, setHasTyped] = React.useState(false)
  const [isCreating, setIsCreating] = React.useState(false)

  const inputValue = hasTyped ? draftInput : value

  const allUnits = React.useMemo<UnitOption[]>(() => {
    const map = new Map<string, UnitOption>()
    for (const u of masterUnits) {
      if (u.isActive === false) continue
      const trimmed = u.name.trim()
      if (!trimmed) continue
      const key = trimmed.toLowerCase()
      if (!map.has(key)) {
        map.set(key, {
          value: trimmed,
          name: trimmed,
          shortName: u.shortName,
        })
      }
    }
    const currentTrimmed = value.trim()
    if (currentTrimmed && !map.has(currentTrimmed.toLowerCase())) {
      map.set(currentTrimmed.toLowerCase(), {
        value: currentTrimmed,
        name: currentTrimmed,
      })
    }
    return Array.from(map.values())
  }, [masterUnits, value])

  const trimmedQuery = hasTyped ? inputValue.trim() : ""

  const filteredUnits = React.useMemo<UnitOption[]>(() => {
    if (!trimmedQuery) return allUnits
    const q = trimmedQuery.toLowerCase()
    return allUnits.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        (u.shortName && u.shortName.toLowerCase().includes(q))
    )
  }, [allUnits, trimmedQuery])

  const canQuickCreate = React.useMemo(() => {
    if (!trimmedQuery) return false
    const q = trimmedQuery.toLowerCase()
    return !allUnits.some((u) => u.name.toLowerCase() === q)
  }, [allUnits, trimmedQuery])

  const createOption = React.useMemo<UnitOption | null>(
    () =>
      canQuickCreate
        ? {
            value: `${CREATE_OPTION_PREFIX}${trimmedQuery}`,
            name: trimmedQuery,
            isCreate: true,
          }
        : null,
    [canQuickCreate, trimmedQuery]
  )

  const selectableItems = React.useMemo<UnitOption[]>(
    () => (createOption ? [...filteredUnits, createOption] : filteredUnits),
    [filteredUnits, createOption]
  )

  const selectedOption = React.useMemo<UnitOption | null>(
    () => allUnits.find((u) => u.name === value) ?? null,
    [allUnits, value]
  )

  const handleQuickCreate = React.useCallback(
    async (unitName: string) => {
      const trimmed = unitName.trim()
      if (!trimmed || isCreating) return

      setIsCreating(true)
      try {
        const created = await unitService.createUnit({
          name: trimmed,
          shortName: trimmed.slice(0, 32),
          defaultConversionFactor: 1,
          isActive: true,
        })
        onUnitCreated?.(created)
        onChange(created.name)
        setHasTyped(false)
        setOpen(false)
        toast.add({
          type: "success",
          title: t.items.unitCreated,
          description: created.name,
        })
      } catch (error) {
        console.error("Error creating base unit:", error)
        const message =
          typeof error === "object" &&
          error !== null &&
          "message" in error &&
          typeof error.message === "string"
            ? error.message
            : t.items.unitCreateError
        toast.add({
          type: "error",
          title: message,
        })
      } finally {
        setIsCreating(false)
      }
    },
    [isCreating, onChange, onUnitCreated, t.items.unitCreateError, t.items.unitCreated]
  )

  return (
    <Combobox
      items={selectableItems}
      value={selectedOption}
      open={open}
      onOpenChange={(nextOpen) => {
        if (isCreating) return
        setOpen(nextOpen)
        if (!nextOpen) {
          setHasTyped(false)
        }
      }}
      inputValue={inputValue}
      onInputValueChange={(nextInput, details) => {
        if (details.reason === "input-change" || details.reason === "input-clear") {
          setDraftInput(nextInput)
          setHasTyped(true)
        }
      }}
      onValueChange={(nextOption) => {
        if (!nextOption) return
        if (nextOption.isCreate) {
          void handleQuickCreate(nextOption.name)
          return
        }
        onChange(nextOption.name)
        setHasTyped(false)
        setOpen(false)
      }}
      itemToStringLabel={(item) => (item ? item.name : "")}
      itemToStringValue={(item) => (item ? item.value : "")}
      isItemEqualToValue={(item, val) => item.value === val.value}
      filter={null}
      autoHighlight
      disabled={disabled || isCreating}
    >
      <ComboboxInput
        id={id}
        className="w-full"
        placeholder={placeholder ?? t.items.baseUnitPlaceholder}
        disabled={disabled || isCreating}
        showTrigger
      />
      <ComboboxContent>
        <ComboboxList>
          {filteredUnits.map((option) => (
            <ComboboxItem key={option.value} value={option}>
              <span className="truncate">{option.name}</span>
              {option.shortName &&
                option.shortName.toLowerCase() !== option.name.toLowerCase() && (
                  <span className="ml-auto text-xs text-muted-foreground">
                    {option.shortName}
                  </span>
                )}
            </ComboboxItem>
          ))}
          {createOption && (
            <>
              {filteredUnits.length > 0 && <ComboboxSeparator />}
              <ComboboxItem
                key={createOption.value}
                value={createOption}
                className="font-medium text-blue-600 data-highlighted:text-blue-700 dark:text-blue-400 dark:data-highlighted:text-blue-300"
              >
                {isCreating ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Plus className="size-3.5" />
                )}
                <span className="truncate">
                  {t.items.createUnit} &ldquo;{createOption.name}&rdquo;
                </span>
              </ComboboxItem>
            </>
          )}
        </ComboboxList>
        {selectableItems.length === 0 && (
          <ComboboxEmpty>{t.items.noUnitsFound}</ComboboxEmpty>
        )}
      </ComboboxContent>
    </Combobox>
  )
}
