"use client";

import { useMemo, useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { api } from "@/lib/api";
import { describeAdminError, EMPTY_LOG_FILTER, filterLogs, summarizeLogs, type LogFilter } from "@/lib/admin-ui";
import type { LogItem, LogPage } from "@/types/api";
import { LogDetailDialog } from "./LogDetailDialog";
import { LogFilters } from "./LogFilters";
import { LogSummaryCards } from "./LogSummaryCards";
import { LogTable } from "./LogTable";

/**
 * Trang Nhật ký sau khi tải trang đầu (US-18, US-19, US-20).
 * "Tải thêm" gửi nguyên next_cursor của trang trước, ẩn khi next_cursor = null (US-19 AC2).
 * Lỗi khi tải thêm: giữ dữ liệu đã tải, "Thử lại" gọi lại đúng cursor đó.
 */
export function AdminLogsScreen({ firstPage }: { firstPage: LogPage }) {
  const [items, setItems] = useState<LogItem[]>(firstPage.items);
  const [nextCursor, setNextCursor] = useState<string | null>(firstPage.next_cursor);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState<string | null>(null);
  const [filter, setFilter] = useState<LogFilter>(EMPTY_LOG_FILTER);
  const [selected, setSelected] = useState<LogItem | null>(null);

  const summary = useMemo(() => summarizeLogs(items), [items]);
  const visible = useMemo(() => filterLogs(items, filter), [items, filter]);

  const loadMore = async () => {
    if (nextCursor === null || loadingMore) return;
    setLoadingMore(true);
    setMoreError(null);
    try {
      const page = await api.getLogs(nextCursor);
      setItems((prev) => [...prev, ...page.items]);
      setNextCursor(page.next_cursor);
    } catch (error) {
      setMoreError(describeAdminError(error));
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <>
      <LogSummaryCards summary={summary} />
      <LogFilters filter={filter} onChange={setFilter} shown={visible.length} loaded={items.length} />

      {items.length === 0 ? (
        <p className="rounded-lg border border-dashed border-zinc-300 px-4 py-8 text-center text-sm text-zinc-600 dark:border-zinc-700 dark:text-zinc-400">
          Chưa có lượt hỏi nào.
        </p>
      ) : visible.length === 0 ? (
        <p className="rounded-lg border border-dashed border-zinc-300 px-4 py-8 text-center text-sm text-zinc-600 dark:border-zinc-700 dark:text-zinc-400">
          Không có dòng nào khớp bộ lọc trong dữ liệu đã tải.
        </p>
      ) : (
        <LogTable items={visible} onView={setSelected} />
      )}

      {moreError && (
        <Alert tone="danger" title="Không tải thêm được nhật ký">
          <div className="flex flex-wrap items-center gap-3">
            <span>{moreError}</span>
            <Button size="sm" variant="secondary" onClick={loadMore} disabled={loadingMore}>
              Thử lại
            </Button>
          </div>
        </Alert>
      )}

      <div className="flex items-center justify-center py-2">
        {nextCursor !== null ? (
          !moreError && (
            <Button variant="secondary" onClick={loadMore} disabled={loadingMore}>
              {loadingMore && <Spinner />}
              {loadingMore ? "Đang tải…" : "Tải thêm"}
            </Button>
          )
        ) : (
          items.length > 0 && <p className="text-xs text-zinc-500 dark:text-zinc-400">Đã tải hết nhật ký.</p>
        )}
      </div>

      {selected && <LogDetailDialog item={selected} onClose={() => setSelected(null)} />}
    </>
  );
}
