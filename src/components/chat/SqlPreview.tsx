"use client";

import { Check, ChevronDown, ChevronUp, Copy } from "lucide-react";
import { useId, useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { formatMiB } from "@/lib/format";
import { highlightSql } from "./sql-highlight";

/** Số dòng hiện khi thu gọn. Câu SQL ngắn hơn thì không có nút Thu gọn/Mở rộng. */
const COLLAPSED_LINES = 6;

interface SqlCardProps {
  sql: string;
  version?: number;
  estimatedBytes?: number;
  /** Thẻ duyệt: mở sẵn để người dùng đọc trước khi xác nhận. */
  defaultExpanded?: boolean;
}

/**
 * Thẻ SQL (US-10 AC2, thẻ duyệt US-11): đầu thẻ "SQL · BigQuery · phiên bản N · X MiB", nút Sao chép và
 * Thu gọn/Mở rộng; tô màu từ khóa; tự xuống dòng, không cuộn ngang/dọc riêng. Mặc định thu gọn (US-10 AC2).
 */
export function SqlCard({ sql, version, estimatedBytes, defaultExpanded = false }: SqlCardProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [copy, setCopy] = useState<"idle" | "done" | "error">("idle");
  const id = useId();
  const lines = sql.split("\n").length;
  const collapsible = lines > COLLAPSED_LINES;
  const collapsed = collapsible && !expanded;
  const highlighted = useMemo(() => highlightSql(sql), [sql]);

  async function copySql() {
    try {
      await navigator.clipboard.writeText(sql);
      setCopy("done");
    } catch {
      setCopy("error");
    }
    window.setTimeout(() => setCopy("idle"), 2000);
  }

  const meta = ["SQL", "BigQuery"];
  if (version !== undefined) meta.push(`phiên bản ${version}`);
  if (estimatedBytes !== undefined) meta.push(formatMiB(estimatedBytes));

  return (
    <div className="min-w-0 overflow-hidden rounded-lg border border-line bg-surface-2">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2">
        <p className="text-xs font-medium text-muted">{meta.join(" · ")}</p>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="secondary" onClick={() => void copySql()}>
            {copy === "done" ? <Check aria-hidden className="h-4 w-4" /> : <Copy aria-hidden className="h-4 w-4" />}
            {copy === "done" ? "Đã chép" : copy === "error" ? "Không chép được" : "Sao chép"}
          </Button>
          {collapsible && (
            <Button
              size="sm"
              variant="secondary"
              aria-expanded={expanded}
              aria-controls={id}
              onClick={() => setExpanded((v) => !v)}
            >
              {expanded ? <ChevronUp aria-hidden className="h-4 w-4" /> : <ChevronDown aria-hidden className="h-4 w-4" />}
              {expanded ? "Thu gọn" : "Mở rộng"}
            </Button>
          )}
        </div>
        <span className="sr-only" aria-live="polite">
          {copy === "done" ? "Đã chép câu SQL" : copy === "error" ? "Không chép được câu SQL" : ""}
        </span>
      </div>
      <div className="relative">
        <pre
          id={id}
          className={`whitespace-pre-wrap break-words px-4 py-3 font-mono text-[0.9375rem] leading-6 text-ink ${
            collapsed ? "max-h-[9.75rem] overflow-hidden" : ""
          }`}
        >
          <code>{highlighted}</code>
        </pre>
        {collapsed && (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-surface-2 to-transparent"
          />
        )}
      </div>
    </div>
  );
}
