"use client";

import { useEffect, useRef, useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { api } from "@/lib/api";
import { MOCK_HTTP_ERRORS, setNextMockError } from "@/lib/api/mock/control";
import { clearDraft, readDraft, registerDraftSource } from "@/lib/auth/draft";
import { isMockMode } from "@/lib/config";

/**
 * Khung ô nhập câu hỏi để kiểm tra US-01 AC3 (B2). B3 thay bằng ChatInput thật, giữ nguyên cách
 * dùng registerDraftSource/readDraft/clearDraft.
 */
export function ChatPlaceholder({ userId }: { userId: string }) {
  // Khôi phục câu đang gõ dở trước khi phiên hết hạn (chỉ của đúng người dùng này).
  const [text, setText] = useState(() => readDraft(userId));
  const [restored] = useState(() => text !== "");
  const textRef = useRef(text);

  useEffect(() => registerDraftSource(() => textRef.current), []);

  function onChange(value: string) {
    textRef.current = value;
    setText(value);
    clearDraft(); // bản lưu đã được khôi phục vào ô nhập, không cần giữ nữa
  }

  function simulate401() {
    const preset = MOCK_HTTP_ERRORS.find((p) => p.status === 401);
    if (!preset) return;
    setNextMockError(preset);
    api.getMe().catch(() => {
      // 401 đã được lớp auth xử lý (đăng xuất, về /login)
    });
  }

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 px-4 py-8">
      <h1 className="text-xl font-semibold">Hỏi đáp</h1>
      <p className="text-sm text-zinc-600 dark:text-zinc-400">Màn hỏi đáp đầy đủ sẽ có ở B3.</p>
      {restored && <Alert tone="info">Đã khôi phục câu hỏi bạn đang gõ trước khi phiên hết hạn.</Alert>}
      <Card className="flex flex-col gap-3">
        <label htmlFor="question" className="text-sm font-medium">
          Câu hỏi
        </label>
        <textarea
          id="question"
          rows={3}
          value={text}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Ví dụ: Doanh thu quý 3/2025 theo danh mục sản phẩm?"
          className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200 dark:border-zinc-700 dark:bg-zinc-900"
        />
        <div className="flex flex-wrap gap-2">
          <Button disabled title="Có ở B3">
            Gửi
          </Button>
          {isMockMode && (
            <Button variant="secondary" onClick={simulate401}>
              Giả lập 401 (thử US-01 AC3)
            </Button>
          )}
        </div>
      </Card>
    </main>
  );
}
