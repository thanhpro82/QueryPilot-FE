"use client";

import { useEffect, useState } from "react";
import { ForbiddenScreen } from "@/components/auth/ForbiddenScreen";
import { Alert } from "@/components/ui/Alert";
import { Card } from "@/components/ui/Card";
import { Spinner } from "@/components/ui/Spinner";
import { isApiError } from "@/lib/api";

type LoadState = { kind: "loading" } | { kind: "ok"; summary: string } | { kind: "forbidden"; message: string } | { kind: "error"; message: string };

/**
 * Khung tạm cho trang Admin (B4 sẽ thay). Gọi thử API Admin để kiểm tra xử lý 403:
 * 403 ACCESS_DENIED từ API → ForbiddenScreen hiện error.message do BE trả (quyết định FE thay KT-12).
 */
export function AdminPlaceholder({ title, load }: { title: string; load: () => Promise<string> }) {
  const [state, setState] = useState<LoadState>({ kind: "loading" });

  useEffect(() => {
    let alive = true;
    load()
      .then((summary) => {
        if (alive) setState({ kind: "ok", summary });
      })
      .catch((error: unknown) => {
        if (!alive) return;
        if (isApiError(error) && error.status === 403) setState({ kind: "forbidden", message: error.message });
        else setState({ kind: "error", message: error instanceof Error ? error.message : "Đã có lỗi xảy ra." });
      });
    return () => {
      alive = false;
    };
  }, [load]);

  if (state.kind === "forbidden") return <ForbiddenScreen message={state.message} />;

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-4 px-4 py-8">
      <h1 className="text-xl font-semibold">{title}</h1>
      <Card className="flex flex-col gap-2 text-sm">
        <p className="text-zinc-600 dark:text-zinc-400">Trang đang xây dựng (B4). Khung này chỉ để kiểm tra phân quyền.</p>
        {state.kind === "loading" && <Spinner />}
        {state.kind === "ok" && <p>{state.summary}</p>}
        {state.kind === "error" && <Alert tone="danger">{state.message}</Alert>}
      </Card>
    </main>
  );
}
