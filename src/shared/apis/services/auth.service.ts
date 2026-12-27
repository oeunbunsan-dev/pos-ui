import { apiInstance } from "@/src/shared/apis/core"
import tokenStorage from "@/src/shared/utils/token"

export interface LoginCredentials {
  email: string
  password: string
}

export interface RegisterCredentials {
  name: string
  email: string
  password: string
}

export interface AuthResponse {
  accessToken?: string
  access_token?: string
  token?: string
  refreshToken?: string
  refresh_token?: string
  message?: string
  data?: {
    accessToken?: string
    access_token?: string
    token?: string
    refreshToken?: string
    refresh_token?: string
  }
}

export interface AuthMeResponse {
  id: string
  personId: number
  name: string
  username: string
  email: string | null
  phoneNumber: string | null
  role: "admin" | "cashier"
  location: string
  avatarUrl: string | null
  brandName?: string | null
  brandSubtitle?: string | null
  brandLogoUrl?: string | null
  active: boolean
  permissions: string[]
}

export interface UpdateMePayload {
  name?: string
  username?: string
  email?: string | null
  phoneNumber?: string | null
  location?: string
  avatarUrl?: string | null
  brandName?: string | null
  brandSubtitle?: string | null
  brandLogoUrl?: string | null
}

class AuthService {
  getMe = async (): Promise<AuthMeResponse> => {
    const res = await apiInstance.get<AuthMeResponse>("/auth/me")
    return res.data
  }

  updateMe = async (payload: UpdateMePayload): Promise<AuthMeResponse> => {
    const res = await apiInstance.patch<AuthMeResponse>("/auth/me", payload)
    return res.data
  }

  register = async (credentials: RegisterCredentials): Promise<AuthResponse> => {
    const res = await apiInstance.post<AuthResponse>(
      "/auth/register",
      credentials
    )
    return res.data
  }

  login = async (credentials: LoginCredentials): Promise<AuthResponse> => {
    const res = await apiInstance.post<AuthResponse>("/auth/login", credentials)
    const payload = res.data

    const accessToken =
      payload?.accessToken ??
      payload?.access_token ??
      payload?.token ??
      payload?.data?.accessToken ??
      payload?.data?.access_token ??
      payload?.data?.token

    const refreshToken =
      payload?.refreshToken ??
      payload?.refresh_token ??
      payload?.data?.refreshToken ??
      payload?.data?.refresh_token

    if (!accessToken) {
      throw new Error("Authentication failed: no access token returned.")
    }

    await tokenStorage.setAccessToken(accessToken)
    if (refreshToken) {
      await tokenStorage.setRefreshToken(refreshToken)
    }

    return payload
  }

  logout = async (): Promise<void> => {
    await tokenStorage.clear()
  }
}

export const authService = new AuthService()
