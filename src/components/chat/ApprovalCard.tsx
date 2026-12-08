"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import type { TurnAction } from "@/hooks/useConversation";
import { SQL_B_REVISED } from "@/lib/api/mock/scenarios";
import { isMockMode } from "@/lib/config";
import { formatBytes } from "@/lib/format";
import { APPROVAL_HINT, APPROVAL_REASON, APPROVAL_TITLE } from "@/lib/turn-ui";
import type { PreviewSnapshot } from "@/types/api";

interface ApprovalCardProps {
  snapshot: PreviewSnapshot;
  pending: TurnAction | null;
  /** US-13 AC4: đã gửi Sửa SQL, đang chờ preview mới → khóa Xác nhận chạy. */
  awaitingPreview: boolean;
  /** Chỉ lượt cuối được thao tác (quyết định B3 số 2). */
  interactive: boolean;
  onApprove: () => Promise<void>;
  onRevise: (sql: string) => Promise<boolean>;
  onCancel: () => Promise<void>;
}

function Busy({ label }: { label: string }) {
  return (
    <>
      <Spinner label={label} /> {label}
    </>
  );
}

/**
 * Thẻ duyệt HITL (US-11 → US-14, user_journey §5.1): SQL, dung lượng ước tính (MiB + byte), phiên bản,
 * gợi ý giảm dung lượng, 3 nút Xác nhận chạy · Sửa SQL · Hủy.
 * - Mọi nút khóa khi đang gửi (chống bấm 2 lần — US-12 AC3) và khi chờ preview mới (US-13 AC4).
 * - KT-13 ✅ (PR #7): P0 giữ gợi ý tĩnh; không ghi cứng ngưỡng/trần (50/200 MiB chỉ là mặc định, Admin đổi được);
 *   snapshot chưa có số này.
 */
export function ApprovalCard({
  snapshot,
  pending,
  awaitingPreview,
  interactive,
  onApprove,
  onRevise,
  onCancel,
}: ApprovalCardProps) {
  const [editing, setEditing] = useState(false);
  const [draftSql, setDraftSql] = useState(snapshot.sql);
  const busy = pending !== null;
  const locked = !interactive || busy || awaitingPreview;

  function startEdit() {
    setDraftSql(snapshot.sql);
    setEditing(true);
  }

  async function submitRevise() {
    if (await onRevise(draftSql)) setEditing(false);
  }

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-50">
      <div className="flex flex-wrap items-center gap-2">
        <span aria-hidden>⚠</span>
        <p className="font-semibold">{APPROVAL_TITLE}</p>
        <Badge tone="warning">Phiên bản SQL: {snapshot.version}</Badge>
      </div>

      <div className="flex flex-col gap-1">
        <p>
          Ước tính quét: <span className="font-semibold">{formatBytes(snapshot.estimated_bytes)}</span>
        </p>
        <p className="text-amber-900 dark:text-amber-100">{APPROVAL_REASON}</p>
      </div>

      {editing ? (
        <div className="flex flex-col gap-2">
          <label htmlFor={`sql-${snapshot.query_id}`} className="text-xs font-medium">
            Sửa câu SQL (hệ thống sẽ kiểm tra lại và ước tính lại dung lượng)
          </label>
          <textarea
            id={`sql-${snapshot.query_id}`}
            rows={8}
            value={draftSql}
            onChange={(e) => setDraftSql(e.target.value)}
            disabled={busy}
            spellCheck={false}
            className="rounded-md border border-amber-300 bg-white p-3 font-mono text-xs leading-relaxed text-zinc-900 outline-none focus:ring-2 focus:ring-amber-300 dark:border-amber-800 dark:bg-zinc-900 dark:text-zinc-100"
          />
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            <Button disabled={busy || draftSql.trim() === ""} onClick={() => void submitRevise()}>
              {pending === "revise" ? <Busy label="Đang gửi…" /> : "Gửi SQL đã sửa"}
            </Button>
            <Button variant="secondary" disabled={busy} onClick={() => setEditing(false)}>
              Bỏ sửa
            </Button>
            {isMockMode && (
              <Button variant="ghost" disabled={busy} onClick={() => setDraftSql(SQL_B_REVISED)}>
                Điền SQL mẫu đã lọc (mock)
              </Button>
            )}
          </div>
        </div>
      ) : (
        <pre className="max-h-64 overflow-auto rounded-md bg-zinc-900 p-3 font-mono text-xs leading-relaxed text-zinc-100">
          <code>{snapshot.sql}</code>
        </pre>
      )}

      <p>💡 {APPROVAL_HINT}</p>

      {interactive && !editing && (
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <Button
            disabled={locked}
            title={awaitingPreview ? "Đang chờ phiên bản SQL mới" : undefined}
            onClick={() => void onApprove()}
          >
            {pending === "approve" ? <Busy label="Đang gửi…" /> : "Xác nhận chạy →"}
          </Button>
          <Button variant="secondary" disabled={locked} onClick={startEdit}>
            Sửa SQL
          </Button>
          <Button variant="danger" disabled={locked} onClick={() => void onCancel()}>
            {pending === "cancel" ? <Busy label="Đang hủy…" /> : "Hủy"}
          </Button>
        </div>
      )}
      {awaitingPreview && (
        <p className="flex items-center gap-2 text-xs">
          <Spinner label="Đang chờ phiên bản SQL mới" /> Đang kiểm tra lại SQL đã sửa…
        </p>
      )}
    </div>
  );
}
