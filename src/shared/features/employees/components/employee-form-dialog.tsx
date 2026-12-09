"use client"

import * as React from "react"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { ImageUploadField } from "@/src/shared/components/customs/form/image-upload-field"
import { CUSTOMER_LOCATIONS } from "@/src/shared/features/customer/data/customer-data"
import {
  ALL_PERMISSIONS,
  ROLE_DEFAULT_PERMISSIONS,
  type Employee,
  type EmployeeRole,
  type PermissionModule,
} from "@/src/shared/features/employees/data/employee-data"
import { useAppSettings } from "@/src/shared/providers/app-settings-provider"
import { getApiErrorMessage } from "@/src/shared/utils/api-error"

export interface EmployeeFormValues {
  name: string
  username: string
  email: string
  phoneNumber: string
  password?: string
  role: EmployeeRole
  location: string
  avatarUrl: string | null
  active: boolean
  permissions: PermissionModule[]
}

interface EmployeeFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  editingEmployee: Employee | null
  onSubmit: (values: EmployeeFormValues) => Promise<void>
}

export function EmployeeFormDialog({
  open,
  onOpenChange,
  editingEmployee,
  onSubmit,
}: EmployeeFormDialogProps) {
  const { t } = useAppSettings()

  const [name, setName] = React.useState(editingEmployee?.name ?? "")
  const [username, setUsername] = React.useState(
    editingEmployee?.username ?? ""
  )
  const [email, setEmail] = React.useState(editingEmployee?.email ?? "")
  const [phoneNumber, setPhoneNumber] = React.useState(
    editingEmployee?.phoneNumber ?? ""
  )
  const [password, setPassword] = React.useState("")
  const [role, setRole] = React.useState<EmployeeRole>(
    editingEmployee?.role ?? "cashier"
  )
  const [location, setLocation] = React.useState<string>(
    editingEmployee?.location || CUSTOMER_LOCATIONS[0]
  )
  const [avatarUrl, setAvatarUrl] = React.useState<string | null>(
    editingEmployee?.avatarUrl ?? null
  )
  const [active, setActive] = React.useState(editingEmployee?.active ?? true)
  const [permissions, setPermissions] = React.useState<PermissionModule[]>(
    editingEmployee?.permissions ?? ROLE_DEFAULT_PERMISSIONS.cashier
  )
  const [submitError, setSubmitError] = React.useState("")
  const [isSubmitting, setIsSubmitting] = React.useState(false)

  const roleLabels: Record<EmployeeRole, string> = {
    admin: t.employees.roleAdmin,
    manager: t.employees.roleManager,
    cashier: t.employees.roleCashier,
    inventory: t.employees.roleInventory,
  }

  const handleRoleChange = (nextRole: EmployeeRole) => {
    setRole(nextRole)
    if (!editingEmployee) {
      setPermissions([...ROLE_DEFAULT_PERMISSIONS[nextRole]])
    }
  }

  const handleTogglePermission = (
    module: PermissionModule,
    checked: boolean
  ) => {
    setPermissions((prev) =>
      checked
        ? Array.from(new Set([...prev, module]))
        : prev.filter((item) => item !== module)
    )
  }

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!name.trim() || !username.trim() || isSubmitting) return
    if (!editingEmployee && password.length < 6) return

    setSubmitError("")
    setIsSubmitting(true)
    try {
      await onSubmit({
        name: name.trim(),
        username: username.trim().toLowerCase(),
        email: email.trim(),
        phoneNumber: phoneNumber.trim(),
        ...(password ? { password } : {}),
        role,
        location,
        avatarUrl: avatarUrl?.trim() || null,
        active,
        permissions,
      })
      onOpenChange(false)
    } catch (error) {
      console.error("Error saving employee:", error)
      setSubmitError(getApiErrorMessage(error, t.employees.saveError))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {editingEmployee
              ? t.employees.editTitle
              : t.employees.createTitle}
          </DialogTitle>
          <DialogDescription>
            {editingEmployee ? t.employees.editDesc : t.employees.createDesc}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <ImageUploadField
            value={avatarUrl}
            onChange={setAvatarUrl}
            folder="profiles"
            variant="avatar"
            label={t.header.profile}
            disabled={isSubmitting}
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="emp-name">{t.employees.name}</Label>
              <Input
                id="emp-name"
                placeholder={t.employees.namePlaceholder}
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="emp-username">{t.employees.username}</Label>
              <Input
                id="emp-username"
                placeholder={t.employees.usernamePlaceholder}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="font-mono"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="emp-email">{t.employees.email}</Label>
              <Input
                id="emp-email"
                type="email"
                placeholder={t.employees.emailPlaceholder}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="emp-phone">{t.employees.phoneNumber}</Label>
              <Input
                id="emp-phone"
                type="tel"
                placeholder={t.employees.phonePlaceholder}
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="emp-password">{t.employees.password}</Label>
            <Input
              id="emp-password"
              type="password"
              placeholder={
                editingEmployee
                  ? t.employees.passwordEditPlaceholder
                  : t.employees.passwordPlaceholder
              }
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={editingEmployee && !password ? undefined : 6}
              maxLength={128}
              required={!editingEmployee}
              autoComplete="new-password"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label>{t.employees.roleLabel}</Label>
              <Select
                value={role}
                onValueChange={(value) => {
                  if (value) handleRoleChange(value as EmployeeRole)
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue>{roleLabels[role]}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="admin">{t.employees.roleAdmin}</SelectItem>
                  <SelectItem value="manager">
                    {t.employees.roleManager}
                  </SelectItem>
                  <SelectItem value="cashier">
                    {t.employees.roleCashier}
                  </SelectItem>
                  <SelectItem value="inventory">
                    {t.employees.roleInventory}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-2">
              <Label>{t.employees.locationLabel}</Label>
              <Select
                value={location}
                onValueChange={(value) => {
                  if (value) setLocation(value)
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CUSTOMER_LOCATIONS.map((loc) => (
                    <SelectItem key={loc} value={loc}>
                      {loc}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-lg border bg-muted/30 px-3 py-2.5">
            <Label htmlFor="emp-active" className="cursor-pointer text-xs">
              {t.employees.status}:{" "}
              <span className="font-semibold text-foreground">
                {active ? t.employees.active : t.employees.inactive}
              </span>
            </Label>
            <Switch
              id="emp-active"
              checked={active}
              onCheckedChange={(checked) => setActive(Boolean(checked))}
            />
          </div>

          <div className="space-y-2">
            <Label className="text-xs">{t.employees.permissionsLabel}</Label>
            <div className="grid grid-cols-2 gap-2 rounded-lg border bg-muted/20 p-3 sm:grid-cols-3">
              {ALL_PERMISSIONS.map((perm) => {
                const isChecked = permissions.includes(perm)
                return (
                  <label
                    key={perm}
                    className="flex cursor-pointer items-center gap-2 text-xs font-medium text-foreground"
                  >
                    <Checkbox
                      checked={isChecked}
                      onCheckedChange={(checked) =>
                        handleTogglePermission(perm, Boolean(checked))
                      }
                    />
                    <span>{t.nav[perm]}</span>
                  </label>
                )
              })}
            </div>
          </div>

          {submitError && (
            <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {submitError}
            </p>
          )}

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={() => onOpenChange(false)}
            >
              {t.employees.cancel}
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="bg-blue-600 text-white hover:bg-blue-700"
            >
              {editingEmployee
                ? t.employees.saveChanges
                : t.employees.createEmployee}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
