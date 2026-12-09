

export const TOKEN_KEY = {
  ACCESS_TOKEN: "access_token",
  REFRESH_TOKEN: "refresh_token",
} as const;

function decodeBase64Url(input: string): string | null {
  try {
    const base64 = input.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(
      base64.length + ((4 - (base64.length % 4)) % 4),
      "=",
    );

    if (typeof atob === "function") {
      return atob(padded);
    }

    if (typeof Buffer !== "undefined") {
      return Buffer.from(padded, "base64").toString("utf-8");
    }

    return null;
  } catch {
    return null;
  }
}

export function getTokenPayload(
  token: string | null | undefined,
): Record<string, unknown> | null {
  if (!token || !token.trim()) {
    return null;
  }

  const parts = token.split(".");
  if (parts.length !== 3) {
    return null;
  }

  const decoded = decodeBase64Url(parts[1]);
  if (!decoded) {
    return null;
  }

  try {
    const payload = JSON.parse(decoded) as unknown;
    return payload && typeof payload === "object"
      ? (payload as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

export function getTokenRole(token: string | null | undefined): string | null {
  const payload = getTokenPayload(token);
  if (!payload) {
    return null;
  }

  if (typeof payload.role === "string" && payload.role.trim()) {
    return payload.role.trim().toLowerCase();
  }

  if (Array.isArray(payload.roles)) {
    const first = payload.roles.find((r) => typeof r === "string" && r.trim());
    if (typeof first === "string") {
      return first.trim().toLowerCase();
    }
  }

  if (payload.isAdmin === true) {
    return "admin";
  }

  return null;
}

export function isAdminToken(token: string | null | undefined): boolean {
  const payload = getTokenPayload(token);
  if (!payload) {
    return false;
  }

  if (payload.isAdmin === true) {
    return true;
  }

  if (typeof payload.role === "string") {
    const role = payload.role.trim().toLowerCase();
    return role === "admin" || role === "super_admin" || role === "owner";
  }

  if (Array.isArray(payload.roles)) {
    return payload.roles.some(
      (r) =>
        typeof r === "string" &&
        ["admin", "super_admin", "owner"].includes(r.trim().toLowerCase()),
    );
  }

  // If the token carries no explicit role claim, allow UI access and let pos-api enforce 403.
  return true;
}

export function getTokenExpiration(token: string): number | null {
  const parts = token.split(".");
  if (parts.length !== 3) {
    return null;
  }

  const decoded = decodeBase64Url(parts[1]);
  if (!decoded) {
    return null;
  }

  try {
    const payload = JSON.parse(decoded) as { exp?: unknown };
    return typeof payload.exp === "number" ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

export function isTokenExpired(token: string | null | undefined): boolean {
  if (!token || !token.trim()) {
    return true;
  }

  const parts = token.split(".");
  if (parts.length !== 3) {
    return true;
  }

  const decoded = decodeBase64Url(parts[1]);
  if (!decoded) {
    return true;
  }

  try {
    const payload = JSON.parse(decoded) as { exp?: unknown };
    if (typeof payload.exp !== "number") {
      return false;
    }
    return payload.exp * 1000 <= Date.now();
  } catch {
    return true;
  }
}

function setCookie(name: string, value: string, maxAgeSeconds?: number) {
  if (typeof document === "undefined") {
    return;
  }

  const parts = [
    `${encodeURIComponent(name)}=${encodeURIComponent(value)}`,
    "Path=/",
    "SameSite=Lax",
  ];

  if (typeof maxAgeSeconds === "number" && maxAgeSeconds > 0) {
    parts.push(`Max-Age=${Math.floor(maxAgeSeconds)}`);
  }

  if (
    typeof window !== "undefined" &&
    window.location.protocol === "https:"
  ) {
    parts.push("Secure");
  }

  document.cookie = parts.join("; ");
}

function deleteCookie(name: string) {
  if (typeof document === "undefined") {
    return;
  }

  document.cookie = `${encodeURIComponent(name)}=; Path=/; Max-Age=0; SameSite=Lax`;
}

function getCookie(name: string): string | null {
  if (typeof document === "undefined") {
    return null;
  }

  const prefix = `${encodeURIComponent(name)}=`;
  const cookies = document.cookie ? document.cookie.split("; ") : [];
  for (const cookie of cookies) {
    if (cookie.startsWith(prefix)) {
      return decodeURIComponent(cookie.slice(prefix.length));
    }
  }
  return null;
}

const tokenStorage = {
  async getAccessToken() {
    try {
      return (
        localStorage.getItem(TOKEN_KEY.ACCESS_TOKEN) ??
        getCookie(TOKEN_KEY.ACCESS_TOKEN)
      );
    } catch (error) {
      console.error("Error getting access token:", error);
      return null;
    }
  },

  async setAccessToken(token: string) {
    try {
      localStorage.setItem(TOKEN_KEY.ACCESS_TOKEN, token);
      const expMs = getTokenExpiration(token);
      const maxAgeSeconds = expMs
        ? Math.max(0, Math.floor((expMs - Date.now()) / 1000))
        : undefined;
      setCookie(TOKEN_KEY.ACCESS_TOKEN, token, maxAgeSeconds);
    } catch (error) {
      console.error("Error setting access token:", error);
    }
  },

  async removeAccessToken() {
    try {
      localStorage.removeItem(TOKEN_KEY.ACCESS_TOKEN);
      deleteCookie(TOKEN_KEY.ACCESS_TOKEN);
    } catch (error) {
      console.error("Error removing access token:", error);
    }
  },

  async getRefreshToken() {
    try {
      return (
        localStorage.getItem(TOKEN_KEY.REFRESH_TOKEN) ??
        getCookie(TOKEN_KEY.REFRESH_TOKEN)
      );
    } catch (error) {
      console.error("Error getting refresh token:", error);
      return null;
    }
  },

  async setRefreshToken(token: string) {
    try {
      localStorage.setItem(TOKEN_KEY.REFRESH_TOKEN, token);
      const expMs = getTokenExpiration(token);
      const maxAgeSeconds = expMs
        ? Math.max(0, Math.floor((expMs - Date.now()) / 1000))
        : undefined;
      setCookie(TOKEN_KEY.REFRESH_TOKEN, token, maxAgeSeconds);
    } catch (error) {
      console.error("Error setting refresh token:", error);
    }
  },

  async removeRefreshToken() {
    try {
      localStorage.removeItem(TOKEN_KEY.REFRESH_TOKEN);
      deleteCookie(TOKEN_KEY.REFRESH_TOKEN);
    } catch (error) {
      console.error("Error removing refresh token:", error);
    }
  },

  async clear() {
    try {
      localStorage.removeItem(TOKEN_KEY.ACCESS_TOKEN);
      localStorage.removeItem(TOKEN_KEY.REFRESH_TOKEN);
      deleteCookie(TOKEN_KEY.ACCESS_TOKEN);
      deleteCookie(TOKEN_KEY.REFRESH_TOKEN);
    } catch (error) {
      console.error("Error clearing tokens:", error);
    }
  },
};

export default tokenStorage;
