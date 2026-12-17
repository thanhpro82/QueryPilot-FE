"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { retryMe } from "@/lib/auth/auth-store";
import { useAuth } from "@/lib/auth/auth-context";

export const CONNECTION_ERROR_MESSAGE = "Không kết nối được máy chủ, vui lòng thử lại.";

/**
 * KT-11 (đã chốt, PR #5): GET /auth/me lỗi mạng, 5xx (gồm 503 khi Supabase Auth chưa sẵn sàng)
 * hoặc mã BE chưa mô tả (404/422/429). Không render nội dung app.
 * "Thử lại" chỉ gọi /auth/me khi người dùng bấm, không tự gọi lặp lại.
 */
export function ConnectionErrorScreen() {
  const { signOut } = useAuth();
  const [busy, setBusy] = useState(false);
  return (
    <div className="flex flex-1 items-center justify-center px-4 py-16">
      <Card className="flex max-w-md flex-col items-center gap-4 text-center">
        <h1 className="text-lg font-semibold">Mất kết nối</h1>
        <p role="alert" className="text-sm text-zinc-700 dark:text-zinc-300">
          {CONNECTION_ERROR_MESSAGE}
        </p>
        <div className="flex gap-2">
          <Button disabled={busy} onClick={() => void retryMe()}>
            Thử lại
          </Button>
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() => {
              setBusy(true);
              void signOut();
            }}
          >
            Đăng xuất
          </Button>
        </div>
      </Card>
    </div>
  );
}
