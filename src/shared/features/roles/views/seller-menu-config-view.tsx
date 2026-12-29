"use client"

import * as React from "react"
import Link from "next/link"
import {
  ArrowDown,
  ArrowUp,
  GripVertical,
  ListOrdered,
  Loader2,
  RotateCcw,
  Save,
  ShieldAlert,
  Star,
  Store,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { toast } from "@/components/ui/toast"
import {
  roleService,
  type SellerMenuItemConfig,
  type SellerMenuItemId,
} from "@/src/shared/apis/services/role.service"
import {
  NAV_ITEMS,
  type NavItem,
} from "@/src/shared/features/dashboard/data/dashboard-data"
import { useAppSettings } from "@/src/shared/providers/app-settings-provider"
import {
  getApiErrorMessage,
  getApiErrorStatus,
} from "@/src/shared/utils/api-error"
import tokenStorage, { isAdminToken } from "@/src/shared/utils/token"

export const SELLER_MENU_UPDATED_EVENT = "ekran:seller-menu-updated"
export const SELLER_MENU_STORAGE_KEY = "ekran_pos_seller_menu_v1"

const DEFAULT_SELLER_MENU_ITEMS: SellerMenuItemConfig[] = [
  { id: "dashboard", visible: true, order: 0, isDefault: true },
  { id: "sales", visible: true, order: 1, isDefault: false },
  { id: "invoices", visible: true, order: 2, isDefault: false },
  { id: "customers", visible: true, order: 3, isDefault: false },
  { id: "items", visible: true, order: 4, isDefault: false },
  { id: "categories", visible: true, order: 5, isDefault: false },
  { id: "units", visible: false, order: 6, isDefault: false },
  { id: "suppliers", visible: false, order: 7, isDefault: false },
  { id: "receiving", visible: false, order: 8, isDefault: false },
  { id: "reports", visible: false, order: 9, isDefault: false },
  { id: "employees", visible: false, order: 10, isDefault: false },
  { id: "auditLogs", visible: false, order: 11, isDefault: false },
]

const NAV_ITEM_BY_ID = new Map<string, NavItem>(
  NAV_ITEMS.map((item) => [item.id, item]),
)

export function getSellerDefaultHref(
  items: SellerMenuItemConfig[] | null | undefined,
  explicitDefaultId?: SellerMenuItemId,
): string {
  if (explicitDefaultId) {
    const match = NAV_ITEM_BY_ID.get(explicitDefaultId)
    if (match) return match.href
  }
  if (Array.isArray(items) && items.length > 0) {
    const sorted = [...items].sort((a, b) => a.order - b.order)
    const defaultItem =
      sorted.find((i) => i.isDefault && i.visible) ??
      sorted.find((i) => i.visible)
    if (defaultItem) {
      const match = NAV_ITEM_BY_ID.get(defaultItem.id)
      if (match) return match.href
    }
  }
  return "/dashboard"
}

function reindex(items: SellerMenuItemConfig[]): SellerMenuItemConfig[] {
  const indexed = items.map((item, idx) => ({
    ...item,
    order: idx,
    isDefault: Boolean(item.isDefault),
  }))
  const hasVisibleDefault = indexed.some((i) => i.isDefault && i.visible)
  if (hasVisibleDefault) return indexed

  const firstVisible = indexed.find((i) => i.visible)
  if (!firstVisible) {
    return indexed.map((i) => ({ ...i, isDefault: false }))
  }
  return indexed.map((i) => ({
    ...i,
    isDefault: i.id === firstVisible.id,
  }))
}

export function SellerMenuConfigView() {
  const { t } = useAppSettings()
  const sm = t.sellerMenuPage
  const rp = t.rolesPage

  const [items, setItems] = React.useState<SellerMenuItemConfig[]>([])
  const [savedSnapshot, setSavedSnapshot] = React.useState<string>("")
  const [loading, setLoading] = React.useState(true)
  const [saving, setSaving] = React.useState(false)
  const [forbidden, setForbidden] = React.useState(false)
  const [draggedId, setDraggedId] = React.useState<SellerMenuItemId | null>(
    null,
  )
  const [dragOverId, setDragOverId] = React.useState<SellerMenuItemId | null>(
    null,
  )

  React.useEffect(() => {
    let cancelled = false

    const load = async () => {
      try {
        const token = await tokenStorage.getAccessToken()
        const isAdmin = isAdminToken(token)
        if (!isAdmin) {
          try {
            const me = await roleService.getMyPermissions()
            if (!me.isSystemAdmin) {
              if (!cancelled) {
                setForbidden(true)
                setLoading(false)
              }
              return
            }
          } catch {
            if (!cancelled) {
              setForbidden(true)
              setLoading(false)
            }
            return
          }
        }

        const res = await roleService.getSellerMenu()
        if (cancelled) return
        const normalized = reindex(res.items)
        setItems(normalized)
        setSavedSnapshot(JSON.stringify(normalized))
      } catch (error) {
        if (cancelled) return
        if (getApiErrorStatus(error) === 403) {
          setForbidden(true)
        } else {
          toast.add({
            type: "error",
            title: sm.loadErrorTitle,
            description: getApiErrorMessage(error),
          })
          const fallback = reindex(DEFAULT_SELLER_MENU_ITEMS)
          setItems(fallback)
          setSavedSnapshot(JSON.stringify(fallback))
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [sm.loadErrorTitle])

  const isDirty = React.useMemo(
    () => !loading && JSON.stringify(items) !== savedSnapshot,
    [items, loading, savedSnapshot],
  )

  const visibleItems = React.useMemo(
    () => items.filter((item) => item.visible),
    [items],
  )

  const activeDefaultItem = React.useMemo(
    () =>
      items.find((item) => item.isDefault && item.visible) ??
      visibleItems[0] ??
      null,
    [items, visibleItems],
  )

  const handleToggleVisible = (id: SellerMenuItemId, checked: boolean) => {
    setItems((prev) =>
      reindex(
        prev.map((item) =>
          item.id === id
            ? { ...item, visible: checked, isDefault: checked ? item.isDefault : false }
            : item,
        ),
      ),
    )
  }

  const handleSetActiveRoute = (id: SellerMenuItemId) => {
    setItems((prev) =>
      reindex(
        prev.map((item) => ({
          ...item,
          visible: item.id === id ? true : item.visible,
          isDefault: item.id === id,
        })),
      ),
    )
  }

  const handleMove = (index: number, direction: -1 | 1) => {
    const target = index + direction
    if (target < 0 || target >= items.length) return
    setItems((prev) => {
      const next = [...prev]
      const [moved] = next.splice(index, 1)
      next.splice(target, 0, moved)
      return reindex(next)
    })
  }

  const handleDropOn = (targetId: SellerMenuItemId) => {
    if (!draggedId || draggedId === targetId) {
      setDraggedId(null)
      setDragOverId(null)
      return
    }
    setItems((prev) => {
      const fromIndex = prev.findIndex((i) => i.id === draggedId)
      const toIndex = prev.findIndex((i) => i.id === targetId)
      if (fromIndex === -1 || toIndex === -1) return prev
      const next = [...prev]
      const [moved] = next.splice(fromIndex, 1)
      next.splice(toIndex, 0, moved)
      return reindex(next)
    })
    setDraggedId(null)
    setDragOverId(null)
  }

  const handleReset = () => {
    setItems(reindex(DEFAULT_SELLER_MENU_ITEMS))
  }

  const handleSave = async () => {
    if (!items.length || saving) return
    setSaving(true)
    try {
      const payload = reindex(items)
      const defaultId = payload.find((i) => i.isDefault && i.visible)?.id
      const updated = await roleService.updateSellerMenu(payload, defaultId)
      const normalized = reindex(updated.items)
      setItems(normalized)
      setSavedSnapshot(JSON.stringify(normalized))
      try {
        window.localStorage.setItem(
          SELLER_MENU_STORAGE_KEY,
          JSON.stringify(normalized),
        )
      } catch {
        // Ignore storage quota errors
      }
      window.dispatchEvent(new CustomEvent(SELLER_MENU_UPDATED_EVENT))
      toast.add({
        type: "success",
        title: sm.savedTitle,
        description: sm.savedDesc,
      })
    } catch (error) {
      toast.add({
        type: "error",
        title: sm.saveErrorTitle,
        description: getApiErrorMessage(error),
      })
    } finally {
      setSaving(false)
    }
  }

  if (forbidden) {
    return (
      <div className="flex flex-1 items-center justify-center py-16">
        <Card className="flex max-w-md flex-col items-center gap-4 p-8 text-center shadow-xs">
          <div className="flex size-12 items-center justify-center rounded-full bg-rose-500/10 text-rose-600">
            <ShieldAlert className="size-6" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-lg font-semibold text-foreground">
              {rp.forbiddenTitle}
            </h2>
            <p className="text-sm text-muted-foreground">{rp.forbiddenDesc}</p>
          </div>
          <Button
            render={<Link href="/dashboard" />}
            className="mt-1 bg-blue-600 text-white hover:bg-blue-700"
          >
            {t.common.backToDashboard}
          </Button>
        </Card>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Page Header */}
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {sm.title}
          </h1>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <span className="font-medium text-foreground/80">
              {sm.breadcrumbParent}
            </span>
            <span aria-hidden="true" className="text-muted-foreground/60">
              •
            </span>
            <span>{sm.breadcrumbCurrent}</span>
          </div>
        </div>
        {!loading && (
          <Badge
            variant="secondary"
            className="w-fit rounded-full bg-blue-500/10 px-3 py-1 text-xs font-semibold text-blue-700 tabular-nums dark:text-blue-300"
          >
            {sm.assignedCount
              .replace("{count}", String(visibleItems.length))
              .replace("{total}", String(items.length))}
          </Badge>
        )}
      </div>

      <p className="text-sm text-muted-foreground">{sm.subtitle}</p>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[1fr_300px]">
        {/* Left: Assign & Rearrange List */}
        <Card className="gap-0 overflow-hidden rounded-xl border bg-card py-0 shadow-xs">
          <div className="flex items-center justify-between border-b bg-muted/35 px-5 py-3">
            <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <ListOrdered className="size-4 text-blue-600" />
              <span>{sm.dragHint}</span>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleReset}
              disabled={loading || saving}
              className="h-7 gap-1.5 px-2.5 text-xs text-muted-foreground hover:text-foreground"
            >
              <RotateCcw className="size-3.5" />
              <span>{sm.resetButton}</span>
            </Button>
          </div>

          <div className="divide-y">
            {loading
              ? Array.from({ length: 7 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-3 px-5 py-3.5"
                  >
                    <div className="flex items-center gap-3">
                      <Skeleton className="size-4 rounded" />
                      <Skeleton className="size-8 rounded-lg" />
                      <div className="space-y-1.5">
                        <Skeleton className="h-4 w-32" />
                        <Skeleton className="h-3 w-48" />
                      </div>
                    </div>
                    <Skeleton className="h-5 w-10 rounded-full" />
                  </div>
                ))
              : items.map((entry, index) => {
                  const navItem = NAV_ITEM_BY_ID.get(entry.id)
                  if (!navItem) return null
                  const Icon = navItem.icon
                  const label = t.nav[navItem.id]
                  const desc = t.moduleDescriptions[navItem.id]
                  const isDragging = draggedId === entry.id
                  const isDragOver =
                    dragOverId === entry.id && draggedId !== entry.id

                  return (
                    <div
                      key={entry.id}
                      draggable
                      onDragStart={(e) => {
                        setDraggedId(entry.id)
                        e.dataTransfer.effectAllowed = "move"
                      }}
                      onDragOver={(e) => {
                        e.preventDefault()
                        e.dataTransfer.dropEffect = "move"
                        if (dragOverId !== entry.id) {
                          setDragOverId(entry.id)
                        }
                      }}
                      onDragLeave={() => {
                        if (dragOverId === entry.id) {
                          setDragOverId(null)
                        }
                      }}
                      onDrop={(e) => {
                        e.preventDefault()
                        handleDropOn(entry.id)
                      }}
                      onDragEnd={() => {
                        setDraggedId(null)
                        setDragOverId(null)
                      }}
                      className={`flex items-center justify-between gap-3 px-4 py-3 transition-colors sm:px-5 ${
                        isDragging
                          ? "bg-muted/60 opacity-50"
                          : isDragOver
                            ? "border-t-2 border-t-blue-600 bg-blue-500/5"
                            : entry.visible
                              ? "bg-card hover:bg-muted/25"
                              : "bg-muted/15 opacity-75 hover:bg-muted/30"
                      }`}
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <div
                          className="cursor-grab text-muted-foreground/60 hover:text-foreground active:cursor-grabbing"
                          title={sm.dragHint}
                        >
                          <GripVertical className="size-4" />
                        </div>

                        <span className="w-5 text-center text-xs font-semibold text-muted-foreground tabular-nums">
                          {index + 1}
                        </span>

                        <div
                          className={`flex size-9 shrink-0 items-center justify-center rounded-lg border ${
                            entry.visible
                              ? "border-blue-500/20 bg-blue-500/10 text-blue-600"
                              : "border-border bg-muted text-muted-foreground"
                          }`}
                        >
                          <Icon className="size-4" />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="truncate text-sm font-semibold text-foreground">
                              {label}
                            </p>
                            <Badge
                              variant="secondary"
                              className={`h-5 rounded-full px-2 text-[10px] font-medium ${
                                entry.visible
                                  ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                                  : "bg-muted text-muted-foreground"
                              }`}
                            >
                              {entry.visible ? sm.visibleLabel : sm.hiddenLabel}
                            </Badge>
                            {entry.isDefault && entry.visible && (
                              <Badge
                                variant="secondary"
                                className="h-5 gap-1 rounded-full bg-amber-500/15 px-2 text-[10px] font-semibold text-amber-700 dark:text-amber-300"
                              >
                                <Star className="size-2.5 fill-current" />
                                <span>{sm.activeRouteLabel}</span>
                              </Badge>
                            )}
                          </div>
                          <p className="truncate text-xs text-muted-foreground">
                            {desc}
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <Button
                          type="button"
                          variant={
                            entry.isDefault && entry.visible
                              ? "default"
                              : "outline"
                          }
                          size="icon"
                          disabled={saving}
                          onClick={() => handleSetActiveRoute(entry.id)}
                          aria-label={`${sm.setActiveRoute}: ${label}`}
                          title={
                            entry.isDefault && entry.visible
                              ? sm.activeRouteLabel
                              : sm.setActiveRoute
                          }
                          className={`size-7 ${
                            entry.isDefault && entry.visible
                              ? "bg-amber-500 text-white hover:bg-amber-600"
                              : "text-muted-foreground hover:text-amber-600"
                          }`}
                        >
                          <Star
                            className={`size-3.5 ${
                              entry.isDefault && entry.visible
                                ? "fill-current"
                                : ""
                            }`}
                          />
                        </Button>

                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            disabled={index === 0 || saving}
                            onClick={() => handleMove(index, -1)}
                            aria-label={`${sm.moveUp} ${label}`}
                            title={sm.moveUp}
                            className="size-7"
                          >
                            <ArrowUp className="size-3.5" />
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            disabled={index === items.length - 1 || saving}
                            onClick={() => handleMove(index, 1)}
                            aria-label={`${sm.moveDown} ${label}`}
                            title={sm.moveDown}
                            className="size-7"
                          >
                            <ArrowDown className="size-3.5" />
                          </Button>
                        </div>

                        <Switch
                          checked={entry.visible}
                          disabled={saving}
                          onCheckedChange={(checked) =>
                            handleToggleVisible(entry.id, Boolean(checked))
                          }
                          aria-label={label}
                        />
                      </div>
                    </div>
                  )
                })}
          </div>

          <div className="flex items-center justify-end border-t bg-background/60 px-5 py-3.5">
            <Button
              type="button"
              onClick={() => void handleSave()}
              disabled={loading || saving || !isDirty}
              className="h-10 gap-2 rounded-lg bg-blue-600 px-5 text-sm font-medium text-white shadow-xs hover:bg-blue-700 disabled:opacity-50"
            >
              {saving ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Save className="size-4" />
              )}
              <span>{saving ? sm.savingButton : sm.saveButton}</span>
            </Button>
          </div>
        </Card>

        {/* Right: Live Seller Sidebar Preview */}
        <Card className="sticky top-18 gap-0 overflow-hidden rounded-xl border bg-card py-0 shadow-xs">
          <div className="border-b px-4 py-3">
            <p className="text-sm font-semibold text-foreground">
              {sm.previewTitle}
            </p>
            <p className="text-xs text-muted-foreground">
              {sm.previewSubtitle}
            </p>
          </div>

          <div className="p-3">
            <div className="overflow-hidden rounded-xl border bg-[var(--sidebar)] p-2.5 text-[var(--sidebar-foreground)] shadow-inner">
              <div className="mb-3 flex items-center gap-2 border-b border-[var(--sidebar-border)] pb-2.5">
                <div className="flex size-7 items-center justify-center rounded-md bg-[var(--sidebar-primary)] text-white">
                  <Store className="size-3.5" />
                </div>
                <div className="min-w-0 leading-tight">
                  <p className="truncate text-xs font-semibold">
                    {t.brand.title}
                  </p>
                  <p className="truncate text-[10px] opacity-65">Seller</p>
                </div>
              </div>

              {loading ? (
                <div className="space-y-2">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <Skeleton key={i} className="h-8 w-full rounded-lg opacity-30" />
                  ))}
                </div>
              ) : visibleItems.length === 0 ? (
                <p className="px-2 py-6 text-center text-xs opacity-65">
                  {sm.previewEmpty}
                </p>
              ) : (
                <div className="space-y-1">
                  {visibleItems.map((entry) => {
                    const navItem = NAV_ITEM_BY_ID.get(entry.id)
                    if (!navItem) return null
                    const Icon = navItem.icon
                    const label = t.nav[navItem.id]
                    const isDefault = activeDefaultItem?.id === entry.id
                    return (
                      <div
                        key={entry.id}
                        className={`flex h-8 items-center justify-between gap-2 rounded-lg px-2.5 text-xs ${
                          isDefault
                            ? "bg-[var(--sidebar-primary)] font-medium text-white"
                            : "opacity-80"
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <Icon className="size-3.5 shrink-0" />
                          <span className="truncate">{label}</span>
                        </div>
                        {isDefault && (
                          <Star className="size-3 shrink-0 fill-current opacity-90" />
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            {!loading && activeDefaultItem && (
              <div className="mt-2.5 flex items-center justify-between rounded-lg border bg-muted/30 px-3 py-2 text-xs">
                <span className="text-muted-foreground">
                  {sm.previewActiveRoute}
                </span>
                <code className="rounded bg-background px-1.5 py-0.5 font-mono text-[11px] font-semibold text-blue-600">
                  {NAV_ITEM_BY_ID.get(activeDefaultItem.id)?.href ?? "/dashboard"}
                </code>
              </div>
            )}
          </div>
        </Card>
      </div>
    </div>
  )
}
