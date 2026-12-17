/**
 * Đăng nhập mock (spec FE §3): chỉ dùng khi authMode = "mock"
 * (NEXT_PUBLIC_API_MODE=mock VÀ thiếu biến Supabase). Không bao giờ dùng ở chế độ real.
 *
 * Phiên mock lưu trong sessionStorage khóa `qp:mock-session` (chỉ email + role, không có bí mật):
 * F5 không mất phiên, đóng tab là hết phiên. Token giả `mock-token`.
 */

import { authMode } from "@/lib/config";
import { MOCK_USERS } from "@/lib/api/mock/control";
import type { Me, Role } from "@/types/api";

export const MOCK_SESSION_KEY = "qp:mock-session";
export const MOCK_PASSWORD = "demo";
export const MOCK_TOKEN = "mock-token";

export const MOCK_ACCOUNTS: readonly { email: string; role: Role }[] = [
  { email: MOCK_USERS.analyst.email, role: "analyst" },
  { email: MOCK_USERS.admin.email, role: "admin" },
];

interface StoredMockSession {
  role: Role;
}

function isRole(value: unknown): value is Role {
  return value === "analyst" || value === "admin";
}

/** Kiểm tra email + mật khẩu mock. Trả null khi sai (không phân biệt sai email hay sai mật khẩu). */
export function checkMockCredentials(email: string, password: string): Me | null {
  if (authMode !== "mock") return null;
  const normalized = email.trim().toLowerCase();
  const account = MOCK_ACCOUNTS.find((a) => a.email === normalized);
  if (!account || password !== MOCK_PASSWORD) return null;
  return MOCK_USERS[account.role];
}

export function saveMockSession(role: Role): void {
  try {
    const value: StoredMockSession = { role };
    window.sessionStorage.setItem(MOCK_SESSION_KEY, JSON.stringify(value));
  } catch {
    // sessionStorage bị chặn: phiên chỉ còn trong bộ nhớ, F5 sẽ phải đăng nhập lại.
  }
}

export function loadMockSession(): Me | null {
  if (authMode !== "mock") return null;
  try {
    const raw = window.sessionStorage.getItem(MOCK_SESSION_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed === "object" && parsed !== null && "role" in parsed) {
      const role = (parsed as { role: unknown }).role;
      if (isRole(role)) return MOCK_USERS[role];
    }
  } catch {
    // dữ liệu hỏng → coi như chưa đăng nhập
  }
  return null;
}

export function clearMockSession(): void {
  try {
    window.sessionStorage.removeItem(MOCK_SESSION_KEY);
  } catch {
    // bỏ qua
  }
}
