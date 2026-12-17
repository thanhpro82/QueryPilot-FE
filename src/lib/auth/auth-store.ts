/**
 * Trạng thái đăng nhập dùng chung (spec FE §4). Giữ ngoài React (external store) để lớp API
 * (http.ts, mock) báo 401 mà không cần router/context; React đọc qua useSyncExternalStore.
 *
 * Vai trò CHỈ lấy từ GET /auth/me (api_spec: {id, email, role}), không đọc từ JWT/metadata ở client.
 * Đây là bảo vệ hiển thị; quyền thật do BE kiểm tra JWT trên mọi endpoint.
 */

import { api, configureAuth, isApiError } from "@/lib/api";
import { MOCK_USERS, setMockUser } from "@/lib/api/mock/control";
import { authMode } from "@/lib/config";
import type { Me, Role } from "@/types/api";
import { clearDraft, saveDraftForUser } from "./draft";
import {
  checkMockCredentials,
  clearMockSession,
  loadMockSession,
  MOCK_TOKEN,
  saveMockSession,
} from "./mock-auth";
import { getSupabase } from "./supabase";

export type AuthState =
  | { status: "loading" }
  /** reason = "expired": bị đăng xuất do 401; "signed_out": tự bấm Đăng xuất; null: chưa có phiên. */
  | { status: "unauthenticated"; reason: "expired" | "signed_out" | null }
  | { status: "authenticated"; me: Me }
  /** KT-11: /auth/me trả 403 ACCESS_DENIED, hoặc 200 với role ngoài analyst/admin. */
  | { status: "no_role" }
  /** KT-11: /auth/me lỗi mạng, 5xx (gồm 503), hoặc mã BE chưa mô tả (404/422/429). Chờ người dùng bấm "Thử lại". */
  | { status: "connection_error" };

export type SignInResult = { ok: true } | { ok: false; message: string };

/** US-01 AC2: một câu chung, không lộ tài khoản có tồn tại hay không. */
export const INVALID_CREDENTIALS_MESSAGE = "Email hoặc mật khẩu không đúng.";
export const LOGIN_NETWORK_MESSAGE = "Không kết nối được máy chủ đăng nhập, vui lòng thử lại.";
export const LOGIN_FAILED_MESSAGE = "Đăng nhập không thành công, vui lòng thử lại.";
export const MISCONFIGURED_MESSAGE = "Thiếu cấu hình đăng nhập. Vui lòng liên hệ nhóm phát triển.";

const LOADING: AuthState = { status: "loading" };

let state: AuthState = LOADING;
const listeners = new Set<() => void>();
let initialized = false;
/** Chống xử lý 401 nhiều lần khi nhiều request cùng lỗi. */
let handlingUnauthenticated = false;

function setState(next: AuthState): void {
  state = next;
  for (const listener of listeners) listener();
}

export function subscribeAuth(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getAuthState(): AuthState {
  return state;
}

export function getServerAuthState(): AuthState {
  return LOADING;
}

function isRole(value: unknown): value is Role {
  return value === "analyst" || value === "admin";
}

function isValidMe(value: unknown): value is Me {
  if (typeof value !== "object" || value === null) return false;
  const me = value as Partial<Record<keyof Me, unknown>>;
  return typeof me.id === "string" && typeof me.email === "string" && isRole(me.role);
}

/**
 * Gọi GET /auth/me và cập nhật trạng thái. KT-11 đã chốt theo phản hồi Vũ (PR #5):
 * - 401 UNAUTHENTICATED → đăng xuất, về /login với "Phiên đăng nhập đã hết hạn".
 * - 403 ACCESS_DENIED, hoặc 200 với role ngoài analyst/admin → "no_role" (KHÔNG mặc định analyst).
 * - Lỗi mạng (status 0), 5xx (gồm 503) và mã BE chưa mô tả cho /auth/me (404/422/429) → "connection_error".
 * Xử lý theo HTTP status; SERVICE_UNAVAILABLE chưa có trong api_spec nên không thêm vào ErrorCode.
 */
async function loadMe(): Promise<void> {
  try {
    const me: unknown = await api.getMe();
    setState(isValidMe(me) ? { status: "authenticated", me } : { status: "no_role" });
  } catch (error) {
    const status = isApiError(error) ? error.status : 0;
    if (status === 401) {
      // Lớp API có thể đã xử lý qua onUnauthenticated; nếu chưa (ví dụ lúc khởi tạo) thì đăng xuất tại đây.
      if (state.status !== "unauthenticated") await clearSession("expired");
      return;
    }
    setState(status === 403 ? { status: "no_role" } : { status: "connection_error" });
  }
}

/**
 * Nút "Thử lại" ở ConnectionErrorScreen gọi hàm này (và nút giả lập ở /dev/mocks).
 * Không tự gọi lặp lại: mỗi lần bấm chỉ gọi /auth/me đúng một lần.
 */
export async function retryMe(): Promise<void> {
  if (state.status === "unauthenticated") return;
  handlingUnauthenticated = false;
  setState(LOADING);
  await loadMe();
}

async function clearSession(reason: "expired" | "signed_out" | null): Promise<void> {
  setState({ status: "unauthenticated", reason });
  setMockUser(null);
  clearMockSession();
  const supabase = getSupabase();
  if (supabase) {
    try {
      // L1 (UAT #62): scope "local" xóa phiên trên trình duyệt trước, rồi mới gọi máy chủ thu hồi refresh token
      // của phiên này. Scope "global" làm ngược lại: tải lại trang trong lúc chờ, hoặc mạng lỗi, vẫn còn đăng nhập.
      await supabase.auth.signOut({ scope: "local" });
    } catch {
      // mạng lỗi: phiên trên trình duyệt đã bị xóa trước khi gửi yêu cầu
    }
  }
}

/** Lớp API gọi khi gặp 401 sau khi đã thử làm mới phiên (US-01 AC3). */
function handleUnauthenticated(): void {
  if (handlingUnauthenticated || state.status !== "authenticated") return;
  handlingUnauthenticated = true;
  saveDraftForUser(state.me.id);
  void clearSession("expired");
}

async function getAccessToken(): Promise<string | null> {
  const supabase = getSupabase();
  if (supabase) {
    const { data } = await supabase.auth.getSession();
    return data.session?.access_token ?? null;
  }
  if (authMode === "mock" && state.status !== "unauthenticated") return MOCK_TOKEN;
  return null;
}

async function refreshSession(): Promise<boolean> {
  const supabase = getSupabase();
  if (!supabase) return false; // mock không có làm mới phiên → 401 là đăng xuất ngay
  const { data, error } = await supabase.auth.refreshSession();
  return !error && data.session !== null;
}

/** Gọi một lần từ AuthProvider (phía trình duyệt). */
export function initAuth(): void {
  if (initialized) return;
  initialized = true;

  configureAuth({ getAccessToken, refreshSession, onUnauthenticated: handleUnauthenticated });

  if (authMode === "misconfigured") {
    setState({ status: "unauthenticated", reason: null });
    return;
  }

  if (authMode === "mock") {
    const me = loadMockSession();
    if (!me) {
      setState({ status: "unauthenticated", reason: null });
      return;
    }
    setMockUser(me);
    void loadMe();
    return;
  }

  const supabase = getSupabase();
  if (!supabase) {
    setState({ status: "unauthenticated", reason: null });
    return;
  }
  supabase.auth.onAuthStateChange((event) => {
    // Phiên bị xóa ngoài ý muốn (ví dụ làm mới thất bại, đăng xuất ở tab khác) → xử lý như hết hạn.
    if (event === "SIGNED_OUT" && state.status === "authenticated") handleUnauthenticated();
  });
  void supabase.auth.getSession().then(({ data }) => {
    if (!data.session) {
      setState({ status: "unauthenticated", reason: null });
      return;
    }
    void loadMe();
  });
}

export async function signIn(email: string, password: string): Promise<SignInResult> {
  if (authMode === "misconfigured") return { ok: false, message: MISCONFIGURED_MESSAGE };

  if (authMode === "mock") {
    const me = checkMockCredentials(email, password);
    if (!me) return { ok: false, message: INVALID_CREDENTIALS_MESSAGE };
    saveMockSession(me.role);
    setMockUser(me);
  } else {
    const supabase = getSupabase();
    if (!supabase) return { ok: false, message: MISCONFIGURED_MESSAGE };
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error || !data.session) {
        // Lỗi mạng (status 0 / không có status) tách riêng; mọi lỗi còn lại dùng một câu chung (US-01 AC2).
        const status = error && "status" in error ? (error as { status?: number }).status : undefined;
        return { ok: false, message: status === undefined || status === 0 ? LOGIN_NETWORK_MESSAGE : INVALID_CREDENTIALS_MESSAGE };
      }
    } catch {
      return { ok: false, message: LOGIN_NETWORK_MESSAGE };
    }
  }

  handlingUnauthenticated = false;
  setState(LOADING);
  await loadMe();
  // /auth/me trả 401 ngay sau khi đăng nhập → phiên không dùng được.
  if (getAuthState().status === "unauthenticated") return { ok: false, message: LOGIN_FAILED_MESSAGE };
  return { ok: true };
}

/** Người dùng tự bấm Đăng xuất: xóa phiên và câu đang gõ đã lưu. */
export async function signOut(): Promise<void> {
  clearDraft();
  await clearSession("signed_out");
}

export async function updateDisplayName(displayName: string): Promise<Me> {
  const updated = await api.updateProfile({ display_name: displayName });
  if (state.status === "authenticated") {
    setState({ status: "authenticated", me: { ...state.me, display_name: updated.display_name ?? displayName } });
  }
  return updated;
}

/**
 * Trang /dev/mocks: đổi nhanh analyst/admin. Chỉ ở mock thuần (authMode = "mock").
 * Chế độ trộn: vai trò lấy từ app_metadata của phiên Supabase, không đổi được ở FE.
 */
export async function switchMockRole(role: Role): Promise<void> {
  if (authMode !== "mock") return;
  saveMockSession(role);
  setMockUser(MOCK_USERS[role]);
  handlingUnauthenticated = false;
  await loadMe();
}
