/**
 * Tham số `next` của /login chỉ nhận đường dẫn nội bộ (chống open redirect):
 * bắt đầu bằng "/", không phải "//", không chứa "\" hay ký tự điều khiển, không quay lại /login.
 */

export const DEFAULT_AFTER_LOGIN = "/chat";

export function safeNextPath(raw: string | null | undefined): string {
  if (!raw) return DEFAULT_AFTER_LOGIN;
  if (!raw.startsWith("/") || raw.startsWith("//")) return DEFAULT_AFTER_LOGIN;
  if (/[\\\u0000-\u001f]/.test(raw)) return DEFAULT_AFTER_LOGIN;
  if (raw === "/login" || raw.startsWith("/login?") || raw.startsWith("/login/")) return DEFAULT_AFTER_LOGIN;
  return raw;
}

export type LoginReason = "expired";

export function buildLoginUrl(next: string | null, reason: LoginReason | null): string {
  const params = new URLSearchParams();
  if (next && safeNextPath(next) === next && next !== "/") params.set("next", next);
  if (reason) params.set("reason", reason);
  const query = params.toString();
  return query ? `/login?${query}` : "/login";
}
