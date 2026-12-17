import type { ReactNode } from "react";
import { ChatLayoutClient } from "./ChatLayoutClient";

/**
 * FE #14 (tùy chọn): màn chat tải dữ liệu phía trình duyệt (phiên đăng nhập, SSE) nên điều hướng vào /chat
 * không thể "instant" theo nghĩa của Next.js 16 → khai báo `instant = false` để tắt thông báo Insight.
 * `instant` không được đặt trong Client Component (Next.js báo lỗi) nên layout này là Server Component mỏng,
 * phần giữ trạng thái màn chat nằm ở ChatLayoutClient.tsx (không đổi hành vi).
 */
export const instant = false;

export default function ChatLayout({ children }: { children: ReactNode }) {
  return <ChatLayoutClient>{children}</ChatLayoutClient>;
}
