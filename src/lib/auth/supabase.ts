/**
 * Client Supabase (spec FE §3, §4). Chỉ tạo khi authMode = "supabase" (đủ 2 biến NEXT_PUBLIC_SUPABASE_*),
 * tạo lười khi được gọi lần đầu để `npm run build` chạy được khi không có biến môi trường.
 *
 * Lưu phiên: dùng cơ chế mặc định của supabase-js (persistSession → localStorage của trình duyệt,
 * autoRefreshToken). FE KHÔNG tự đọc/ghi token ở bất kỳ đâu; access token chỉ lấy qua getSession().
 */

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { authMode, supabaseAnonKey, supabaseUrl } from "@/lib/config";

let client: SupabaseClient | null = null;

/** Trả client Supabase, hoặc null nếu không ở chế độ supabase. Chỉ gọi phía trình duyệt. */
export function getSupabase(): SupabaseClient | null {
  if (authMode !== "supabase") return null;
  if (!client) {
    client = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    });
  }
  return client;
}
