"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { Spinner } from "@/components/ui/Spinner";
import { api, isApiError } from "@/lib/api";
import { describeActionError } from "@/lib/turn-ui";
import type { ConversationSummary } from "@/types/api";

interface ConversationSidebarProps {
  activeId: string | null;
  /** Tăng để tải lại danh sách (vd. vừa tạo hội thoại mới). */
  refreshKey: number;
  onSelect: (id: string) => void;
  onNew: () => void;
}

type ListState =
  | { status: "loading"; items: ConversationSummary[] }
  | { status: "loaded"; items: ConversationSummary[] }
  | { status: "error"; items: ConversationSummary[]; message: string };

/**
 * Thanh lịch sử (US-28 AC1): GET /conversations — chỉ hội thoại của người dùng hiện tại (BE kiểm tra).
 * KT-14 ✅ (PR #7): BE trả mới nhất trước → FE giữ nguyên thứ tự, không tự sắp xếp; chưa có thời điểm nên
 * không hiện thời gian.
 */
export function ConversationSidebar({ activeId, refreshKey, onSelect, onNew }: ConversationSidebarProps) {
  const [list, setList] = useState<ListState>({ status: "loading", items: [] });
  const latest = useRef(0);

  const fetchList = useCallback(() => {
    latest.current += 1;
    const request = latest.current;
    api
      .listConversations()
      .then((data) => {
        if (request === latest.current) setList({ status: "loaded", items: data.items });
      })
      .catch((error: unknown) => {
        if (request === latest.current) {
          // GET /conversations trả 404 = BE chưa có API lịch sử (không phải "không tìm thấy hội thoại").
          const message =
            isApiError(error) && error.status === 404
              ? "Máy chủ chưa hỗ trợ lưu lịch sử hội thoại."
              : describeActionError(error);
          setList((prev) => ({ status: "error", items: prev.items, message }));
        }
      });
  }, []);

  useEffect(() => {
    fetchList();
  }, [fetchList, refreshKey]);

  function retry() {
    setList((prev) => ({ status: "loading", items: prev.items }));
    fetchList();
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 p-4">
      <Button onClick={onNew} className="w-full">
        + Hội thoại mới
      </Button>
      <h2 className="px-1 text-xs font-semibold text-muted">Lịch sử hội thoại</h2>
      {list.status === "error" && (
        <div className="flex flex-col gap-2">
          <Alert tone="warning">{list.message}</Alert>
          <Button size="sm" variant="secondary" onClick={retry}>
            Thử lại
          </Button>
        </div>
      )}
      {list.status === "loading" && list.items.length === 0 && (
        <div className="flex flex-col gap-2" aria-busy="true">
          <p className="flex items-center gap-2 px-1 text-sm text-muted">
            <Spinner label="Đang tải lịch sử" /> Đang tải…
          </p>
          <Skeleton className="h-10" />
          <Skeleton className="h-10" />
          <Skeleton className="h-10" />
        </div>
      )}
      {list.status === "loaded" && list.items.length === 0 && (
        <p className="px-1 text-sm text-muted">Chưa có hội thoại nào. Câu hỏi đầu tiên của bạn sẽ xuất hiện ở đây.</p>
      )}
      <nav aria-label="Lịch sử hội thoại" className="min-h-0 flex-1 overflow-y-auto">
        <ul className="flex flex-col gap-1">
          {list.items.map((item) => {
            const active = item.id === activeId;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => onSelect(item.id)}
                  aria-current={active ? "page" : undefined}
                  title={item.title}
                  className={`min-h-10 w-full truncate rounded-md border-l-[3px] px-3 py-2 text-left text-sm transition-colors duration-150 ${
                    active
                      ? "border-accent bg-accent-soft font-semibold text-accent-text"
                      : "border-transparent text-ink hover:bg-surface-2"
                  }`}
                >
                  {item.title || "Hội thoại không có tiêu đề"}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
