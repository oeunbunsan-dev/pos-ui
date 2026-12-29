"use client"

import * as React from "react"
import {
  CheckCircle2,
  Loader2,
  Package,
  Pencil,
  Plus,
  Search,
  Tags,
  Trash2,
  XCircle,
} from "lucide-react"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/toast"
import {
  categoryService,
  type CategoryApiRecord,
} from "@/src/shared/apis/services/category.service"
import { useAppSettings } from "@/src/shared/providers/app-settings-provider"
import { formatApiError } from "@/src/shared/utils/api-error"

type StatusFilter = "all" | "active" | "inactive"

interface CategoryDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  editingCategory: CategoryApiRecord | null
  isKm: boolean
  onSaved: (saved: CategoryApiRecord, isEdit: boolean) => void
}

function CategoryCrudDialog({
  open,
  onOpenChange,
  editingCategory,
  isKm,
  onSaved,
}: CategoryDialogProps) {
  const [name, setName] = React.useState(editingCategory?.name ?? "")
  const [description, setDescription] = React.useState(
    editingCategory?.description ?? ""
  )
  const [isActive, setIsActive] = React.useState(
    editingCategory ? editingCategory.isActive : true
  )
  const [error, setError] = React.useState("")
  const [isSubmitting, setIsSubmitting] = React.useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = name.trim()
    if (!trimmed || isSubmitting) return

    setError("")
    setIsSubmitting(true)
    try {
      if (editingCategory) {
        const updated = await categoryService.updateCategory(
          editingCategory.id,
          {
            name: trimmed,
            description: description.trim(),
            isActive,
          }
        )
        onSaved(updated, true)
      } else {
        const created = await categoryService.createCategory({
          name: trimmed,
          description: description.trim() || undefined,
          isActive,
        })
        onSaved(created, false)
      }
      onOpenChange(false)
    } catch (err) {
      setError(
        formatApiError(
          err,
          isKm
            ? "មិនអាចរក្សាទុកប្រភេទទំនិញបានទេ។"
            : "Unable to save category. Please try again."
        )
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!isSubmitting) onOpenChange(nextOpen)
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Tags className="size-4 text-blue-600" />
            <span>
              {editingCategory
                ? isKm
                  ? "កែសម្រួលប្រភេទទំនិញ"
                  : "Edit Category"
                : isKm
                  ? "បន្ថែមប្រភេទទំនិញថ្មី"
                  : "New Category"}
            </span>
          </DialogTitle>
          <DialogDescription>
            {editingCategory
              ? isKm
                ? "ការប្តូរឈ្មោះប្រភេទទំនិញនឹងធ្វើបច្ចុប្បន្នភាពទំនិញដែលភ្ជាប់ដោយស្វ័យប្រវត្តិ។"
                : "Renaming a category will automatically update all linked items."
              : isKm
                ? "បង្កើតប្រភេទទំនិញថ្មីដើម្បីរៀបចំបញ្ជីទំនិញរបស់អ្នក។"
                : "Create a new category to organize your product catalog."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-1.5">
            <Label htmlFor="cat-name" className="text-xs font-medium">
              {isKm ? "ឈ្មោះប្រភេទទំនិញ" : "Category Name"} *
            </Label>
            <Input
              id="cat-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={isKm ? "ឧ. ប្រេងម៉ាស៊ីន, សំបកកង់..." : "e.g. Engine Oil, Tires..."}
              maxLength={120}
              required
              autoFocus
              disabled={isSubmitting}
            />
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="cat-desc" className="text-xs font-medium">
              {isKm ? "ការពិពណ៌នា (ស្រេចចិត្ត)" : "Description (Optional)"}
            </Label>
            <Textarea
              id="cat-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={
                isKm
                  ? "ព័ត៌មានបន្ថែមអំពីប្រភេទទំនិញនេះ..."
                  : "Short notes about this category..."
              }
              maxLength={500}
              disabled={isSubmitting}
            />
          </div>

          <div className="flex items-center justify-between rounded-lg border bg-muted/30 px-3 py-2.5">
            <div className="space-y-0.5">
              <Label
                htmlFor="cat-active"
                className="cursor-pointer text-xs font-medium"
              >
                {isKm ? "ស្ថានភាពសកម្ម" : "Active Status"}
              </Label>
              <p className="text-[11px] text-muted-foreground">
                {isKm
                  ? "បង្ហាញប្រភេទទំនិញនេះក្នុងបញ្ជីប្រើប្រាស់"
                  : "Make this category active for products"}
              </p>
            </div>
            <Switch
              id="cat-active"
              checked={isActive}
              onCheckedChange={setIsActive}
              disabled={isSubmitting}
            />
          </div>

          {error && (
            <p role="alert" className="text-xs text-destructive">
              {error}
            </p>
          )}

          <DialogFooter className="pt-1">
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={() => onOpenChange(false)}
            >
              {isKm ? "បោះបង់" : "Cancel"}
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting || !name.trim()}
              className="gap-1.5 bg-blue-600 text-white hover:bg-blue-700"
            >
              {isSubmitting && <Loader2 className="size-3.5 animate-spin" />}
              <span>
                {editingCategory
                  ? isKm
                    ? "រក្សាទុកការផ្លាស់ប្តូរ"
                    : "Save Changes"
                  : isKm
                    ? "បង្កើតប្រភេទទំនិញ"
                    : "Create Category"}
              </span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function CategoriesView() {
  const { locale } = useAppSettings()
  const isKm = locale === "km"

  const [categories, setCategories] = React.useState<CategoryApiRecord[]>([])
  const [loading, setLoading] = React.useState(true)
  const [searchQuery, setSearchQuery] = React.useState("")
  const [statusFilter, setStatusFilter] = React.useState<StatusFilter>("all")

  const [dialogOpen, setDialogOpen] = React.useState(false)
  const [editingCategory, setEditingCategory] =
    React.useState<CategoryApiRecord | null>(null)
  const [deleteTarget, setDeleteTarget] =
    React.useState<CategoryApiRecord | null>(null)
  const [isDeleting, setIsDeleting] = React.useState(false)
  const [togglingId, setTogglingId] = React.useState<string | null>(null)

  React.useEffect(() => {
    let active = true
    const load = async () => {
      try {
        const list = await categoryService.listCategories()
        if (active) {
          setCategories(list)
        }
      } catch (err) {
        if (active) {
          toast.add({
            type: "error",
            title: isKm
              ? "មិនអាចផ្ទុកបញ្ជីប្រភេទទំនិញបានទេ"
              : "Failed to load categories",
            description: formatApiError(err, ""),
          })
        }
      } finally {
        if (active) setLoading(false)
      }
    }
    void load()
    return () => {
      active = false
    }
  }, [isKm])

  const filteredCategories = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return categories.filter((cat) => {
      if (statusFilter === "active" && !cat.isActive) return false
      if (statusFilter === "inactive" && cat.isActive) return false
      if (!q) return true
      return (
        cat.name.toLowerCase().includes(q) ||
        (cat.description ?? "").toLowerCase().includes(q)
      )
    })
  }, [categories, searchQuery, statusFilter])

  const stats = React.useMemo(() => {
    const activeCount = categories.filter((c) => c.isActive).length
    const totalItems = categories.reduce((sum, c) => sum + (c.itemCount ?? 0), 0)
    return {
      total: categories.length,
      active: activeCount,
      inactive: categories.length - activeCount,
      totalItems,
    }
  }, [categories])

  const handleSaved = (saved: CategoryApiRecord, isEdit: boolean) => {
    setCategories((prev) => {
      const next = isEdit
        ? prev.map((c) => (c.id === saved.id ? saved : c))
        : [...prev, saved]
      return [...next].sort((a, b) => a.name.localeCompare(b.name))
    })
    toast.add({
      type: "success",
      title: isEdit
        ? isKm
          ? "បានកែសម្រួលប្រភេទទំនិញ"
          : "Category updated"
        : isKm
          ? "បានបង្កើតប្រភេទទំនិញថ្មី"
          : "Category created",
      description: saved.name,
    })
  }

  const handleToggleStatus = async (cat: CategoryApiRecord) => {
    if (togglingId) return
    setTogglingId(cat.id)
    try {
      const updated = await categoryService.updateCategory(cat.id, {
        isActive: !cat.isActive,
      })
      setCategories((prev) =>
        prev.map((c) => (c.id === updated.id ? updated : c))
      )
    } catch (err) {
      toast.add({
        type: "error",
        title: isKm ? "មិនអាចប្តូរស្ថានភាពបានទេ" : "Failed to update status",
        description: formatApiError(err, ""),
      })
    } finally {
      setTogglingId(null)
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget || isDeleting) return
    setIsDeleting(true)
    try {
      await categoryService.deleteCategory(deleteTarget.id)
      setCategories((prev) => prev.filter((c) => c.id !== deleteTarget.id))
      toast.add({
        type: "success",
        title: isKm ? "បានលុបប្រភេទទំនិញ" : "Category deleted",
        description: deleteTarget.name,
      })
      setDeleteTarget(null)
    } catch (err) {
      toast.add({
        type: "error",
        title: isKm
          ? "មិនអាចលុបប្រភេទទំនិញបានទេ"
          : "Failed to delete category",
        description: formatApiError(err, ""),
      })
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h2 className="text-xl font-semibold tracking-tight text-foreground">
            {isKm ? "គ្រប់គ្រងប្រភេទទំនិញ" : "Categories"}
          </h2>
          <p className="text-sm text-muted-foreground">
            {isKm
              ? "បង្កើត កែសម្រួល និងគ្រប់គ្រងប្រភេទទំនិញសម្រាប់ហាងរបស់អ្នក"
              : "Create, edit, organize, and manage product categories for your store."}
          </p>
        </div>

        <Button
          type="button"
          onClick={() => {
            setEditingCategory(null)
            setDialogOpen(true)
          }}
          className="gap-1.5 bg-blue-600 text-white shadow-xs hover:bg-blue-700"
        >
          <Plus className="size-4" />
          <span>{isKm ? "បន្ថែមប្រភេទថ្មី" : "New Category"}</span>
        </Button>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Card className="py-3.5 shadow-2xs">
          <CardContent className="flex items-center justify-between px-4">
            <div>
              <p className="text-xs text-muted-foreground">
                {isKm ? "ប្រភេទទំនិញសរុប" : "Total Categories"}
              </p>
              <p className="mt-0.5 text-2xl font-bold tabular-nums">
                {stats.total}
              </p>
            </div>
            <div className="flex size-10 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600">
              <Tags className="size-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="py-3.5 shadow-2xs">
          <CardContent className="flex items-center justify-between px-4">
            <div>
              <p className="text-xs text-muted-foreground">
                {isKm ? "កំពុងសកម្ម" : "Active"}
              </p>
              <p className="mt-0.5 text-2xl font-bold text-emerald-600 tabular-nums">
                {stats.active}
              </p>
            </div>
            <div className="flex size-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600">
              <CheckCircle2 className="size-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="py-3.5 shadow-2xs">
          <CardContent className="flex items-center justify-between px-4">
            <div>
              <p className="text-xs text-muted-foreground">
                {isKm ? "ទំនិញដែលភ្ជាប់សរុប" : "Linked Items"}
              </p>
              <p className="mt-0.5 text-2xl font-bold tabular-nums">
                {stats.totalItems}
              </p>
            </div>
            <div className="flex size-10 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600">
              <Package className="size-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filter Toolbar + Table */}
      <Card className="gap-0 overflow-hidden py-0 shadow-xs">
        <div className="flex flex-col gap-3 border-b p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative max-w-sm flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                isKm
                  ? "ស្វែងរកឈ្មោះ ឬការពិពណ៌នា..."
                  : "Search category name or description..."
              }
              className="h-9 bg-muted/40 pl-9 focus-visible:bg-background"
            />
          </div>

          <div className="inline-flex items-center rounded-lg border bg-muted/50 p-0.5">
            {(
              [
                { id: "all", label: isKm ? "ទាំងអស់" : "All" },
                { id: "active", label: isKm ? "សកម្ម" : "Active" },
                { id: "inactive", label: isKm ? "អសកម្ម" : "Inactive" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`h-7 rounded-md px-3 text-xs font-medium transition-colors ${
                  statusFilter === tab.id
                    ? "bg-blue-600 text-white shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/30 hover:bg-muted/30">
                <TableHead className="pl-4">
                  {isKm ? "ឈ្មោះប្រភេទទំនិញ" : "Category Name"}
                </TableHead>
                <TableHead>{isKm ? "ការពិពណ៌នា" : "Description"}</TableHead>
                <TableHead className="w-[120px] text-center">
                  {isKm ? "ចំនួនទំនិញ" : "Items"}
                </TableHead>
                <TableHead className="w-[130px] text-center">
                  {isKm ? "ស្ថានភាព" : "Status"}
                </TableHead>
                <TableHead className="w-[130px] pr-4 text-right">
                  {isKm ? "សកម្មភាព" : "Actions"}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <TableRow key={idx}>
                    <TableCell className="pl-4">
                      <Skeleton className="h-5 w-40" />
                    </TableCell>
                    <TableCell>
                      <Skeleton className="h-4 w-56" />
                    </TableCell>
                    <TableCell className="text-center">
                      <Skeleton className="mx-auto h-5 w-12" />
                    </TableCell>
                    <TableCell className="text-center">
                      <Skeleton className="mx-auto h-5 w-16" />
                    </TableCell>
                    <TableCell className="pr-4 text-right">
                      <Skeleton className="ml-auto h-7 w-16" />
                    </TableCell>
                  </TableRow>
                ))
              ) : filteredCategories.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="py-12 text-center">
                    <div className="flex flex-col items-center gap-2">
                      <div className="flex size-11 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                        <Tags className="size-5" />
                      </div>
                      <p className="text-sm font-medium text-foreground">
                        {isKm ? "រកមិនឃើញប្រភេទទំនិញទេ" : "No categories found"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {isKm
                          ? "សាកល្បងស្វែងរកពាក្យផ្សេង ឬបង្កើតប្រភេទទំនិញថ្មី។"
                          : "Try another search term or create a new category."}
                      </p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                filteredCategories.map((cat) => (
                  <TableRow key={cat.id}>
                    <TableCell className="pl-4 font-medium text-foreground">
                      <div className="flex items-center gap-2.5">
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-blue-500/10 text-blue-600">
                          <Tags className="size-4" />
                        </div>
                        <span className="truncate">{cat.name}</span>
                      </div>
                    </TableCell>
                    <TableCell className="max-w-[320px] truncate text-xs text-muted-foreground">
                      {cat.description || "—"}
                    </TableCell>
                    <TableCell className="text-center">
                      <Badge
                        variant="secondary"
                        className="rounded-full font-medium tabular-nums"
                      >
                        {cat.itemCount ?? 0}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-center">
                      <button
                        type="button"
                        disabled={togglingId === cat.id}
                        onClick={() => void handleToggleStatus(cat)}
                        className="inline-flex items-center gap-1 rounded-full transition-opacity hover:opacity-80 disabled:opacity-50"
                        title={
                          isKm
                            ? "ចុចដើម្បីប្តូរស្ថានភាព"
                            : "Click to toggle status"
                        }
                      >
                        {cat.isActive ? (
                          <Badge className="gap-1 rounded-full bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300">
                            <CheckCircle2 className="size-3" />
                            <span>{isKm ? "សកម្ម" : "Active"}</span>
                          </Badge>
                        ) : (
                          <Badge
                            variant="secondary"
                            className="gap-1 rounded-full text-muted-foreground"
                          >
                            <XCircle className="size-3" />
                            <span>{isKm ? "អសកម្ម" : "Inactive"}</span>
                          </Badge>
                        )}
                      </button>
                    </TableCell>
                    <TableCell className="pr-4 text-right">
                      <div className="inline-flex items-center justify-end gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => {
                            setEditingCategory(cat)
                            setDialogOpen(true)
                          }}
                          aria-label={`Edit ${cat.name}`}
                          className="text-muted-foreground hover:text-blue-600"
                        >
                          <Pencil className="size-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => setDeleteTarget(cat)}
                          aria-label={`Delete ${cat.name}`}
                          className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </Card>

      <CategoryCrudDialog
        key={
          dialogOpen
            ? editingCategory?.id ?? "new-category"
            : "closed-category-dialog"
        }
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        editingCategory={editingCategory}
        isKm={isKm}
        onSaved={handleSaved}
      />

      <AlertDialog
        open={deleteTarget !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen && !isDeleting) setDeleteTarget(null)
        }}
      >
        <AlertDialogContent className="sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {isKm ? "លុបប្រភេទទំនិញ?" : "Delete Category?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {isKm
                ? `តើអ្នកប្រាកដជាចង់លុបប្រភេទទំនិញ "${deleteTarget?.name ?? ""}" មែនទេ?`
                : `Are you sure you want to delete "${deleteTarget?.name ?? ""}"?`}
              {(deleteTarget?.itemCount ?? 0) > 0 && (
                <span className="mt-1.5 block font-medium text-amber-600 dark:text-amber-400">
                  {isKm
                    ? `ប្រភេទនេះមានទំនិញ ${deleteTarget?.itemCount} មុខ។ ទំនិញទាំងនោះនឹងមិនត្រូវបានលុបទេ។`
                    : `This category is currently assigned to ${deleteTarget?.itemCount} item(s). Existing items will not be deleted.`}
                </span>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>
              {isKm ? "បោះបង់" : "Cancel"}
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={isDeleting}
              onClick={() => void handleConfirmDelete()}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {isDeleting && <Loader2 className="mr-1.5 size-3.5 animate-spin" />}
              {isKm ? "លុប" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

export default CategoriesView
