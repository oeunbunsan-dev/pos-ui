"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import {
  AlertCircle,
  AtSign,
  CheckCircle2,
  Eye,
  EyeOff,
  Hash,
  KeyRound,
  Loader2,
  LogOut,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  Save,
  Settings,
  Shield,
  ShieldCheck,
  Store,
  User,
} from "lucide-react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import {
  authService,
  type AuthMeResponse,
} from "@/src/shared/apis/services/auth.service"
import { employeeService } from "@/src/shared/apis/services/employee.service"
import { resolveImageUrl } from "@/src/shared/apis/services/upload.service"
import { ImageUploadField } from "@/src/shared/components/customs/form/image-upload-field"
import { getInitials } from "@/src/shared/features/employees/data/employee-data"
import { useAppSettings } from "@/src/shared/providers/app-settings-provider"
import { getApiErrorMessage } from "@/src/shared/utils/api-error"

export const PROFILE_UPDATED_EVENT = "pos-profile-updated"

function NagaOrnament({ className }: { className: string }) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none select-none transition-all duration-300 ${className}`}
      style={{
        WebkitMaskImage: 'url("/images/profile-naga.png")',
        maskImage: 'url("/images/profile-naga.png")',
        WebkitMaskSize: "contain",
        maskSize: "contain",
        WebkitMaskRepeat: "no-repeat",
        maskRepeat: "no-repeat",
        WebkitMaskPosition: "bottom right",
        maskPosition: "bottom right",
      }}
    />
  )
}

interface ProfileFormState {
  name: string
  username: string
  email: string
  phoneNumber: string
  location: string
  avatarUrl: string | null
  brandName: string
  brandSubtitle: string
  brandLogoUrl: string | null
}

function toFormState(profile: AuthMeResponse): ProfileFormState {
  return {
    name: profile.name ?? "",
    username: profile.username ?? "",
    email: profile.email ?? "",
    phoneNumber: profile.phoneNumber ?? "",
    location: profile.location ?? "",
    avatarUrl: profile.avatarUrl ?? null,
    brandName: profile.brandName ?? "",
    brandSubtitle: profile.brandSubtitle ?? "",
    brandLogoUrl: profile.brandLogoUrl ?? null,
  }
}

export function ProfileView() {
  const router = useRouter()
  const { t } = useAppSettings()

  const [profile, setProfile] = React.useState<AuthMeResponse | null>(null)
  const [form, setForm] = React.useState<ProfileFormState>({
    name: "",
    username: "",
    email: "",
    phoneNumber: "",
    location: "",
    avatarUrl: null,
    brandName: "",
    brandSubtitle: "",
    brandLogoUrl: null,
  })
  const [isLoading, setIsLoading] = React.useState(true)
  const [loadError, setLoadError] = React.useState<string | null>(null)

  const [isSaving, setIsSaving] = React.useState(false)
  const [saveSuccess, setSaveSuccess] = React.useState<string | null>(null)
  const [saveError, setSaveError] = React.useState<string | null>(null)

  const [newPassword, setNewPassword] = React.useState("")
  const [confirmPassword, setConfirmPassword] = React.useState("")
  const [showPassword, setShowPassword] = React.useState(false)
  const [isUpdatingPassword, setIsUpdatingPassword] = React.useState(false)
  const [passwordSuccess, setPasswordSuccess] = React.useState<string | null>(
    null
  )
  const [passwordError, setPasswordError] = React.useState<string | null>(null)
  const [avatarPreviewOpen, setAvatarPreviewOpen] = React.useState(false)

  const fetchProfile = React.useCallback(async () => {
    setIsLoading(true)
    setLoadError(null)
    try {
      const me = await authService.getMe()
      setProfile(me)
      setForm(toFormState(me))
    } catch (err) {
      setLoadError(getApiErrorMessage(err, t.profile.loadError))
    } finally {
      setIsLoading(false)
    }
  }, [t.profile.loadError])

  React.useEffect(() => {
    void fetchProfile()
  }, [fetchProfile])

  const roleLabel = React.useMemo(() => {
    if (!profile) return ""
    switch (profile.role) {
      case "admin":
        return t.employees.roleAdmin
      case "cashier":
        return t.employees.roleCashier
      default:
        return profile.role
    }
  }, [profile, t])

  const isDirty = React.useMemo(() => {
    if (!profile) return false
    const original = toFormState(profile)
    return (
      form.name !== original.name ||
      form.username !== original.username ||
      form.email !== original.email ||
      form.phoneNumber !== original.phoneNumber ||
      form.location !== original.location ||
      form.avatarUrl !== original.avatarUrl ||
      form.brandName !== original.brandName ||
      form.brandSubtitle !== original.brandSubtitle ||
      form.brandLogoUrl !== original.brandLogoUrl
    )
  }, [form, profile])

  const handleSaveProfile = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!profile) return

    setSaveError(null)
    setSaveSuccess(null)
    setIsSaving(true)

    try {
      const updated = await authService.updateMe({
        name: form.name.trim(),
        username: form.username.trim(),
        email: form.email.trim() || null,
        phoneNumber: form.phoneNumber.trim() || null,
        location: form.location.trim(),
        avatarUrl: form.avatarUrl,
        brandName: form.brandName.trim() || null,
        brandSubtitle: form.brandSubtitle.trim() || null,
        brandLogoUrl: form.brandLogoUrl,
      })

      const nextProfile: AuthMeResponse = {
        ...profile,
        name: updated.name ?? form.name.trim(),
        username: updated.username ?? form.username.trim(),
        email: updated.email ?? (form.email.trim() || null),
        phoneNumber: updated.phoneNumber ?? (form.phoneNumber.trim() || null),
        location: updated.location ?? form.location.trim(),
        avatarUrl:
          updated.avatarUrl !== undefined ? updated.avatarUrl : form.avatarUrl,
        brandName:
          updated.brandName !== undefined
            ? updated.brandName
            : form.brandName.trim() || null,
        brandSubtitle:
          updated.brandSubtitle !== undefined
            ? updated.brandSubtitle
            : form.brandSubtitle.trim() || null,
        brandLogoUrl:
          updated.brandLogoUrl !== undefined
            ? updated.brandLogoUrl
            : form.brandLogoUrl,
      }

      setProfile(nextProfile)
      setForm(toFormState(nextProfile))
      setSaveSuccess(t.profile.updateSuccess)
      window.dispatchEvent(new Event(PROFILE_UPDATED_EVENT))
    } catch (err) {
      setSaveError(getApiErrorMessage(err, t.profile.updateError))
    } finally {
      setIsSaving(false)
    }
  }

  const handleDiscard = () => {
    if (!profile) return
    setForm(toFormState(profile))
    setSaveError(null)
    setSaveSuccess(null)
  }

  const handleUpdatePassword = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!profile) return

    setPasswordError(null)
    setPasswordSuccess(null)

    if (newPassword.length < 6) {
      setPasswordError(t.profile.passwordMinLengthError)
      return
    }

    if (newPassword !== confirmPassword) {
      setPasswordError(t.profile.passwordMismatchError)
      return
    }

    setIsUpdatingPassword(true)
    try {
      await employeeService.updateEmployee(profile.id, {
        password: newPassword,
      })
      setNewPassword("")
      setConfirmPassword("")
      setPasswordSuccess(t.profile.passwordUpdateSuccess)
    } catch (err) {
      setPasswordError(getApiErrorMessage(err, t.profile.passwordUpdateError))
    } finally {
      setIsUpdatingPassword(false)
    }
  }

  const handleLogout = async () => {
    await authService.logout()
    router.push("/login")
  }

  const avatarPreviewUrl = resolveImageUrl(form.avatarUrl ?? profile?.avatarUrl)

  if (isLoading) {
    return (
      <div className="flex flex-col gap-6">
        <div className="space-y-2">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-4 w-80" />
        </div>
        <Skeleton className="h-32 w-full rounded-xl" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <Skeleton className="h-96 rounded-xl lg:col-span-2" />
          <Skeleton className="h-80 rounded-xl" />
        </div>
      </div>
    )
  }

  if (loadError || !profile) {
    return (
      <Card className="shadow-xs">
        <CardContent className="flex flex-col items-center justify-center gap-4 py-12 text-center">
          <div className="flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
            <AlertCircle className="size-6" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-semibold text-foreground">
              {t.profile.loadError}
            </h3>
            {loadError && (
              <p className="text-sm text-muted-foreground">{loadError}</p>
            )}
          </div>
          <Button variant="outline" onClick={() => void fetchProfile()}>
            <RefreshCw className="size-4" />
            {t.profile.retry}
          </Button>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Page Header */}
      <div className="space-y-1">
        <h2 className="text-xl font-semibold tracking-tight text-foreground">
          {t.profile.title}
        </h2>
        <p className="text-sm text-muted-foreground">{t.profile.subtitle}</p>
      </div>

      {/* Profile Summary Hero Card */}
      <Card className="group relative overflow-hidden py-0 shadow-xs transition-shadow duration-200 hover:shadow-md">
        <div
          className="h-1 w-full bg-gradient-to-r from-blue-500 via-sky-400 to-indigo-500"
          aria-hidden="true"
        />
        <NagaOrnament className="absolute -right-1 -bottom-5 z-0 h-44 w-32 bg-blue-500/18 group-hover:scale-105 group-hover:bg-blue-500/25 dark:bg-blue-400/18 dark:group-hover:bg-blue-400/25" />
        <CardContent className="relative z-10 flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            {avatarPreviewUrl ? (
              <button
                type="button"
                onClick={() => setAvatarPreviewOpen(true)}
                title={profile.name}
                aria-label={`Preview ${profile.name} profile photo`}
                className="group relative shrink-0 cursor-pointer rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
              >
                <Avatar className="size-16 ring-2 ring-blue-600/20 transition-transform group-hover:scale-[1.03]">
                  <AvatarImage
                    src={avatarPreviewUrl}
                    alt={profile.name}
                    className="object-cover"
                  />
                  <AvatarFallback className="bg-blue-600/10 text-lg font-semibold text-blue-700 dark:text-blue-300">
                    {getInitials(profile.name)}
                  </AvatarFallback>
                </Avatar>
                <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/40 text-white opacity-0 transition-opacity group-hover:opacity-100">
                  <Eye className="size-4.5" />
                </span>
              </button>
            ) : (
              <Avatar className="size-16 ring-2 ring-blue-600/20">
                <AvatarFallback className="bg-blue-600/10 text-lg font-semibold text-blue-700 dark:text-blue-300">
                  {getInitials(profile.name)}
                </AvatarFallback>
              </Avatar>
            )}

            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="truncate text-lg font-semibold text-foreground">
                  {profile.name}
                </h3>
                <Badge className="bg-blue-600/10 text-blue-700 hover:bg-blue-600/15 dark:text-blue-300">
                  <Shield className="mr-1 size-3" />
                  {roleLabel}
                </Badge>
                <Badge
                  variant="secondary"
                  className={
                    profile.active
                      ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                      : "bg-rose-500/10 text-rose-700 dark:text-rose-300"
                  }
                >
                  {profile.active
                    ? t.profile.activeStatus
                    : t.profile.inactiveStatus}
                </Badge>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <AtSign className="size-3.5" />
                  {profile.username}
                </span>
                {profile.email && (
                  <span className="inline-flex items-center gap-1">
                    <Mail className="size-3.5" />
                    {profile.email}
                  </span>
                )}
                {profile.location && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="size-3.5" />
                    {profile.location}
                  </span>
                )}
                <span className="inline-flex items-center gap-1 font-mono">
                  <Hash className="size-3.5" />
                  {profile.personId}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => router.push("/settings")}
            >
              <Settings className="size-3.5" />
              {t.profile.openSettings}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleLogout}
              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
            >
              <LogOut className="size-3.5" />
              {t.profile.signOut}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left Column: Personal Info + Security */}
        <div className="flex flex-col gap-6 lg:col-span-2">
          {/* Personal Information Card */}
          <Card className="shadow-xs">
            <CardHeader>
              <div className="flex items-center gap-2.5">
                <div className="flex size-9 items-center justify-center rounded-lg bg-blue-500/10 text-blue-600 ring-1 ring-blue-500/15 dark:text-blue-400">
                  <User className="size-4.5" />
                </div>
                <div>
                  <CardTitle className="text-base">
                    {t.profile.personalInfoTitle}
                  </CardTitle>
                  <CardDescription>
                    {t.profile.personalInfoDesc}
                  </CardDescription>
                </div>
              </div>
            </CardHeader>

            <form onSubmit={handleSaveProfile}>
              <CardContent className="space-y-4">
                {saveError && (
                  <Alert variant="destructive" className="bg-destructive/5">
                    <AlertCircle className="size-4" />
                    <AlertDescription>{saveError}</AlertDescription>
                  </Alert>
                )}

                {saveSuccess && (
                  <Alert className="border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="size-4" />
                    <AlertDescription className="text-emerald-700 dark:text-emerald-300">
                      {saveSuccess}
                    </AlertDescription>
                  </Alert>
                )}

                <ImageUploadField
                  value={form.avatarUrl}
                  onChange={(url) => {
                    setSaveSuccess(null)
                    setForm((prev) => ({ ...prev, avatarUrl: url }))
                  }}
                  onPreview={() => setAvatarPreviewOpen(true)}
                  folder="profiles"
                  variant="avatar"
                  label={t.profile.avatarLabel}
                  disabled={isSaving}
                />

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="grid gap-2">
                    <Label htmlFor="profile-name">
                      {t.profile.fullNameLabel}
                    </Label>
                    <div className="relative">
                      <User className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        id="profile-name"
                        value={form.name}
                        onChange={(e) => {
                          setSaveSuccess(null)
                          setForm((prev) => ({ ...prev, name: e.target.value }))
                        }}
                        disabled={isSaving}
                        className="pl-9"
                        required
                      />
                    </div>
                  </div>

                  <div className="grid gap-2">
                    <Label htmlFor="profile-username">
                      {t.profile.usernameLabel}
                    </Label>
                    <div className="relative">
                      <AtSign className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        id="profile-username"
                        value={form.username}
                        onChange={(e) => {
                          setSaveSuccess(null)
                          setForm((prev) => ({
                            ...prev,
                            username: e.target.value,
                          }))
                        }}
                        disabled={isSaving}
                        className="pl-9"
                        required
                      />
                    </div>
                  </div>

                  <div className="grid gap-2">
                    <Label htmlFor="profile-email">
                      {t.profile.emailLabel}
                    </Label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        id="profile-email"
                        type="email"
                        value={form.email}
                        onChange={(e) => {
                          setSaveSuccess(null)
                          setForm((prev) => ({
                            ...prev,
                            email: e.target.value,
                          }))
                        }}
                        disabled={isSaving}
                        className="pl-9"
                      />
                    </div>
                  </div>

                  <div className="grid gap-2">
                    <Label htmlFor="profile-phone">
                      {t.profile.phoneLabel}
                    </Label>
                    <div className="relative">
                      <Phone className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        id="profile-phone"
                        type="tel"
                        value={form.phoneNumber}
                        onChange={(e) => {
                          setSaveSuccess(null)
                          setForm((prev) => ({
                            ...prev,
                            phoneNumber: e.target.value,
                          }))
                        }}
                        disabled={isSaving}
                        className="pl-9"
                      />
                    </div>
                  </div>

                  <div className="grid gap-2 sm:col-span-2">
                    <Label htmlFor="profile-location">
                      {t.profile.locationLabel}
                    </Label>
                    <div className="relative">
                      <MapPin className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        id="profile-location"
                        value={form.location}
                        onChange={(e) => {
                          setSaveSuccess(null)
                          setForm((prev) => ({
                            ...prev,
                            location: e.target.value,
                          }))
                        }}
                        disabled={isSaving}
                        className="pl-9"
                      />
                    </div>
                  </div>
                </div>

                <Separator />

                {/* Custom Sidebar Store Branding (per-seller) */}
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <div className="flex size-8 items-center justify-center rounded-lg bg-blue-500/10 text-blue-600">
                        <Store className="size-4" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-foreground">
                          Store Branding (Sidebar)
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Customize your own logo, store name, and subtitle shown at the top-left of the sidebar
                        </p>
                      </div>
                    </div>

                    {/* Live Mini Sidebar Brand Preview */}
                    <div className="flex items-center gap-2.5 rounded-lg border bg-[var(--sidebar)] px-3 py-2 text-[var(--sidebar-foreground)] shadow-xs">
                      <div className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[var(--sidebar-primary)] text-white ring-1 ring-white/20">
                        {resolveImageUrl(form.brandLogoUrl) ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={resolveImageUrl(form.brandLogoUrl)}
                            alt={form.brandName || t.brand.title}
                            className="size-full object-cover"
                          />
                        ) : (
                          <Store className="size-4" />
                        )}
                      </div>
                      <div className="min-w-0 leading-tight">
                        <p className="max-w-[140px] truncate text-xs font-semibold">
                          {form.brandName.trim() || t.brand.title}
                        </p>
                        <p className="max-w-[140px] truncate text-[10px] opacity-65">
                          {form.brandSubtitle.trim() || t.brand.subtitle}
                        </p>
                      </div>
                    </div>
                  </div>

                  <ImageUploadField
                    folder="profiles"
                    label="Store Logo"
                    value={form.brandLogoUrl}
                    onChange={(nextUrl) => {
                      setSaveSuccess(null)
                      setForm((prev) => ({ ...prev, brandLogoUrl: nextUrl }))
                    }}
                    disabled={isSaving}
                  />

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="grid gap-2">
                      <Label htmlFor="profile-brand-name">Store Name</Label>
                      <Input
                        id="profile-brand-name"
                        placeholder={t.brand.title}
                        value={form.brandName}
                        onChange={(e) => {
                          setSaveSuccess(null)
                          setForm((prev) => ({
                            ...prev,
                            brandName: e.target.value,
                          }))
                        }}
                        disabled={isSaving}
                        maxLength={150}
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="profile-brand-subtitle">
                        Store Subtitle
                      </Label>
                      <Input
                        id="profile-brand-subtitle"
                        placeholder={t.brand.subtitle}
                        value={form.brandSubtitle}
                        onChange={(e) => {
                          setSaveSuccess(null)
                          setForm((prev) => ({
                            ...prev,
                            brandSubtitle: e.target.value,
                          }))
                        }}
                        disabled={isSaving}
                        maxLength={150}
                      />
                    </div>
                  </div>
                </div>
              </CardContent>

              <CardFooter className="mt-4 flex items-center justify-end gap-2 bg-transparent">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleDiscard}
                  disabled={!isDirty || isSaving}
                >
                  {t.profile.discardChanges}
                </Button>
                <Button
                  type="submit"
                  disabled={!isDirty || isSaving}
                  className="bg-blue-600 text-white hover:bg-blue-700"
                >
                  {isSaving ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      {t.profile.saving}
                    </>
                  ) : (
                    <>
                      <Save className="size-4" />
                      {t.profile.saveChanges}
                    </>
                  )}
                </Button>
              </CardFooter>
            </form>
          </Card>

          {/* Security & Password Card */}
          <Card className="group relative overflow-hidden shadow-xs">
            <NagaOrnament className="absolute -right-1 -bottom-4 z-0 h-40 w-28 bg-amber-500/15 group-hover:scale-105 group-hover:bg-amber-500/22 dark:bg-amber-400/15 dark:group-hover:bg-amber-400/22" />
            <CardHeader className="relative z-10">
              <div className="flex items-center gap-2.5">
                <div className="flex size-9 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 ring-1 ring-amber-500/15 dark:text-amber-400">
                  <KeyRound className="size-4.5" />
                </div>
                <div>
                  <CardTitle className="text-base">
                    {t.profile.securityTitle}
                  </CardTitle>
                  <CardDescription>{t.profile.securityDesc}</CardDescription>
                </div>
              </div>
            </CardHeader>

            <form onSubmit={handleUpdatePassword} className="relative z-10">
              <CardContent className="space-y-4">
                {passwordError && (
                  <Alert variant="destructive" className="bg-destructive/5">
                    <AlertCircle className="size-4" />
                    <AlertDescription>{passwordError}</AlertDescription>
                  </Alert>
                )}

                {passwordSuccess && (
                  <Alert className="border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="size-4" />
                    <AlertDescription className="text-emerald-700 dark:text-emerald-300">
                      {passwordSuccess}
                    </AlertDescription>
                  </Alert>
                )}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="grid gap-2">
                    <Label htmlFor="profile-new-password">
                      {t.profile.newPasswordLabel}
                    </Label>
                    <div className="relative">
                      <Input
                        id="profile-new-password"
                        type={showPassword ? "text" : "password"}
                        placeholder={t.profile.newPasswordPlaceholder}
                        autoComplete="new-password"
                        value={newPassword}
                        onChange={(e) => {
                          setPasswordSuccess(null)
                          setNewPassword(e.target.value)
                        }}
                        disabled={isUpdatingPassword}
                        className="pr-9"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1 text-muted-foreground transition-colors hover:text-foreground"
                        aria-label={
                          showPassword ? "Hide password" : "Show password"
                        }
                      >
                        {showPassword ? (
                          <EyeOff className="size-4" />
                        ) : (
                          <Eye className="size-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="grid gap-2">
                    <Label htmlFor="profile-confirm-password">
                      {t.profile.confirmPasswordLabel}
                    </Label>
                    <Input
                      id="profile-confirm-password"
                      type={showPassword ? "text" : "password"}
                      placeholder={t.profile.confirmPasswordPlaceholder}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => {
                        setPasswordSuccess(null)
                        setConfirmPassword(e.target.value)
                      }}
                      disabled={isUpdatingPassword}
                      required
                    />
                  </div>
                </div>
              </CardContent>

              <CardFooter className="mt-4 flex justify-end bg-transparent">
                <Button
                  type="submit"
                  disabled={
                    !newPassword || !confirmPassword || isUpdatingPassword
                  }
                  className="bg-blue-600 text-white hover:bg-blue-700"
                >
                  {isUpdatingPassword ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      {t.profile.updatingPassword}
                    </>
                  ) : (
                    t.profile.updatePassword
                  )}
                </Button>
              </CardFooter>
            </form>
          </Card>
        </div>

        {/* Right Column: Account & Access */}
        <div className="flex flex-col gap-6">
          <Card className="group relative overflow-hidden py-0 shadow-xs">
            <div
              className="h-1 w-full bg-gradient-to-r from-emerald-500 to-teal-400"
              aria-hidden="true"
            />
            <NagaOrnament className="absolute -right-2 -bottom-4 z-0 h-56 w-40 bg-emerald-500/16 group-hover:scale-105 group-hover:bg-emerald-500/24 dark:bg-emerald-400/16 dark:group-hover:bg-emerald-400/24" />
            <CardHeader className="relative z-10 pt-6">
              <div className="flex items-center gap-2.5">
                <div className="flex size-9 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 ring-1 ring-emerald-500/15 dark:text-emerald-400">
                  <ShieldCheck className="size-4.5" />
                </div>
                <div>
                  <CardTitle className="text-base">
                    {t.profile.accessTitle}
                  </CardTitle>
                  <CardDescription>{t.profile.accessDesc}</CardDescription>
                </div>
              </div>
            </CardHeader>

            <CardContent className="relative z-10 space-y-4 pb-6">
              <div className="space-y-2.5 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">
                    {t.profile.roleLabel}
                  </span>
                  <Badge variant="secondary" className="font-medium">
                    {roleLabel}
                  </Badge>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">
                    {t.profile.statusLabel}
                  </span>
                  <Badge
                    variant="secondary"
                    className={
                      profile.active
                        ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                        : "bg-rose-500/10 text-rose-700 dark:text-rose-300"
                    }
                  >
                    {profile.active
                      ? t.profile.activeStatus
                      : t.profile.inactiveStatus}
                  </Badge>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">
                    {t.profile.personIdLabel}
                  </span>
                  <span className="font-mono text-xs font-medium text-foreground">
                    #{profile.personId}
                  </span>
                </div>
              </div>

              <Separator />

              <div className="space-y-2.5">
                <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  {t.profile.permissionsLabel}
                </p>

                {profile.role === "admin" ? (
                  <div className="flex items-center gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                    <ShieldCheck className="size-4 shrink-0" />
                    <span>{t.profile.fullSystemAccess}</span>
                  </div>
                ) : profile.permissions && profile.permissions.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {profile.permissions.map((perm) => (
                      <Badge
                        key={perm}
                        variant="outline"
                        className="capitalize"
                      >
                        {perm}
                      </Badge>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    {t.profile.noPermissions}
                  </p>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <Dialog open={avatarPreviewOpen} onOpenChange={setAvatarPreviewOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{profile.name}</DialogTitle>
            <DialogDescription>@{profile.username}</DialogDescription>
          </DialogHeader>
          {avatarPreviewUrl && (
            <div className="flex items-center justify-center overflow-hidden rounded-lg border bg-muted/30 p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={avatarPreviewUrl}
                alt={profile.name}
                className="max-h-[70vh] w-auto max-w-full rounded-md object-contain"
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default ProfileView
