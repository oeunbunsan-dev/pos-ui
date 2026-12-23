"use client"

import * as React from "react"
import { Eye, ImagePlus, Loader2, Trash2, Upload, User } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import {
  resolveImageUrl,
  uploadService,
  type UploadFolder,
} from "@/src/shared/apis/services/upload.service"
import { getApiErrorMessage } from "@/src/shared/utils/api-error"

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024
const ACCEPTED_TYPES = "image/jpeg,image/png,image/webp,image/gif,image/avif"

interface ImageUploadFieldProps {
  value?: string | null
  onChange: (url: string | null) => void
  folder: UploadFolder
  variant?: "square" | "avatar"
  label?: string
  hint?: string
  disabled?: boolean
  onPreview?: () => void
}

export function ImageUploadField({
  value,
  onChange,
  folder,
  variant = "square",
  label,
  hint = "PNG, JPG, WebP up to 5MB",
  disabled = false,
  onPreview,
}: ImageUploadFieldProps) {
  const inputRef = React.useRef<HTMLInputElement>(null)
  const [isUploading, setIsUploading] = React.useState(false)
  const [error, setError] = React.useState("")

  const previewUrl = resolveImageUrl(value)
  const isAvatar = variant === "avatar"

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ""
    if (!file) return

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setError("Image must be 5MB or smaller.")
      return
    }

    setError("")
    setIsUploading(true)
    try {
      const uploaded = await uploadService.uploadImage(file, folder)
      onChange(uploaded.url)
    } catch (err) {
      console.error("Error uploading image:", err)
      setError(getApiErrorMessage(err, "Failed to upload image."))
    } finally {
      setIsUploading(false)
    }
  }

  return (
    <div className="grid gap-2">
      {label && <Label>{label}</Label>}

      <div className="flex items-center gap-3.5 rounded-lg border bg-muted/20 p-3">
        <button
          type="button"
          disabled={disabled || isUploading}
          onClick={() => {
            if (previewUrl && onPreview) {
              onPreview()
            } else {
              inputRef.current?.click()
            }
          }}
          title={previewUrl && onPreview ? "Preview image" : undefined}
          className={`group relative flex shrink-0 cursor-pointer items-center justify-center overflow-hidden border bg-muted/50 text-muted-foreground transition-colors hover:border-blue-500/50 hover:bg-muted disabled:pointer-events-none disabled:opacity-60 ${
            isAvatar ? "size-16 rounded-full" : "size-16 rounded-lg"
          }`}
        >
          {isUploading ? (
            <Loader2 className="size-5 animate-spin text-blue-600" />
          ) : previewUrl ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewUrl}
                alt={label ?? "Uploaded preview"}
                className="size-full object-cover"
              />
              {onPreview && (
                <span className="absolute inset-0 flex items-center justify-center bg-black/40 text-white opacity-0 transition-opacity group-hover:opacity-100">
                  <Eye className="size-4" />
                </span>
              )}
            </>
          ) : isAvatar ? (
            <User className="size-6" />
          ) : (
            <ImagePlus className="size-6" />
          )}
        </button>

        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={disabled || isUploading}
              onClick={() => inputRef.current?.click()}
              className="h-8 gap-1.5 text-xs"
            >
              <Upload className="size-3.5" />
              <span>{previewUrl ? "Change" : "Upload"}</span>
            </Button>

            {previewUrl && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={disabled || isUploading}
                onClick={() => {
                  setError("")
                  onChange(null)
                }}
                className="h-8 gap-1 text-xs text-destructive hover:text-destructive"
              >
                <Trash2 className="size-3.5" />
                <span>Remove</span>
              </Button>
            )}
          </div>

          <p className="text-[11px] text-muted-foreground">{hint}</p>
        </div>

        <input
          ref={inputRef}
          type="file"
          accept={ACCEPTED_TYPES}
          onChange={handleFileChange}
          className="hidden"
          disabled={disabled || isUploading}
        />
      </div>

      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
