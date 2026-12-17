import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MocksDevPanel } from "@/components/dev/MocksDevPanel";
import { isMockMode } from "@/lib/config";

export const metadata: Metadata = {
  title: "Bộ mock — QueryPilot (dev)",
};

/**
 * Trang dev tạm (plan 1.9): liệt kê và chạy thử từng mock, giả lập lỗi HTTP.
 * Chỉ tồn tại khi NEXT_PUBLIC_API_MODE=mock; ở real trả 404.
 * Nằm trong nhóm (app) nên đã đi sau guard đăng nhập của (app)/layout.tsx (B2).
 */
export default function DevMocksPage() {
  if (!isMockMode) notFound();
  return <MocksDevPanel />;
}
