"use client";

import type { ReactNode } from "react";
import { ForbiddenScreen } from "@/components/auth/ForbiddenScreen";
import { useAuth } from "@/lib/auth/auth-context";

/**
 * Guard vai trò cho mọi trang /admin/* (US-02 AC2): role khác "admin" → màn 403 với câu cố định,
 * kể cả khi gõ thẳng URL (không chỉ ẩn link). Bảo vệ hiển thị; quyền thật do BE kiểm tra (403 ACCESS_DENIED).
 */
export default function AdminLayout({ children }: { children: ReactNode }) {
  const { state } = useAuth();
  // (app)/layout chỉ render con khi đã authenticated; kiểm tra lại để TypeScript thu hẹp kiểu.
  if (state.status !== "authenticated" || state.me.role !== "admin") return <ForbiddenScreen />;
  return <>{children}</>;
}
