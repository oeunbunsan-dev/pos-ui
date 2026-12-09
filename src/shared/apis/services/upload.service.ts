import { apiInstance } from "../core"

export type UploadFolder = "items" | "avatars" | "profiles" | "general"

export interface UploadedImageResult {
  url: string
  path: string
  filename: string
  mimeType: string
  size: number
}

function getApiOrigin(): string {
  const baseUrl = process.env.NEXT_PUBLIC_API_URL ?? ""
  if (!baseUrl) return ""
  try {
    return new URL(baseUrl).origin
  } catch {
    return baseUrl.replace(/\/api\/v1\/?$/, "").replace(/\/$/, "")
  }
}

export function resolveImageUrl(url?: string | null): string | undefined {
  const trimmed = url?.trim()
  if (!trimmed) return undefined
  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("data:") ||
    trimmed.startsWith("blob:")
  ) {
    return trimmed
  }
  const origin = getApiOrigin()
  const normalizedPath = trimmed.startsWith("/") ? trimmed : `/${trimmed}`
  return origin ? `${origin}${normalizedPath}` : normalizedPath
}

class UploadService {
  uploadImage = async (
    file: File,
    folder: UploadFolder = "general",
  ): Promise<UploadedImageResult> => {
    const formData = new FormData()
    formData.append("file", file)
    formData.append("folder", folder)

    const response = await apiInstance.post<{
      message: string
      data: UploadedImageResult
    }>("/uploads/image", formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    })

    return response.data.data
  }

  deleteImage = async (
    folder: UploadFolder,
    filename: string,
  ): Promise<void> => {
    await apiInstance.delete(`/uploads/${folder}/${filename}`)
  }
}

export const uploadService = new UploadService()
