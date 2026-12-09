import axios, { type AxiosResponse } from "axios";
import { toast } from "@/components/ui/toast";
import { devLog } from "@/src/shared/utils/logger";
import tokenStorage, { isTokenExpired } from "@/src/shared/utils/token";

function readRequestIdHeader(headers: unknown): string | undefined {
  if (!headers || typeof headers !== "object") {
    return undefined;
  }

  if (
    "get" in headers &&
    typeof (headers as { get?: unknown }).get === "function"
  ) {
    const value = (headers as { get: (name: string) => unknown }).get(
      "x-request-id",
    );
    if (typeof value === "string" && value.trim()) {
      return value.trim();
    }
  }

  const record = headers as Record<string, unknown>;
  const raw = record["x-request-id"] ?? record["X-Request-Id"];
  if (typeof raw === "string" && raw.trim()) {
    return raw.trim();
  }

  return undefined;
}

const PUBLIC_AUTH_PATHS = ["/login"];

function redirectToLogin() {
  if (typeof window === "undefined") {
    return;
  }

  const { pathname, search } = window.location;
  const isAuthPage = PUBLIC_AUTH_PATHS.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  );

  if (isAuthPage) {
    return;
  }

  const loginUrl = new URL("/login", window.location.origin);
  if (pathname !== "/") {
    loginUrl.searchParams.set("redirect", `${pathname}${search}`);
  }
  window.location.replace(loginUrl.toString());
}

export const apiInstance = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

const inFlightGetRequests = new Map<string, Promise<AxiosResponse>>();

function buildGetRequestKey(url: string, params?: unknown): string {
  if (!params || typeof params !== "object") {
    return url;
  }

  const entries = Object.entries(params as Record<string, unknown>)
    .filter(([, value]) => value !== undefined)
    .sort(([a], [b]) => a.localeCompare(b));

  return entries.length > 0 ? `${url}?${JSON.stringify(entries)}` : url;
}

const originalGet = apiInstance.get.bind(apiInstance);

apiInstance.get = ((url, config) => {
  if (config?.signal) {
    return originalGet(url, config);
  }

  const key = buildGetRequestKey(url, config?.params);
  const existing = inFlightGetRequests.get(key);
  if (existing) {
    return existing;
  }

  const requestPromise = originalGet(url, config).finally(() => {
    inFlightGetRequests.delete(key);
  });

  inFlightGetRequests.set(key, requestPromise as Promise<AxiosResponse>);
  return requestPromise;
}) as typeof apiInstance.get;

// Attach token dynamically
apiInstance.interceptors.request.use(
  async (config) => {
    const requestUrl = config.url ?? "";
    const isAuthEndpoint =
      requestUrl.includes("/auth/login") ||
      requestUrl.includes("/auth/register");

    const token =
      typeof window !== "undefined" ? await tokenStorage.getAccessToken() : null;

    if (token) {
      if (isTokenExpired(token)) {
        await tokenStorage.clear();
        if (!isAuthEndpoint) {
          redirectToLogin();
          return Promise.reject({
            message: "Session expired. Please sign in again.",
          });
        }
      } else if (!isAuthEndpoint) {
        config.headers = config.headers ?? {};
        config.headers.Authorization = `Bearer ${token}`;
      }
    }

    return config;
  },
  (error) => Promise.reject(error),
);

apiInstance.interceptors.response.use(
  (response) => {
    // For successful responses (status 200-299)
    // You can access response.data.message here
    return response;
  },
  async (error) => {
    // For error responses (status 400-599)
    if (error.response) {
      // The request was made and the server responded with an error status
      const status: number = error.response.status;
      const requestId = readRequestIdHeader(error.response.headers);

      // Handle 401 Unauthorized
      if (status === 401 && typeof window !== "undefined") {
        await tokenStorage.clear();
        redirectToLogin();
      }

      const rawData = error.response.data;
      const normalizedError: Record<string, unknown> =
        rawData && typeof rawData === "object"
          ? { ...(rawData as Record<string, unknown>) }
          : {
              message:
                typeof rawData === "string" && rawData.trim()
                  ? rawData.trim()
                  : error.message || "Unexpected server error",
            };

      normalizedError.status = status;
      if (requestId) {
        normalizedError.requestId = requestId;
      }

      devLog.error("API error", {
        url: error.config?.url,
        method: error.config?.method,
        status,
        requestId,
      });

      // Surface Reference ID in a toast for 5xx / unexpected server errors
      if (status >= 500 && typeof window !== "undefined") {
        const message =
          typeof normalizedError.message === "string" &&
          normalizedError.message.trim()
            ? normalizedError.message.trim()
            : "Server error. Please try again.";
        toast.add({
          type: "error",
          title: message,
          description: requestId ? `Ref: ${requestId}` : undefined,
        });
      }

      // Return the enriched error payload so callers can access message, status, and requestId
      return Promise.reject(normalizedError);
    } else if (error.request) {
      // The request was made but no response received
      devLog.error("API network error: no response from server", {
        url: error.config?.url,
        method: error.config?.method,
      });
      return Promise.reject({ message: "No response from server" });
    } else {
      // Something happened in setting up the request
      devLog.error("API request setup error", error.message);
      return Promise.reject({ message: error.message });
    }
  },
);