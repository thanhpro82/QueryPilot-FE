/**
 * fetch + Bearer + chuẩn hóa lỗi HTTP (spec FE §5, §6) cho bản real.
 * - Lỗi bọc trong {"error":{code,message}} → ApiError.
 * - 401: làm mới phiên 1 lần rồi gọi lại; vẫn 401 → báo AuthProvider (B2 gắn vào) rồi ném lỗi.
 * - 429: đọc Retry-After (giây hoặc HTTP-date).
 */

import { API_PREFIX, apiBaseUrl } from "@/lib/config";
import { ERROR_CODES, type ErrorBody, type ErrorCode } from "@/types/api";
import { ApiError } from "./types";

// ---------------------------------------------------------------------------
// Móc xác thực — B2 (AuthProvider) sẽ gọi configureAuth để gắn Supabase / mock auth.
// ---------------------------------------------------------------------------

export interface AuthHooks {
  /** Access token hiện tại (Supabase), null nếu chưa đăng nhập. */
  getAccessToken: () => Promise<string | null>;
  /** Làm mới phiên; trả true nếu đã có token mới. */
  refreshSession: () => Promise<boolean>;
  /** Gọi khi 401 sau khi đã thử làm mới: lưu câu đang gõ, đăng xuất, về /login?next=… */
  onUnauthenticated: () => void;
}

let authHooks: AuthHooks = {
  getAccessToken: async () => null,
  refreshSession: async () => false,
  onUnauthenticated: () => {},
};

export function configureAuth(hooks: Partial<AuthHooks>): void {
  authHooks = { ...authHooks, ...hooks };
}

export function getAuthHooks(): AuthHooks {
  return authHooks;
}

// ---------------------------------------------------------------------------
// Chuẩn hóa lỗi
// ---------------------------------------------------------------------------

/** Mã lỗi mặc định theo HTTP status khi body không đúng định dạng. */
export function defaultCodeForStatus(status: number): ErrorCode {
  switch (status) {
    case 401:
      return "UNAUTHENTICATED";
    case 403:
      return "ACCESS_DENIED";
    case 404:
      return "NOT_FOUND";
    case 409:
      return "STALE_PLAN";
    case 422:
      return "INVALID_REQUEST";
    case 429:
      return "RATE_LIMITED";
    case 503:
      return "SERVICE_UNAVAILABLE";
    default:
      return "INTERNAL_ERROR";
  }
}

/** Câu tiếng Việt dự phòng khi BE không gửi message. */
export const DEFAULT_ERROR_MESSAGES: Record<ErrorCode, string> = {
  UNAUTHENTICATED: "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.",
  ACCESS_DENIED: "Quyền truy cập không hợp lệ.",
  NOT_FOUND: "Không tìm thấy dữ liệu yêu cầu.",
  STALE_PLAN: "Đã có phiên bản SQL mới, vui lòng xem lại.",
  APPROVAL_REQUIRED: "Truy vấn này cần được xác nhận trước khi chạy.",
  INVALID_REQUEST: "Yêu cầu không hợp lệ.",
  COST_LIMIT: "Truy vấn vượt giới hạn dung lượng quét cho phép.",
  RATE_LIMITED: "Bạn đang gửi quá nhanh, vui lòng thử lại sau.",
  INTERNAL_ERROR: "Hệ thống gặp lỗi khi xử lý, vui lòng thử lại.",
  REVIEW_CONFLICT: "Trạng thái mẫu đã thay đổi, vui lòng tải lại.",
  SERVICE_UNAVAILABLE: "Dịch vụ tạm thời chưa sẵn sàng, vui lòng thử lại sau.",
};

function isErrorCode(value: unknown): value is ErrorCode {
  return typeof value === "string" && (ERROR_CODES as readonly string[]).includes(value);
}

export function isErrorBody(value: unknown): value is ErrorBody {
  if (typeof value !== "object" || value === null || !("error" in value)) return false;
  const inner = (value as { error: unknown }).error;
  return (
    typeof inner === "object" &&
    inner !== null &&
    "code" in inner &&
    "message" in inner &&
    isErrorCode((inner as { code: unknown }).code) &&
    typeof (inner as { message: unknown }).message === "string"
  );
}

/** Retry-After: số giây hoặc HTTP-date → số giây (làm tròn lên, tối thiểu 1). */
export function parseRetryAfter(header: string | null): number | undefined {
  if (!header) return undefined;
  const trimmed = header.trim();
  if (/^\d+$/.test(trimmed)) return Math.max(1, Number(trimmed));
  const date = Date.parse(trimmed);
  if (Number.isNaN(date)) return undefined;
  return Math.max(1, Math.ceil((date - Date.now()) / 1000));
}

export async function toApiError(response: Response): Promise<ApiError> {
  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }
  const retryAfter = parseRetryAfter(response.headers.get("Retry-After"));
  if (isErrorBody(body)) {
    return new ApiError(response.status, body.error.code, body.error.message, retryAfter);
  }
  const code = defaultCodeForStatus(response.status);
  return new ApiError(response.status, code, DEFAULT_ERROR_MESSAGES[code], retryAfter);
}

// ---------------------------------------------------------------------------
// Gọi API
// ---------------------------------------------------------------------------

export function buildApiUrl(path: string, query?: Record<string, string | null | undefined>): string {
  if (apiBaseUrl === "") {
    // TODO(Sprint 2): nhận URL backend từ Vũ, đặt vào .env.local (không commit).
    throw new ApiError(
      0,
      "INTERNAL_ERROR",
      "Thiếu cấu hình NEXT_PUBLIC_API_BASE_URL cho chế độ real.",
    );
  }
  const url = new URL(`${apiBaseUrl}${API_PREFIX}${path}`);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== null && value !== undefined && value !== "") url.searchParams.set(key, value);
    }
  }
  return url.toString();
}

export interface RequestOptions {
  method?: "GET" | "POST" | "PATCH";
  body?: unknown;
  query?: Record<string, string | null | undefined>;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/**
 * fetch có Bearer; tự làm mới phiên 1 lần khi 401. Trả Response thô (status 2xx)
 * để nơi gọi tự đọc JSON hoặc stream SSE.
 */
export async function authorizedFetch(path: string, options: RequestOptions = {}): Promise<Response> {
  const url = buildApiUrl(path, options.query);

  const send = async (): Promise<Response> => {
    const token = await authHooks.getAccessToken();
    const headers: Record<string, string> = { Accept: "application/json", ...options.headers };
    if (token) headers.Authorization = `Bearer ${token}`;
    if (options.body !== undefined) headers["Content-Type"] = "application/json";
    try {
      return await fetch(url, {
        method: options.method ?? "GET",
        headers,
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
        signal: options.signal,
        cache: "no-store",
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") throw error;
      throw new ApiError(0, "INTERNAL_ERROR", "Không kết nối được máy chủ, vui lòng kiểm tra mạng.");
    }
  };

  let response = await send();
  if (response.status === 401 && (await authHooks.refreshSession())) {
    response = await send();
  }
  if (response.ok) return response;

  const error = await toApiError(response);
  if (response.status === 401) authHooks.onUnauthenticated();
  throw error;
}

/** Gọi API và đọc JSON. Với 204 trả `undefined` (dùng kiểu `void`). */
export async function requestJson<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const response = await authorizedFetch(path, options);
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}
