"use client";

import type { ReactNode } from "react";
import { ChatScreen } from "@/components/chat/ChatScreen";
import { useAuth } from "@/lib/auth/auth-context";

/**
 * Màn hỏi đáp (B3) đặt ở LAYOUT của /chat để giữ nguyên trạng thái (lượt đang chạy, SSE) khi URL đổi
 * giữa /chat và /chat/<conversation_id>. Hai trang con chỉ để Next.js nhận route; ChatScreen đọc id từ URL.
 * Guard đăng nhập vẫn do (app)/layout.tsx của B2 đảm nhận (không đổi).
 */
export default function ChatLayout({ children }: { children: ReactNode }) {
  const { state } = useAuth();
  if (state.status !== "authenticated") return null; // (app)/layout đã chặn; chỉ để thu hẹp kiểu
  return (
    <>
      <ChatScreen userId={state.me.id} />
      {children}
    </>
  );
}
