"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { useAuth } from "@/lib/auth/auth-context";
import { MISCONFIGURED_MESSAGE } from "@/lib/auth/auth-store";
import { MOCK_ACCOUNTS, MOCK_PASSWORD } from "@/lib/auth/mock-auth";
import { safeNextPath } from "@/lib/auth/redirect";
import { authMode } from "@/lib/config";

const EXPIRED_MESSAGE = "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.";

/**
 * Trang /login (US-01). Chế độ:
 * - supabase: signInWithPassword.
 * - mock (API mock + thiếu biến Supabase): nhãn "Chế độ demo", tài khoản analyst@demo / admin@demo.
 * - misconfigured (API real + thiếu biến Supabase): báo thiếu cấu hình, khóa form.
 */
export function LoginForm() {
  const { state, signIn } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNextPath(params.get("next"));
  const expired = params.get("reason") === "expired";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const misconfigured = authMode === "misconfigured";
  const isDemo = authMode === "mock";

  // Đã có phiên (kể cả vừa đăng nhập xong) → về trang trước đó.
  useEffect(() => {
    // Đã đăng nhập: chuyển trang; guard (app)/layout sẽ hiện đúng màn cho no_role / connection_error.
    if (state.status === "authenticated" || state.status === "no_role" || state.status === "connection_error") {
      router.replace(next);
    }
  }, [state.status, next, router]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting || misconfigured) return;
    setError(null);
    setSubmitting(true);
    const result = await signIn(email, password);
    if (!result.ok) {
      setError(result.message);
      setSubmitting(false);
    }
    // Thành công: effect phía trên chuyển trang khi trạng thái đổi.
  }

  if (state.status === "loading") {
    return <Spinner label="Đang kiểm tra phiên đăng nhập" />;
  }

  return (
    <div className="flex w-full max-w-sm flex-col gap-5 rounded-2xl border border-white/10 bg-surface/70 p-7 shadow-[0_24px_60px_rgba(0,0,0,0.45)] backdrop-blur-xl">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl font-semibold">Đăng nhập</h1>
        {isDemo && <Badge tone="warning">Chế độ demo</Badge>}
      </div>

      {expired && !error && <Alert tone="warning">{EXPIRED_MESSAGE}</Alert>}
      {misconfigured && <Alert tone="danger">{MISCONFIGURED_MESSAGE}</Alert>}
      {error && <Alert tone="danger">{error}</Alert>}

      <form className="flex flex-col gap-4" onSubmit={onSubmit} noValidate>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Email
          <input
            type="email"
            name="email"
            autoComplete="username"
            required
            disabled={misconfigured || submitting}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="h-11 rounded-[10px] border border-line-strong bg-canvas/60 px-3 font-normal text-ink outline-none focus:border-focus focus:ring-2 focus:ring-focus/40 disabled:opacity-60"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Mật khẩu
          <input
            type="password"
            name="password"
            autoComplete="current-password"
            required
            disabled={misconfigured || submitting}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="h-11 rounded-[10px] border border-line-strong bg-canvas/60 px-3 font-normal text-ink outline-none focus:border-focus focus:ring-2 focus:ring-focus/40 disabled:opacity-60"
          />
        </label>
        <Button type="submit" className="mt-1 h-11 rounded-[10px]" disabled={misconfigured || submitting || email.trim() === "" || password === ""}>
          {submitting && <Spinner label="Đang đăng nhập" />}
          Đăng nhập
        </Button>
      </form>

      {isDemo && (
        <div className="rounded-[10px] border border-line bg-canvas/60 p-3 text-xs text-muted">
          <p className="font-semibold">Tài khoản demo (chỉ có khi chạy mock, không có ở chế độ real)</p>
          <ul className="mt-1 list-inside list-disc">
            {MOCK_ACCOUNTS.map((a) => (
              <li key={a.email}>
                <code>{a.email}</code> ({a.role}) · mật khẩu <code>{MOCK_PASSWORD}</code>
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="text-xs text-muted">Quyền Analyst hoặc Quản trị viên do quản trị hệ thống cấp.</p>
    </div>
  );
}
