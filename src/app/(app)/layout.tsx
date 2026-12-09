"use client";

import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { AppNav } from "@/components/auth/AppNav";
import { AppSkeleton } from "@/components/auth/AppSkeleton";
import { ConnectionErrorScreen } from "@/components/auth/ConnectionErrorScreen";
import { NoRoleScreen } from "@/components/auth/NoRoleScreen";
import { useAuth } from "@/lib/auth/auth-context";
import { buildLoginUrl } from "@/lib/auth/redirect";

/**
 * Guard đăng nhập phía client (spec FE §1, §4). Đây là bảo vệ HIỂN THỊ để điều hướng đúng;
 * bảo vệ dữ liệu nằm ở BE (mọi endpoint kiểm tra JWT, Analyst gọi API Admin nhận 403).
 * - loading → skeleton, không render trang con (không nháy nội dung).
 * - unauthenticated → /login?next=<đường dẫn hiện tại> (hết hạn thêm reason=expired; tự đăng xuất thì không giữ next).
 * - no_role → màn "Tài khoản chưa được cấp quyền…" (KT-11: /auth/me 403 hoặc role sai).
 * - connection_error → màn "Không kết nối được máy chủ…" có Thử lại / Đăng xuất (KT-11: mạng, 5xx, mã chưa mô tả).
 */
export default function AppLayout({ children }: { children: ReactNode }) {
  const { state } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (state.status !== "unauthenticated") return;
    const current = `${window.location.pathname}${window.location.search}`;
    const next = state.reason === "signed_out" ? null : current;
    router.replace(buildLoginUrl(next, state.reason === "expired" ? "expired" : null));
  }, [state, router]);

  if (state.status === "no_role") return <NoRoleScreen />;
  if (state.status === "connection_error") return <ConnectionErrorScreen />;
  if (state.status !== "authenticated") return <AppSkeleton />;

  return (
    // Khung ứng dụng cao đúng 1 màn hình (h-dvh), html/body không cuộn. Vùng dưới nav là flex-1 min-h-0:
    // /chat tự chia sidebar | nội dung và cuộn trong vùng hội thoại; /admin/*, /dev/* cuộn trong <main>.
    // `relative` để phần tử absolute (sr-only, popup) lấy <main> làm khối chứa, không kéo dài tài liệu.
    <div className="flex h-dvh flex-col overflow-hidden">
      <AppNav me={state.me} />
      <main className="relative flex min-h-0 flex-1 flex-col overflow-y-auto">{children}</main>
    </div>
  );
}
