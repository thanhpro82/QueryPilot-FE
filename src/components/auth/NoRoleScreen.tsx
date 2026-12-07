"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useAuth } from "@/lib/auth/auth-context";

export const NO_ROLE_MESSAGE = "Tài khoản chưa được cấp quyền, vui lòng liên hệ quản trị viên.";

/**
 * TODO(KT-11): api_spec chưa nêu /auth/me trả gì khi tài khoản chưa được gán role.
 * FE xử lý an toàn: /auth/me lỗi hoặc role không phải analyst/admin → màn này, KHÔNG mặc định analyst.
 */
export function NoRoleScreen() {
  const { signOut } = useAuth();
  const [busy, setBusy] = useState(false);
  return (
    <div className="flex flex-1 items-center justify-center px-4 py-16">
      <Card className="flex max-w-md flex-col items-center gap-4 text-center">
        <h1 className="text-lg font-semibold">Chưa thể sử dụng QueryPilot</h1>
        <p role="alert" className="text-sm text-zinc-700 dark:text-zinc-300">
          {NO_ROLE_MESSAGE}
        </p>
        <Button
          disabled={busy}
          onClick={() => {
            setBusy(true);
            void signOut();
          }}
        >
          Đăng xuất
        </Button>
      </Card>
    </div>
  );
}
