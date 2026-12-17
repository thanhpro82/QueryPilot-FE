"use client";

import { Pencil, Play, X } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import type { TurnAction } from "@/hooks/useConversation";
import { SQL_B_REVISED } from "@/lib/api/mock/scenarios";
import { useAuth } from "@/lib/auth/auth-context";
import { isMockMode } from "@/lib/config";
import { formatBytes, formatMiB } from "@/lib/format";
import { APPROVAL_HINT, APPROVAL_REASON, APPROVAL_TITLE } from "@/lib/turn-ui";
import type { PreviewSnapshot } from "@/types/api";
import { SqlCard } from "./SqlPreview";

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

const MIB = 1024 * 1024;
/** Ngưỡng MẶC ĐỊNH (safety_and_hitl): < 50 MiB tự chạy, 50–200 MiB cần duyệt, > 200 MiB bị chặn.
 * KT-13: snapshot chưa trả ngưỡng thật của lượt (Admin đổi được) → thanh đo ghi rõ "ngưỡng mặc định". */
const APPROVE_MIB = 50;
const LIMIT_MIB = 200;
const SCALE_MIB = 250;

/** Thanh đo chi phí 0 – 50 – 200 MiB với vạch số ước tính và nhãn vùng (chỉ trình bày). */
function CostMeter({ bytes }: { bytes: number }) {
  const mib = bytes / MIB;
  const pos = (v: number) => `${Math.min(100, Math.max(0, (v / SCALE_MIB) * 100))}%`;
  const zone = mib < APPROVE_MIB ? "Tự chạy" : mib <= LIMIT_MIB ? "Cần duyệt" : "Vượt ngưỡng";
  const markerLeft = pos(mib);
  return (
    <figure className="flex flex-col gap-2">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
        <span>
          Ước tính quét <span className="font-semibold">{formatMiB(bytes)}</span>
          <span className="text-muted"> · vùng {zone}</span>
        </span>
        <span className="text-xs text-muted">Ngưỡng mặc định, Quản trị viên có thể đổi</span>
      </figcaption>
      <div
        role="img"
        aria-label={`Ước tính ${formatMiB(bytes)}, thuộc vùng ${zone}. Dưới ${APPROVE_MIB} MiB tự chạy, ${APPROVE_MIB}–${LIMIT_MIB} MiB cần duyệt, trên ${LIMIT_MIB} MiB vượt ngưỡng.`}
        className="relative pt-7"
      >
        <span
          aria-hidden
          className="absolute top-0 -translate-x-1/2 whitespace-nowrap rounded bg-ink px-1.5 py-0.5 font-mono text-xs text-surface"
          style={{ left: markerLeft }}
        >
          {formatMiB(bytes)}
        </span>
        <div aria-hidden className="flex h-3 overflow-hidden rounded-full border border-line-strong">
          <span className="h-full bg-surface-2" style={{ width: pos(APPROVE_MIB) }} />
          <span
            className="h-full bg-warning-soft"
            style={{ width: `calc(${pos(LIMIT_MIB)} - ${pos(APPROVE_MIB)})`, backgroundImage: "linear-gradient(0deg, var(--warning) 0 0)", backgroundSize: "100% 3px", backgroundRepeat: "no-repeat", backgroundPosition: "bottom" }}
          />
          <span className="h-full flex-1 bg-danger-soft" style={{ backgroundImage: "repeating-linear-gradient(135deg, var(--danger) 0 1.5px, transparent 1.5px 6px)", opacity: 0.6 }} />
        </div>
        <span
          aria-hidden
          className="absolute top-[1.375rem] h-5 w-0.5 -translate-x-1/2 rounded-full bg-ink"
          style={{ left: markerLeft }}
        />
        <div aria-hidden className="relative mt-1.5 h-10 text-xs text-muted">
          <span className="absolute left-0">0</span>
          <span className="absolute -translate-x-1/2" style={{ left: pos(APPROVE_MIB) }}>
            {APPROVE_MIB} MiB
          </span>
          <span className="absolute -translate-x-1/2" style={{ left: pos(LIMIT_MIB) }}>
            {LIMIT_MIB} MiB
          </span>
          <span className="absolute left-0 top-5">Tự chạy</span>
          <span className="absolute top-5 -translate-x-1/2" style={{ left: pos((APPROVE_MIB + LIMIT_MIB) / 2) }}>
            Cần duyệt
          </span>
          <span className="absolute right-0 top-5">Vượt ngưỡng</span>
        </div>
      </div>
    </figure>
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
  const { state } = useAuth();
  // FE #14 / BE US-13 AC5: chỉ Admin sửa SQL; Analyst gọi revise nhận 403 nên ẩn luôn nút.
  const canEditSql = state.status === "authenticated" && state.me.role === "admin";
  const [editing, setEditing] = useState(false);
  const [draftSql, setDraftSql] = useState(snapshot.sql);
  const busy = pending !== null;
  const locked = !interactive || busy || awaitingPreview;
  // FE #17 (E2E vòng 2: bấm đúp "Xác nhận chạy" gửi 4 POST /execute): khóa ngay trong lần bấm đầu,
  // không chờ `pending` vẽ lại nút. Mở lại khi request xong để lỗi (409, mạng) vẫn bấm lại được.
  const inFlight = useRef(false);

  async function once(action: () => Promise<unknown>) {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      await action();
    } finally {
      inFlight.current = false;
    }
  }

  function startEdit() {
    setDraftSql(snapshot.sql);
    setEditing(true);
  }

  async function submitRevise() {
    await once(async () => {
      if (await onRevise(draftSql)) setEditing(false);
    });
  }

  return (
    <div className="flex flex-col gap-5 text-sm text-ink">
      <div className="flex flex-col gap-1">
        <p className="text-base font-semibold">{APPROVAL_TITLE}</p>
        <p className="text-muted">
          {APPROVAL_REASON} Dung lượng ước tính: {formatBytes(snapshot.estimated_bytes)}.
        </p>
      </div>

      <div className="rounded-lg border border-line bg-surface-2 px-4 py-3">
        <CostMeter bytes={snapshot.estimated_bytes} />
      </div>

      {editing && canEditSql ? (
        <div className="flex flex-col gap-2">
          <label htmlFor={`sql-${snapshot.query_id}`} className="text-sm font-medium">
            Sửa câu SQL (hệ thống sẽ kiểm tra lại và ước tính lại dung lượng)
          </label>
          <textarea
            id={`sql-${snapshot.query_id}`}
            rows={8}
            value={draftSql}
            onChange={(e) => setDraftSql(e.target.value)}
            disabled={busy}
            spellCheck={false}
            className="rounded-md border border-line-strong bg-surface p-4 font-mono text-[0.9375rem] leading-6 text-ink"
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
        <SqlCard sql={snapshot.sql} version={snapshot.version} estimatedBytes={snapshot.estimated_bytes} defaultExpanded />
      )}

      <p className="text-muted">{APPROVAL_HINT}</p>

      {interactive && !editing && (
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <Button
            disabled={locked}
            title={awaitingPreview ? "Đang chờ phiên bản SQL mới" : undefined}
            onClick={() => void once(onApprove)}
          >
            {pending === "approve" ? (
              <Busy label="Đang gửi…" />
            ) : (
              <>
                <Play aria-hidden className="h-4 w-4" /> Xác nhận chạy
              </>
            )}
          </Button>
          {canEditSql && (
            <Button variant="secondary" disabled={locked} onClick={startEdit}>
              <Pencil aria-hidden className="h-4 w-4" /> Sửa SQL
            </Button>
          )}
          <Button variant="secondary" className="sm:ml-auto" disabled={locked} onClick={() => void once(onCancel)}>
            {pending === "cancel" ? (
              <Busy label="Đang hủy…" />
            ) : (
              <>
                <X aria-hidden className="h-4 w-4" /> Hủy
              </>
            )}
          </Button>
        </div>
      )}
      {awaitingPreview && (
        <p className="flex items-center gap-2 text-sm text-muted">
          <Spinner label="Đang chờ phiên bản SQL mới" /> Đang kiểm tra lại SQL đã sửa…
        </p>
      )}
    </div>
  );
}
