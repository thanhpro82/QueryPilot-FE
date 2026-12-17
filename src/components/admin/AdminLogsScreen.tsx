"use client";

import { useEffect, useMemo, useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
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
  const { items, next_cursor: nextCursor } = pages[pageIndex];
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState<string | null>(null);
  const [filter, setFilter] = useState<LogFilter>(EMPTY_LOG_FILTER);
  const [selected, setSelected] = useState<LogItem | null>(null);
  const [serverFilter, setServerFilter] = useState<LogQuery>({});
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [reloading, setReloading] = useState(false);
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

  const busy = reloading || loadingMore;

  const applyServerFilter = async (filter: LogQuery) => {
    if (busy) return;
    setReloading(true);
    setReloadError(null);
    try {
      const page = await api.getLogs(null, filter);
      setServerFilter(filter);
      setPages([page]);
      setPageIndex(0);
      setMoreError(null);
    } catch (error) {
      setReloadError(describeAdminError(error));
    } finally {
      setReloading(false);
    }
  };

  const summary = useMemo(() => summarizeLogs(pages.flatMap((page) => page.items)), [pages]);
  const visible = useMemo(() => filterLogs(items, filter), [items, filter]);

  const nextPage = async () => {
    if (busy || nextCursor === null) return;
    setMoreError(null);
    if (pageIndex + 1 < pages.length) {
      setPageIndex(pageIndex + 1);
      return;
    }
    setLoadingMore(true);
    try {
      const page = await api.getLogs(nextCursor, serverFilter);
      setPages((prev) => [...prev, page]);
      setPageIndex(pageIndex + 1);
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
        onApply={(f) => void applyServerFilter(f)}
        trailing={
          // Gọi lại trang đầu với bộ lọc ngày và tài khoản đang áp dụng; lỗi thì giữ dữ liệu đang hiển thị.
          <Button size="sm" variant="secondary" className="h-9" disabled={busy} onClick={() => void applyServerFilter(serverFilter)}>
            {reloading && <Spinner />}
            {reloading ? "Đang tải…" : "Tải lại"}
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
            <Button size="sm" variant="secondary" onClick={nextPage} disabled={busy}>
              Thử lại
            </Button>
          </div>
        </Alert>
      )}

      {items.length > 0 && (
        <nav aria-label="Phân trang nhật ký" className="flex flex-wrap items-center justify-center gap-3 py-2">
          <Button size="sm" variant="secondary" disabled={busy || pageIndex === 0} onClick={() => {
            setMoreError(null);
            setPageIndex(pageIndex - 1);
          }}>
            Trang trước
          </Button>
          <span aria-live="polite" className="text-sm tabular-nums">Trang {pageIndex + 1}</span>
          <Button size="sm" variant="secondary" onClick={nextPage} disabled={busy || nextCursor === null}>
            {loadingMore && <Spinner />}
            {loadingMore ? "Đang tải…" : "Trang sau"}
          </Button>
        </nav>
      )}

      {selected && <LogDetailDialog item={selected} onClose={() => setSelected(null)} />}
    </>
  );
}
