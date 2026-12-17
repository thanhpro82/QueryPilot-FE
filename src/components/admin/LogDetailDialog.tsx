"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { STATUS_TONE } from "@/components/ui/status";
import { formatUtc, roleLabelVi, STATUS_LABEL_VI } from "@/lib/admin-ui";
import { EMPTY_DISPLAY, formatBytes, formatDateTime } from "@/lib/format";
import type { LogItem } from "@/types/api";
import { QueryStepMetrics } from "./QueryStepMetrics";
import { ErrorCodeLabel, UserId } from "./LogTable";

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-3">
      <dt className="shrink-0 text-xs font-medium text-zinc-500 sm:w-40 sm:text-sm dark:text-zinc-400">{label}</dt>
      <dd className="min-w-0 break-words text-sm">{children}</dd>
    </div>
  );
}

const dash = <span className="text-zinc-400">{EMPTY_DISPLAY}</span>;

/** Chi tiết một dòng nhật ký: SQL đầy đủ (Luồng 5 – xem chi tiết SQL). */
export function LogDetailDialog({ item, onClose }: { item: LogItem; onClose: () => void }) {
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    dialogRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
      <div className="absolute inset-0 bg-black/40" aria-hidden onClick={onClose} />
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="log-detail-title"
        className="relative flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-lg outline-none bg-white shadow-xl sm:rounded-lg dark:bg-zinc-950"
      >
        <div className="flex items-center justify-between gap-2 border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
          <h2 id="log-detail-title" className="text-base font-semibold">
            Chi tiết lượt hỏi
          </h2>
          <Button size="sm" variant="ghost" onClick={onClose}>
            Đóng
          </Button>
        </div>
        <div className="overflow-y-auto px-4 py-3">
          <dl className="flex flex-col gap-2">
            <Field label="Thời điểm">
              {formatDateTime(item.created_at)}
              <span className="ml-2 text-xs text-zinc-500">({formatUtc(item.created_at)})</span>
            </Field>
            <Field label="Người hỏi">
              <UserId id={item.user_id} email={item.user_email} />
            </Field>
            <Field label="Vai trò">{roleLabelVi(item.role)}</Field>
            <Field label="Câu hỏi">{item.question || dash}</Field>
            <Field label="Trạng thái">
              <Badge tone={STATUS_TONE[item.status] ?? "neutral"}>{STATUS_LABEL_VI[item.status] ?? item.status}</Badge>
            </Field>
            <Field label="Lỗi">
              <ErrorCodeLabel code={item.error_code} />
            </Field>
            <Field label="Phiên bản SQL">{item.version ?? dash}</Field>
            <Field label="Dung lượng ước tính">
              {item.estimated_bytes === null ? dash : formatBytes(item.estimated_bytes)}
            </Field>
            <Field label="Dung lượng thực tế">
              {item.processed_bytes === null ? dash : formatBytes(item.processed_bytes)}
            </Field>
            <Field label="Người duyệt">
              <UserId id={item.approved_by} email={item.approved_by_email} />
            </Field>
            <Field label="Mã lượt hỏi">
              <code className="text-xs">{item.query_id}</code>
            </Field>
            <Field label="Mã hội thoại">
              <code className="text-xs">{item.conversation_id}</code>
            </Field>
            <Field label="Mã job">{item.job_id ? <code className="text-xs">{item.job_id}</code> : dash}</Field>
          </dl>
          <QueryStepMetrics steps={item.step_metrics} />
          <div className="mt-3 flex flex-col gap-1">
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">SQL (đã lọc thông tin nhạy cảm)</p>
            {item.sql ? (
              <pre className="max-h-72 overflow-auto rounded-md bg-zinc-900 p-3 text-xs text-zinc-100">
                <code>{item.sql}</code>
              </pre>
            ) : (
              <p className="text-sm text-zinc-500">Chưa sinh SQL cho lượt này.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
