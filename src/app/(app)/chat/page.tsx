"use client";

import { ChatPlaceholder } from "@/components/chat/ChatPlaceholder";
import { useAuth } from "@/lib/auth/auth-context";

/** Trang hỏi đáp — khung tạm của B2 (B3 sẽ thay bằng màn hỏi đáp đầy đủ). */
export default function ChatPage() {
  const { state } = useAuth();
  if (state.status !== "authenticated") return null; // (app)/layout đã chặn; chỉ để thu hẹp kiểu
  return <ChatPlaceholder userId={state.me.id} />;
}
