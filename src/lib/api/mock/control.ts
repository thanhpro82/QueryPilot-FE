/**
 * Điều khiển bộ mock từ trang /dev/mocks (spec FE §5):
 * - đặt "lỗi HTTP cho lần gọi kế tiếp" (401/403/404/409/422/429/500),
 * - người dùng mock hiện tại: do lớp đăng nhập (src/lib/auth) đặt khi đăng nhập/đăng xuất/đổi vai trò.
 * Chỉ có tác dụng khi NEXT_PUBLIC_API_MODE=mock.
 */

import type { ErrorCode, Me } from "@/types/api";
import { DEFAULT_ERROR_MESSAGES, defaultCodeForStatus } from "../http";
import { ApiError } from "../types";

export interface MockHttpErrorPreset {
  key: string;
  label: string;
  status: number;
  code: ErrorCode;
  message: string;
  retryAfter?: number;
}

/** Danh sách lỗi HTTP giả lập theo file 09 mục 4. */
export const MOCK_HTTP_ERRORS: readonly MockHttpErrorPreset[] = [
  { key: "401", label: "401 UNAUTHENTICATED", status: 401, code: "UNAUTHENTICATED", message: DEFAULT_ERROR_MESSAGES.UNAUTHENTICATED },
  { key: "403", label: "403 ACCESS_DENIED", status: 403, code: "ACCESS_DENIED", message: "Chức năng này chỉ dành cho Quản trị viên." },
  { key: "404", label: "404 NOT_FOUND", status: 404, code: "NOT_FOUND", message: "Không tìm thấy hội thoại." },
  { key: "409-stale", label: "409 STALE_PLAN", status: 409, code: "STALE_PLAN", message: DEFAULT_ERROR_MESSAGES.STALE_PLAN },
  { key: "409-approval", label: "409 APPROVAL_REQUIRED", status: 409, code: "APPROVAL_REQUIRED", message: DEFAULT_ERROR_MESSAGES.APPROVAL_REQUIRED },
  { key: "422", label: "422 INVALID_REQUEST", status: 422, code: "INVALID_REQUEST", message: "Câu hỏi không được để trống." },
  { key: "429", label: "429 RATE_LIMITED (Retry-After 30)", status: 429, code: "RATE_LIMITED", message: "Bạn đang gửi quá nhanh, vui lòng thử lại sau 30 giây.", retryAfter: 30 },
  { key: "500", label: "500 INTERNAL_ERROR", status: 500, code: "INTERNAL_ERROR", message: DEFAULT_ERROR_MESSAGES.INTERNAL_ERROR },
  // 503: api_spec chưa có mã SERVICE_UNAVAILABLE → code theo HTTP status (defaultCodeForStatus), không thêm vào ErrorCode.
  { key: "503", label: "503 (Supabase Auth chưa sẵn sàng)", status: 503, code: defaultCodeForStatus(503), message: DEFAULT_ERROR_MESSAGES.INTERNAL_ERROR },
  // Lỗi mạng: giống ApiError status 0 mà http.ts tạo khi fetch thất bại.
  { key: "network", label: "Lỗi mạng (không tới được BE)", status: 0, code: "INTERNAL_ERROR", message: "Không kết nối được máy chủ, vui lòng kiểm tra mạng." },
];

export const MOCK_USERS: Readonly<Record<Me["role"], Me>> = {
  analyst: { id: "u-analyst-01", email: "analyst@demo", role: "analyst" },
  admin: { id: "u-admin-01", email: "admin@demo", role: "admin" },
};

interface ControlState {
  nextError: MockHttpErrorPreset | null;
  currentUser: Me | null;
}

const state: ControlState = {
  nextError: null,
  // Chưa đăng nhập; src/lib/auth gọi setMockUser khi đăng nhập/đăng xuất.
  currentUser: null,
};

const listeners = new Set<() => void>();

function notify(): void {
  for (const listener of listeners) listener();
}

/** Cho trang dev theo dõi thay đổi (dùng với useSyncExternalStore). */
export function subscribeMockControl(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getNextMockError(): MockHttpErrorPreset | null {
  return state.nextError;
}

export function setNextMockError(preset: MockHttpErrorPreset | null): void {
  state.nextError = preset;
  notify();
}

/** Lấy và xóa lỗi đã đặt; mọi hàm của mockApi gọi hàm này đầu tiên. */
export function takeNextMockError(): ApiError | null {
  const preset = state.nextError;
  if (!preset) return null;
  state.nextError = null;
  notify();
  return new ApiError(preset.status, preset.code, preset.message, preset.retryAfter);
}

export function getMockUser(): Me | null {
  return state.currentUser;
}

export function setMockUser(user: Me | null): void {
  state.currentUser = user;
  notify();
}
