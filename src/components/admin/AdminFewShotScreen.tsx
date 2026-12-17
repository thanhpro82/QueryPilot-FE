"use client";

import { Check, RefreshCw, X } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { SqlCard } from "@/components/chat/SqlPreview";
import { Alert } from "@/components/ui/Alert";
import { Badge, type BadgeTone } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Spinner } from "@/components/ui/Spinner";
import { api, isApiError } from "@/lib/api";
import { describeAdminError } from "@/lib/admin-ui";
import { formatCell, getColumnKind, getColumnLabel } from "@/lib/columns";
import { EMPTY_DISPLAY, formatDateTime } from "@/lib/format";
import type { FewShotItem, FewShotListStatus, FewShotPage, FewShotSource, FewShotStatus } from "@/types/api";
import { Switch } from "./Switch";

const TABS: { status: FewShotListStatus; label: string; empty: string }[] = [
  { status: "pending", label: "Chờ duyệt", empty: "Không có mẫu nào đang chờ duyệt." },
  { status: "approved", label: "Đang dùng", empty: "Chưa có mẫu nào đang được AI dùng." },
  { status: "disabled", label: "Đã tắt", empty: "Không có mẫu nào đang tắt." },
];

const SOURCE_LABEL: Record<FewShotSource, string> = {
  feedback: "Từ lượt 👍",
  curated: "Mẫu soạn sẵn",
  admin: "Admin thêm (dữ liệu cũ)",
};

const STATUS_BADGE: Record<FewShotStatus, { label: string; tone: BadgeTone }> = {
  pending: { label: "Chờ duyệt", tone: "warning" },
  approved: { label: "Đang dùng", tone: "success" },
  rejected: { label: "Đã từ chối", tone: "danger" },
  disabled: { label: "Đã tắt", tone: "neutral" },
};

const TH = "whitespace-nowrap border-b border-line px-3 py-1.5 text-left text-xs font-semibold";
const TD = "border-b border-line px-3 py-1.5 text-sm";

type TabData = { items: FewShotItem[]; nextCursor: string | null };
type Notice = { tone: "success" | "warning" | "danger"; text: string };

/** Độ giống cosine → "0,89". Chỉ để tham khảo (api_spec). */
function formatScore(score: number): string {
  return score.toLocaleString("vi-VN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** Rút gọn câu hỏi cho thông báo. */
function shorten(text: string, max = 60): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

/**
 * Màn Duyệt mẫu AI (FE #16, BE #60). Lượt 👍 chỉ tạo mẫu chờ duyệt; mẫu chỉ vào RAG khi Admin bấm Duyệt.
 * - Chờ duyệt: Duyệt (BE tạo vector Qwen) hoặc Từ chối (không khôi phục được, nên hỏi xác nhận).
 * - Đang dùng / Đã tắt: công tắc tắt/bật lại 1 chạm; mẫu vẫn ở chỗ cũ để gạt lại ngay nếu nhầm.
 * - 409 REVIEW_CONFLICT (người khác vừa xử lý) → báo và tải lại tab hiện tại.
 */
export function AdminFewShotScreen({ initial }: { initial: FewShotPage }) {
  const [tab, setTab] = useState<FewShotListStatus>("pending");
  const [data, setData] = useState<Partial<Record<FewShotListStatus, TabData>>>({
    pending: { items: initial.items, nextCursor: initial.next_cursor },
  });
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmRejectId, setConfirmRejectId] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  // Khóa đồng bộ: chặn bấm đúp trước khi React kịp render trạng thái busy.
  const inFlight = useRef(false);

  // Số thứ tự yêu cầu theo từng tab: phản hồi GET không phải mới nhất (hoặc bắt đầu trước một thao tác lưu) bị bỏ.
  const seq = useRef<Partial<Record<FewShotListStatus, number>>>({});

  /** Trả về true nếu tải thành công và còn là yêu cầu mới nhất. */
  const load = useCallback(async (status: FewShotListStatus, cursor: string | null = null): Promise<boolean> => {
    const id = (seq.current[status] = (seq.current[status] ?? 0) + 1);
    setLoading(true);
    setLoadError(null);
    try {
      const page = await api.listFewShot(status, cursor);
      if (seq.current[status] !== id) return false;
      setData((prev) => ({
        ...prev,
        [status]: {
          items: cursor ? [...(prev[status]?.items ?? []), ...page.items] : page.items,
          nextCursor: page.next_cursor,
        },
      }));
      return true;
    } catch (error) {
      if (seq.current[status] === id) setLoadError(describeAdminError(error));
      return false;
    } finally {
      if (seq.current[status] === id) setLoading(false);
    }
  }, []);

  /** Hủy mọi GET đang bay để chúng không ghi đè trạng thái sau khi lưu. */
  function invalidatePendingLoads() {
    for (const status of ["pending", "approved", "disabled"] as const) {
      seq.current[status] = (seq.current[status] ?? 0) + 1;
    }
    setLoading(false);
  }

  function switchTab(status: FewShotListStatus) {
    if (status === tab) return;
    setTab(status);
    setNotice(null);
    setConfirmRejectId(null);
    // Luôn tải lại khi đổi tab: mẫu vừa duyệt/tắt ở tab khác cần hiện đúng chỗ mới.
    void load(status);
  }

  function replaceItem(updated: FewShotItem) {
    setData((prev) => {
      const current = prev[tab];
      if (!current) return prev;
      return { ...prev, [tab]: { ...current, items: current.items.map((x) => (x.id === updated.id ? updated : x)) } };
    });
  }

  function removeItem(id: string) {
    setData((prev) => {
      const current = prev[tab];
      if (!current) return prev;
      return { ...prev, [tab]: { ...current, items: current.items.filter((x) => x.id !== id) } };
    });
  }

  async function run(item: FewShotItem, action: () => Promise<FewShotItem>, onDone: (updated: FewShotItem) => void) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusyId(item.id);
    setNotice(null);
    invalidatePendingLoads();
    try {
      onDone(await action());
      void load(tab); // đồng bộ lại với BE sau khi lưu
    } catch (error) {
      if (isApiError(error) && error.status === 409) {
        const reloaded = await load(tab);
        setNotice({
          tone: "warning",
          text: reloaded ? `${error.message} Danh sách đã được tải lại.` : `${error.message} Chưa tải lại được danh sách, hãy thử lại.`,
        });
      } else {
        setNotice({ tone: "danger", text: describeAdminError(error) });
      }
    } finally {
      inFlight.current = false;
      setBusyId(null);
      setConfirmRejectId(null);
    }
  }

  function approve(item: FewShotItem) {
    void run(item, () => api.approveFewShot(item.id), () => {
      removeItem(item.id);
      setNotice({
        tone: "success",
        text: `Đã duyệt "${shorten(item.question_vi)}". Mẫu đã bật; AI có thể dùng cho câu hỏi phù hợp (xem ở tab Đang dùng).`,
      });
    });
  }

  function reject(item: FewShotItem) {
    void run(item, () => api.rejectFewShot(item.id), () => {
      removeItem(item.id);
      setNotice({ tone: "success", text: `Đã từ chối "${shorten(item.question_vi)}". Mẫu này không được đưa vào AI.` });
    });
  }

  function toggle(item: FewShotItem) {
    const enable = item.status !== "approved";
    void run(item, () => api.setFewShotVerified(item.id, enable), (updated) => {
      replaceItem(updated);
      setNotice({
        tone: "success",
        text: enable
          ? `Đã bật lại "${shorten(item.question_vi)}". Mẫu đã bật; AI có thể dùng cho câu hỏi phù hợp.`
          : `Đã tắt "${shorten(item.question_vi)}". AI ngừng dùng mẫu này; gạt lại công tắc nếu tắt nhầm.`,
      });
    });
  }

  const current = data[tab];
  const tabInfo = TABS.find((t) => t.status === tab)!;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="Lọc mẫu theo trạng thái" className="flex flex-wrap gap-1.5">
          {TABS.map((t) => (
            <button
              key={t.status}
              type="button"
              role="tab"
              aria-selected={tab === t.status}
              onClick={() => switchTab(t.status)}
              className={`min-h-10 rounded-md px-4 text-sm font-medium transition-colors ${
                tab === t.status ? "bg-accent text-on-accent" : "border border-line bg-surface text-ink hover:bg-surface-2"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <Button size="sm" variant="secondary" disabled={loading} onClick={() => void load(tab)}>
          <RefreshCw aria-hidden className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Tải lại
        </Button>
      </div>

      {notice && (
        <Alert tone={notice.tone}>
          <span>{notice.text}</span>
        </Alert>
      )}

      {loadError && (
        <Alert tone="danger" title="Không tải được danh sách mẫu">
          <div className="flex flex-wrap items-center gap-3">
            <span>{loadError}</span>
            <Button size="sm" variant="secondary" onClick={() => void load(tab)}>
              Thử lại
            </Button>
          </div>
        </Alert>
      )}

      {loading && !current?.items.length && (
        <div className="flex items-center gap-2 text-sm text-muted">
          <Spinner /> Đang tải danh sách mẫu…
        </div>
      )}

      {current && current.items.length === 0 && !loading && !loadError && (
        <Card className="text-sm text-muted">{tabInfo.empty}</Card>
      )}

      {current?.items.map((item) => (
        <FewShotCard
          key={item.id}
          item={item}
          busy={busyId === item.id}
          locked={busyId !== null}
          confirmingReject={confirmRejectId === item.id}
          onApprove={() => approve(item)}
          onAskReject={() => setConfirmRejectId(item.id)}
          onCancelReject={() => setConfirmRejectId(null)}
          onReject={() => reject(item)}
          onToggle={() => toggle(item)}
        />
      ))}

      {current?.nextCursor && (
        <div className="flex justify-center">
          <Button variant="secondary" disabled={loading} onClick={() => void load(tab, current.nextCursor)}>
            {loading ? <Spinner /> : null}
            Xem thêm
          </Button>
        </div>
      )}
    </div>
  );
}

interface FewShotCardProps {
  item: FewShotItem;
  /** Đang gửi thao tác của chính mẫu này. */
  busy: boolean;
  /** Có thao tác khác đang chạy: khóa mọi nút. */
  locked: boolean;
  confirmingReject: boolean;
  onApprove: () => void;
  onAskReject: () => void;
  onCancelReject: () => void;
  onReject: () => void;
  onToggle: () => void;
}

function FewShotCard({
  item,
  busy,
  locked,
  confirmingReject,
  onApprove,
  onAskReject,
  onCancelReject,
  onReject,
  onToggle,
}: FewShotCardProps) {
  // Tiêu đề là câu AI sẽ học (question_vi, câu được tạo vector). original_question chỉ là lượt cuối người dùng gõ:
  // ở luồng hỏi lại nó có thể chỉ là "Năm nay", đứng một mình không đủ nghĩa nên để ở dòng phụ.
  const typed = item.original_question?.trim() ?? "";
  const showTyped = typed !== "" && typed !== item.question_vi.trim();
  const status = STATUS_BADGE[item.status];

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={status.tone}>{status.label}</Badge>
            <Badge tone="neutral">{SOURCE_LABEL[item.source] ?? item.source}</Badge>
            {item.feedback_withdrawn && <Badge tone="warning">Người gửi đã rút lượt 👍</Badge>}
          </div>
          <p className="text-xs font-medium text-muted">Câu AI sẽ học</p>
          <h2 className="break-words text-base font-semibold text-ink">{item.question_vi}</h2>
          {showTyped && (
            <p className="text-sm text-muted">
              Người dùng gõ (lượt cuối): <span className="text-ink">“{typed}”</span>
            </p>
          )}
          <p className="text-xs text-muted">
            Người gửi: {item.created_by_email ?? EMPTY_DISPLAY} · Cập nhật: {formatDateTime(item.updated_at)}
          </p>
        </div>

        {item.status === "pending" ? (
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {confirmingReject ? (
              <>
                <span className="text-sm text-ink">Từ chối mẫu này? Không khôi phục được.</span>
                <Button size="sm" variant="danger" disabled={locked} onClick={onReject}>
                  {busy ? <Spinner /> : <X aria-hidden className="h-4 w-4" />}
                  Xác nhận từ chối
                </Button>
                <Button size="sm" variant="secondary" disabled={locked} onClick={onCancelReject}>
                  Giữ lại
                </Button>
              </>
            ) : (
              <>
                <Button size="sm" disabled={locked} onClick={onApprove}>
                  {busy ? <Spinner /> : <Check aria-hidden className="h-4 w-4" />}
                  {busy ? "Đang duyệt…" : "Duyệt"}
                </Button>
                <Button size="sm" variant="danger" disabled={locked} onClick={onAskReject}>
                  <X aria-hidden className="h-4 w-4" />
                  Từ chối
                </Button>
              </>
            )}
          </div>
        ) : (
          <div className="flex shrink-0 items-center gap-2">
            {busy && <Spinner />}
            <span className="text-sm text-ink">{item.status === "approved" ? "AI đang dùng" : "AI không dùng"}</span>
            <Switch
              checked={item.status === "approved"}
              disabled={locked}
              onChange={onToggle}
              label={`AI dùng mẫu "${item.question_vi}"`}
            />
          </div>
        )}
      </div>

      {item.similar_example && (
        <p className="rounded-md bg-surface-2 px-3 py-2 text-sm text-ink">
          Mẫu gần giống đang có: “{item.similar_example.question_vi}” · độ giống {formatScore(item.similar_example.score)}
          <span className="text-muted"> (chỉ để tham khảo, gần 1 là rất giống)</span>
        </p>
      )}

      <SqlCard sql={item.sql_query} />

      <SampleRows rows={item.sample_rows} />
    </Card>
  );
}

/** Tối đa 3 dòng kết quả mẫu (BE đã lọc cột nhạy cảm), nhãn cột tiếng Việt như bảng kết quả. */
function SampleRows({ rows }: { rows: FewShotItem["sample_rows"] }) {
  if (rows.length === 0) return <p className="text-xs text-muted">Không có dòng kết quả mẫu.</p>;
  const columns = Array.from(new Set(rows.flatMap((row) => Object.keys(row))));
  const kinds = columns.map((c) => getColumnKind(c, rows));
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-xs font-medium text-muted">Kết quả mẫu ({rows.length} dòng đầu)</p>
      <div className="overflow-x-auto rounded-md border border-line">
        <table className="min-w-full border-collapse">
          <thead className="bg-surface-2">
            <tr>
              {columns.map((c) => (
                <th key={c} scope="col" className={TH} title={c}>
                  {getColumnLabel(c)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={i}>
                {columns.map((c, j) => (
                  <td key={c} className={`${TD} tabular-nums`}>
                    {formatCell(row[c], kinds[j])}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
