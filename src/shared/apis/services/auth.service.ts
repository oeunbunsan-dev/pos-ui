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

class AuthService {
  register = async (credentials: RegisterCredentials): Promise<AuthResponse> => {
    const res = await apiInstance.post<AuthResponse>(
      "/auth/register",
      credentials
    )
    return res.data
  }

  login = async (credentials: LoginCredentials): Promise<any> => {
    const res = await apiInstance.post<AuthResponse>("/auth/login", credentials)

    const accessToken : any = res?.data?.accessToken;

    alert("Access Token: " + accessToken);

    tokenStorage.setAccessToken(accessToken);
 
  };

  logout = async (): Promise<void> => {
    await tokenStorage.clear()
  }
}

export const authService = new AuthService()
