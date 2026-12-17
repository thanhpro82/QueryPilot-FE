"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { ForbiddenScreen } from "@/components/auth/ForbiddenScreen";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { isApiError } from "@/lib/api";
import { describeAdminError } from "@/lib/admin-ui";

type LoadState<T> =
  | { kind: "loading" }
  | { kind: "ok"; data: T }
  | { kind: "forbidden"; message: string }
  | { kind: "error"; message: string };

interface AdminPageProps<T> {
  title: string;
  description: ReactNode;
  /** Gọi API lần đầu. Phải là hàm ổn định (khai báo ngoài component hoặc useCallback). */
  load: () => Promise<T>;
  children: (data: T) => ReactNode;
}

/**
 * Khung chung của 3 trang Admin (thay AdminPlaceholder của B2):
 * - đang tải → Spinner;
 * - 403 ACCESS_DENIED từ API → ForbiddenScreen với error.message của BE (spec §4 quyết định 4);
 * - lỗi khác → Alert tiếng Việt + "Thử lại" (không hiện mã lỗi).
 * Guard vai trò vẫn ở (app)/admin/layout.tsx.
 */
export function AdminPage<T>({ title, description, load, children }: AdminPageProps<T>) {
  const [state, setState] = useState<LoadState<T>>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    load()
      .then((data) => {
        if (alive) setState({ kind: "ok", data });
      })
      .catch((error: unknown) => {
        if (!alive) return;
        if (isApiError(error) && error.status === 403) setState({ kind: "forbidden", message: error.message });
        // 404 khi TẢI trang (GET danh sách) = BE chưa có API này, không phải "không tìm thấy bản ghi".
        else if (isApiError(error) && error.status === 404)
          setState({ kind: "error", message: "Máy chủ chưa hỗ trợ chức năng này. Vui lòng thử lại sau." });
        else setState({ kind: "error", message: describeAdminError(error) });
      });
    return () => {
      alive = false;
    };
  }, [load, attempt]);

  const retry = useCallback(() => {
    setState({ kind: "loading" });
    setAttempt((n) => n + 1);
  }, []);

  if (state.kind === "forbidden") return <ForbiddenScreen message={state.message} />;

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 py-6 sm:py-8">
      <header className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold">{title}</h1>
        <div className="text-sm text-zinc-600 dark:text-zinc-400">{description}</div>
      </header>
      {state.kind === "loading" && (
        <div className="flex items-center gap-2 text-sm text-zinc-600 dark:text-zinc-400">
          <Spinner /> Đang tải dữ liệu…
        </div>
      )}
      {state.kind === "error" && (
        <Alert tone="danger" title="Không tải được dữ liệu">
          <div className="flex flex-wrap items-center gap-3">
            <span>{state.message}</span>
            <Button size="sm" variant="secondary" onClick={retry}>
              Thử lại
            </Button>
          </div>
        </Alert>
      )}
      {state.kind === "ok" && children(state.data)}
    </main>
  );
}
