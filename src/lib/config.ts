/**
 * Đọc biến môi trường NEXT_PUBLIC_* và tính chế độ chạy (spec FE §3).
 * Phải truy cập `process.env.NEXT_PUBLIC_…` trực tiếp (không destructure) để Next.js
 * thay giá trị lúc build. Thiếu biến → mặc định an toàn (mock), build vẫn chạy được.
 */

export type ApiMode = "mock" | "real";
export type AuthMode = "supabase" | "mock" | "misconfigured";

const rawApiMode = (process.env.NEXT_PUBLIC_API_MODE ?? "").trim().toLowerCase();

/** Chỉ "real" mới gọi BE thật; mọi giá trị khác (kể cả rỗng) → mock. */
export const apiMode: ApiMode = rawApiMode === "real" ? "real" : "mock";

/** Gốc BE, bỏ dấu "/" cuối. FE tự nối "/api/v1". */
export const apiBaseUrl: string = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "")
  .trim()
  .replace(/\/+$/, "");

export const API_PREFIX = "/api/v1";

export const supabaseUrl: string = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim();
export const supabaseAnonKey: string = (
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? ""
).trim();

const hasSupabase = supabaseUrl !== "" && supabaseAnonKey !== "";

/**
 * - Đủ biến Supabase → "supabase".
 * - Thiếu Supabase + mock → "mock" (tài khoản analyst@demo / admin@demo).
 * - Thiếu Supabase + real → "misconfigured" (không cho đăng nhập; tài khoản mock không dùng ở real).
 */
export const authMode: AuthMode = hasSupabase
  ? "supabase"
  : apiMode === "mock"
    ? "mock"
    : "misconfigured";

export const isMockMode = apiMode === "mock";

// ---------------------------------------------------------------------------
// Hằng số nghiệp vụ mặc định (safety_and_hitl.md, quyết định đã chốt)
// ---------------------------------------------------------------------------

/** 1 MiB = 1.048.576 byte */
export const BYTES_PER_MIB = 1_048_576;

/** < 52.428.800 byte (50 MiB): chạy thẳng. */
export const DEFAULT_HITL_THRESHOLD_BYTES = 52_428_800;

/** > 209.715.200 byte (200 MiB): chặn COST_LIMIT. */
export const DEFAULT_MAX_BYTES_BILLED = 209_715_200;

/** TODO(KT-06): O-03 chốt mặc định 3; api_spec.md vẫn ghi 10 (chờ Vũ đồng bộ). */
export const DEFAULT_LOW_STOCK_THRESHOLD = 3;

/** GET /logs trả tối đa 50 dòng mỗi trang. */
export const LOGS_PAGE_SIZE = 50;

/** G-02: thẻ duyệt hết hạn sau 15 phút. */
export const APPROVAL_TTL_MINUTES = 15;
