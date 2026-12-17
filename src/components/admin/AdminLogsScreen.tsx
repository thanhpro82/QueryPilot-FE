"use client";

import { RefreshCw } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { LogPagination } from "./LogPagination";
import { api } from "@/lib/api";
import { describeAdminError, EMPTY_LOG_FILTER, filterLogs, summarizeLogs, type LogFilter } from "@/lib/admin-ui";
import type { AdminUser, LogItem, LogPage, LogQuery } from "@/types/api";
import { LogDetailDialog } from "./LogDetailDialog";
import { LogFilters } from "./LogFilters";
import { LogServerFilters } from "./LogServerFilters";
import { LogSummaryCards } from "./LogSummaryCards";
import { LogTable } from "./LogTable";

export function AdminLogsScreen({ firstPage }: { firstPage: LogPage }) {
  const [pages, setPages] = useState([firstPage]);
  const [pageIndex, setPageIndex] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const nextCursor = pages[pages.length - 1].next_cursor;
  const rows = useMemo(() => pages.flatMap((page) => page.items), [pages]);
  // Each opaque cursor starts a new batch, even if the previous batch was short.
  const offsets = useMemo(() => {
    const starts: number[] = [];
    let offset = 0;
    for (const page of pages) {
      for (let i = 0; i < page.items.length; i += pageSize) starts.push(offset + i);
      offset += page.items.length;
    }
    return starts;
  }, [pages, pageSize]);
  const start = offsets[pageIndex] ?? 0;
  const items = rows.slice(start, offsets[pageIndex + 1]);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState<string | null>(null);
  const [filter, setFilter] = useState<LogFilter>(EMPTY_LOG_FILTER);
  const [selected, setSelected] = useState<LogItem | null>(null);
  const [serverFilter, setServerFilter] = useState<LogQuery>({});
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [reloading, setReloading] = useState<"filter" | "refresh" | null>(null);
  const [reloadError, setReloadError] = useState<string | null>(null);

  // Danh sách tài khoản cho ô lọc; lỗi thì ô lọc chỉ còn "Tất cả tài khoản".
  useEffect(() => {
    let alive = true;
    api
      .listUsers()
      .then((list) => alive && setUsers(list.items))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  const busy = reloading !== null || loadingMore;

  const loadFirstPage = async (filter?: LogQuery) => {
    if (busy) return;
    setReloading(filter ? "filter" : "refresh");
    const query = filter ?? serverFilter;
    setMoreError(null);
    setReloadError(null);
    try {
      const page = await api.getLogs(null, query);
      setServerFilter(query);
      setPages([page]);
      setPageIndex(0);
    } catch (error) {
      setReloadError(describeAdminError(error));
    } finally {
      setReloading(null);
    }
  };

  const summary = useMemo(() => summarizeLogs(rows), [rows]);
  const visible = filterLogs(items, filter);

  const navigate = async (target: number) => {
    if (busy) return;
    setMoreError(null);
    if (target < offsets.length) {
      setPageIndex(target);
      return;
    }
    if (nextCursor === null) return;
    setLoadingMore(true);
    try {
      const page = await api.getLogs(nextCursor, serverFilter);
      setPages((prev) => [...prev, page]);
      if (page.items.length) setPageIndex(target);
    } catch (error) {
      setMoreError(describeAdminError(error));
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <>
      <LogServerFilters
        value={serverFilter}
        users={users}
        busy={busy}
        onApply={loadFirstPage}
        trailing={
          <Button size="sm" variant="secondary" disabled={busy}
            aria-busy={reloading === "refresh"} onClick={() => loadFirstPage()}>
            <RefreshCw aria-hidden="true" className={reloading === "refresh" ? "size-4 motion-safe:animate-spin" : "size-4"} />
            {reloading === "refresh" ? "Đang tải…" : "Tải lại"}
          </Button>
        }
      />
      {reloadError && (
        <Alert tone="danger" title="Không tải được nhật ký">
          {reloadError}
        </Alert>
      )}
      <LogSummaryCards summary={summary} />
      <LogFilters filter={filter} onChange={setFilter} shown={visible.length} loaded={items.length} />

      {items.length === 0 ? (
        <p className="rounded-lg border border-dashed border-zinc-300 px-4 py-8 text-center text-sm text-zinc-600 dark:border-zinc-700 dark:text-zinc-400">
          {serverFilter.from || serverFilter.to || serverFilter.user_id
            ? "Không có lượt hỏi nào trong khoảng ngày hoặc tài khoản đã chọn."
            : "Chưa có lượt hỏi nào."}
        </p>
      ) : visible.length === 0 ? (
        <p className="rounded-lg border border-dashed border-zinc-300 px-4 py-8 text-center text-sm text-zinc-600 dark:border-zinc-700 dark:text-zinc-400">
          Không có dòng nào khớp bộ lọc trên trang này.
        </p>
      ) : (
        <LogTable items={visible} onView={setSelected} />
      )}

      {moreError && (
        <Alert tone="danger" title="Không tải được trang sau">
          <div className="flex flex-wrap items-center gap-3">
            <span>{moreError}</span>
            <Button size="sm" variant="secondary" onClick={() => navigate(offsets.length)} disabled={busy}>
              Thử lại
            </Button>
          </div>
        </Alert>
      )}

      {items.length > 0 && (
        <LogPagination
          index={pageIndex} count={offsets.length} size={pageSize}
          start={start} end={start + items.length} loaded={rows.length}
          hasMore={nextCursor !== null} busy={busy} loading={loadingMore}
          onNavigate={navigate}
          onResize={(size) => {
            setMoreError(null);
            setPageSize(size);
            setPageIndex(0);
          }}
        />
      )}

      {selected && <LogDetailDialog item={selected} onClose={() => setSelected(null)} />}
    </>
  );
}
