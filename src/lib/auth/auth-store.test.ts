import { afterEach, beforeEach, expect, it, vi } from "vitest";

// L1 (UAT #62): bấm Đăng xuất rồi tải lại trang trước khi Supabase trả lời thì vẫn còn đăng nhập.
// Dùng client supabase-js thật với kho lưu trữ trong bộ nhớ; chỉ thay fetch để điều khiển lúc máy chủ trả lời.
const h = vi.hoisted(() => {
  const store = new Map<string, string>();
  const requests: { url: string; finish: (res: Response | Error) => void }[] = [];
  return { store, requests };
});

vi.mock("./supabase", async () => {
  const { createClient } = await import("@supabase/supabase-js");
  const client = createClient("https://uat.supabase.co", "anon-key", {
    auth: {
      persistSession: true,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      storage: {
        getItem: (key: string) => h.store.get(key) ?? null,
        setItem: (key: string, value: string) => void h.store.set(key, value),
        removeItem: (key: string) => void h.store.delete(key),
      },
    },
    global: {
      fetch: (input: RequestInfo | URL) =>
        new Promise<Response>((resolve, reject) => {
          h.requests.push({
            url: String(input),
            finish: (res) => (res instanceof Error ? reject(res) : resolve(res)),
          });
        }),
    },
  });
  return { getSupabase: () => client };
});

const { signOut } = await import("./auth-store");

const SESSION_KEY = "sb-uat-auth-token";

beforeEach(() => {
  h.store.clear();
  h.requests.length = 0;
  h.store.set(
    SESSION_KEY,
    JSON.stringify({
      access_token: "access",
      refresh_token: "refresh",
      token_type: "bearer",
      expires_in: 3600,
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      user: { id: "u1", aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {} },
    }),
  );
});

afterEach(() => {
  for (const request of h.requests) request.finish(new Response(null, { status: 204 }));
});

it("xóa phiên trên trình duyệt trước khi máy chủ trả lời yêu cầu đăng xuất", async () => {
  const done = signOut();
  await vi.waitFor(() => expect(h.requests.some((r) => r.url.includes("/logout"))).toBe(true));

  expect(h.store.has(SESSION_KEY)).toBe(false);

  for (const request of h.requests) request.finish(new Response(null, { status: 204 }));
  await done;
});

it("vẫn xóa phiên trên trình duyệt khi mạng lỗi lúc đăng xuất", async () => {
  const done = signOut();
  await vi.waitFor(() => expect(h.requests.some((r) => r.url.includes("/logout"))).toBe(true));
  for (const request of h.requests) request.finish(new TypeError("Failed to fetch"));
  await done;

  expect(h.store.has(SESSION_KEY)).toBe(false);
});
