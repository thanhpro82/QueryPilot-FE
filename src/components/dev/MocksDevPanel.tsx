"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { api, isApiError } from "@/lib/api";
import { resetMockStore } from "@/lib/api/mock";
import {
  getMockUser,
  getNextMockError,
  MOCK_HTTP_ERRORS,
  MOCK_USERS,
  setMockUser,
  setNextMockError,
  subscribeMockControl,
} from "@/lib/api/mock/control";
import { MOCK_SCENARIOS, SQL_B_REVISED, type MockScenario } from "@/lib/api/mock/scenarios";
import { formatCell, getColumnKind, getColumnLabel, isNumericKind } from "@/lib/columns";
import { formatBytes, formatPct, formatUSD } from "@/lib/format";
import type { CompletedSnapshot, PreviewSnapshot, Snapshot } from "@/types/api";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Spinner } from "@/components/ui/Spinner";
import { STATUS_TONE } from "@/components/ui/status";

/** KT-01: chip cố định theo user_journey.md §4.2 (api_spec chưa có danh sách gợi ý). */
const CLARIFICATION_CHIPS = ["Theo quốc gia – năm nay", "Theo kho – năm nay", "Theo quốc gia – quý này"];

interface TimelineEntry {
  ms: number;
  label: string;
  tone: "status" | "action" | "error";
}

interface RunState {
  running: boolean;
  timeline: TimelineEntry[];
  snapshot: Snapshot | null;
  error: string | null;
}

const EMPTY_RUN: RunState = { running: false, timeline: [], snapshot: null, error: null };

function describeError(error: unknown): string {
  if (isApiError(error)) {
    const retry = error.retryAfter !== undefined ? ` · Retry-After ${error.retryAfter}s` : "";
    return `${error.status} ${error.code}: ${error.message}${retry}`;
  }
  return error instanceof Error ? error.message : String(error);
}

function snapshotLabel(s: Snapshot): string {
  switch (s.status) {
    case "ready":
    case "awaiting_approval":
      return `${s.status} · v${s.version} · ${formatBytes(s.estimated_bytes)}`;
    case "completed":
      return `completed · v${s.version} · ${s.result.rows.length} dòng · chart ${s.result.chart_spec?.type ?? "null"}`;
    case "blocked":
    case "failed":
      return `${s.status} · ${s.error.code}${s.estimated_bytes !== undefined ? ` · ${formatBytes(s.estimated_bytes)}` : ""}`;
    default:
      return s.status;
  }
}

export function MocksDevPanel() {
  const user = useSyncExternalStore(subscribeMockControl, getMockUser, getMockUser);
  const pendingError = useSyncExternalStore(subscribeMockControl, getNextMockError, getNextMockError);
  const [runs, setRuns] = useState<Record<string, RunState>>({});
  const [adminOutput, setAdminOutput] = useState<string>("");
  const controllers = useRef(new Map<string, AbortController>());
  const startedAt = useRef(new Map<string, number>());

  const update = (id: string, patch: (prev: RunState) => RunState) =>
    setRuns((all) => ({ ...all, [id]: patch(all[id] ?? EMPTY_RUN) }));

  /** Ghi timeline và snapshot cho một kịch bản; mốc thời gian tính từ lần bấm "Chạy". */
  function tracker(id: string) {
    const started = startedAt.current.get(id) ?? performance.now();
    const log = (label: string, tone: TimelineEntry["tone"] = "action") =>
      update(id, (prev) => ({
        ...prev,
        timeline: [...prev.timeline, { ms: Math.round(performance.now() - started), label, tone }],
      }));
    const onSnapshot = (snapshot: Snapshot) => {
      update(id, (prev) => ({ ...prev, snapshot }));
      log(snapshotLabel(snapshot), "status");
    };
    return { log, onSnapshot };
  }

  /**
   * Đi tiếp từ snapshot `last` giống luồng useQueryTurn (B3): ready → tự execute approved:false 1 lần;
   * awaiting_approval → làm thao tác dev của kịch bản (duyệt / sửa SQL / hủy); kết nối lại SSE sau mỗi thao tác.
   */
  async function drive(scenario: MockScenario, first: Snapshot | null, signal: AbortSignal) {
    const { log, onSnapshot } = tracker(scenario.id);
    let last = first;
    let autoExecuted = false;
    let devActionDone = false;
    while (last && !signal.aborted) {
      if (last.status === "ready" && !autoExecuted) {
        autoExecuted = true;
        log(`POST /query/execute {version: ${last.version}, approved: false}`);
        await api.execute({ query_id: last.query_id, version: last.version, approved: false });
      } else if (last.status === "awaiting_approval" && !devActionDone && scenario.devAction !== "none") {
        devActionDone = true;
        if (scenario.devAction === "approve") {
          log(`POST /query/execute {version: ${last.version}, approved: true}`);
          await api.execute({ query_id: last.query_id, version: last.version, approved: true });
        } else if (scenario.devAction === "revise") {
          log(`POST /query/${last.query_id}/revise {version: ${last.version}, sql: <lọc created_ym = 202509>}`);
          await api.revise(last.query_id, { version: last.version, sql: SQL_B_REVISED });
        } else {
          log(`POST /query/${last.query_id}/cancel {version: ${last.version}}`);
          onSnapshot(await api.cancel(last.query_id, { version: last.version }));
          return;
        }
      } else {
        return;
      }
      // api_spec: kết nối lại SSE sau execute/revise.
      last = await api.subscribe(last.query_id, onSnapshot, signal);
    }
  }

  /** Bọc một thao tác: bật cờ running, bắt lỗi ApiError và ghi vào timeline. */
  async function withRun(scenario: MockScenario, action: (signal: AbortSignal) => Promise<void>, fresh: boolean) {
    controllers.current.get(scenario.id)?.abort();
    const controller = new AbortController();
    controllers.current.set(scenario.id, controller);
    if (fresh) startedAt.current.set(scenario.id, performance.now());
    update(scenario.id, (prev) =>
      fresh ? { ...EMPTY_RUN, running: true } : { ...prev, running: true, error: null },
    );
    try {
      await action(controller.signal);
    } catch (error) {
      tracker(scenario.id).log(describeError(error), "error");
      update(scenario.id, (prev) => ({ ...prev, error: describeError(error) }));
    } finally {
      update(scenario.id, (prev) => ({ ...prev, running: false }));
    }
  }

  /** Bắt đầu kịch bản (hoặc gửi câu trả lời làm rõ cùng conversation_id). */
  function runScenario(scenario: MockScenario, question = scenario.question, conversationId?: string) {
    return withRun(
      scenario,
      async (signal) => {
        const { log, onSnapshot } = tracker(scenario.id);
        log(`POST /query/plan "${question}"${conversationId ? " (cùng conversation_id)" : ""}`);
        const planned = await api.plan({ question, conversation_id: conversationId });
        const first = await api.subscribe(planned.query_id, onSnapshot, signal);
        await drive(scenario, first, signal);
      },
      conversationId === undefined,
    );
  }

  /** Nút thủ công trên thẻ đang chờ duyệt (vd. thử EXPIRE: bấm sau khi hết hạn). */
  function approveNow(scenario: MockScenario, snapshot: PreviewSnapshot) {
    return withRun(
      scenario,
      async (signal) => {
        const { log, onSnapshot } = tracker(scenario.id);
        log(`POST /query/execute {version: ${snapshot.version}, approved: true}`);
        onSnapshot(await api.execute({ query_id: snapshot.query_id, version: snapshot.version, approved: true }));
        await api.subscribe(snapshot.query_id, onSnapshot, signal);
      },
      false,
    );
  }

  function refetch(scenario: MockScenario, queryId: string) {
    return withRun(
      scenario,
      async () => {
        const { log, onSnapshot } = tracker(scenario.id);
        log(`GET /query/${queryId}`);
        onSnapshot(await api.getQuery(queryId));
      },
      false,
    );
  }

  async function runAdmin(label: string, fn: () => Promise<unknown>) {
    try {
      const data = await fn();
      setAdminOutput(`${label}\n${JSON.stringify(data, null, 2)}`);
    } catch (error) {
      setAdminOutput(`${label}\n${describeError(error)}`);
    }
  }

  function reset() {
    for (const c of controllers.current.values()) c.abort();
    controllers.current.clear();
    resetMockStore();
    setRuns({});
    setAdminOutput("");
  }

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold">Bộ mock QueryPilot (trang dev tạm)</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Chế độ API: <strong>{api.mode}</strong>. Mỗi kịch bản chạy theo file 09 mục 4; snapshot cách nhau ~600 ms.
          Trang này chỉ có ở chế độ mock và sẽ bị bỏ khi màn hỏi đáp (B3) hoàn thành.
        </p>
      </header>

      <section className="grid gap-4 md:grid-cols-3">
        <Card className="flex flex-col gap-3">
          <h2 className="font-semibold">Người dùng mock</h2>
          <p className="text-sm">
            Hiện tại: <strong>{user ? `${user.email} (${user.role})` : "chưa đăng nhập"}</strong>
          </p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={() => setMockUser(MOCK_USERS.analyst)}>
              analyst@demo
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setMockUser(MOCK_USERS.admin)}>
              admin@demo
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setMockUser(null)}>
              Đăng xuất (→ 401)
            </Button>
          </div>
          <Button size="sm" variant="danger" onClick={reset}>
            Xóa state mock
          </Button>
        </Card>

        <Card className="flex flex-col gap-3">
          <h2 className="font-semibold">Lỗi HTTP cho lần gọi kế tiếp</h2>
          <div className="flex flex-wrap gap-2">
            {MOCK_HTTP_ERRORS.map((preset) => (
              <Button
                key={preset.key}
                size="sm"
                variant={pendingError?.key === preset.key ? "primary" : "secondary"}
                onClick={() => setNextMockError(pendingError?.key === preset.key ? null : preset)}
              >
                {preset.label}
              </Button>
            ))}
          </div>
          <p className="text-xs text-zinc-500">
            Đang đặt: {pendingError ? pendingError.label : "không"} (áp cho đúng 1 lần gọi API kế tiếp)
          </p>
        </Card>

        <Card className="flex flex-col gap-2 text-sm">
          <h2 className="font-semibold">Kiểm tra định dạng (plan 1.5)</h2>
          <p>
            formatUSD(&quot;12345.678&quot;) → <code>{formatUSD("12345.678")}</code>
          </p>
          <p>
            formatPct(12.34) (cột _pct) → <code>{formatPct(12.34)}</code>
          </p>
          <p>
            formatBytes(&quot;133245462&quot;) → <code>{formatBytes("133245462")}</code>
          </p>
        </Card>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Kịch bản hỏi đáp</h2>
        <div className="grid gap-4 lg:grid-cols-2">
          {MOCK_SCENARIOS.map((scenario) => {
            const run = runs[scenario.id] ?? EMPTY_RUN;
            const snapshot = run.snapshot;
            return (
              <Card key={scenario.id} className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge tone="info">{scenario.id}</Badge>
                    <span className="font-medium">{scenario.title}</span>
                  </div>
                  <Button size="sm" onClick={() => void runScenario(scenario)} disabled={run.running}>
                    {run.running && <Spinner label="Đang chạy" />}
                    {run.running ? "Đang chạy" : "Chạy"}
                  </Button>
                </div>
                <p className="text-sm">“{scenario.question}”</p>
                <p className="text-xs text-zinc-500">Mong đợi: {scenario.expected}</p>

                {run.timeline.length > 0 && (
                  <ol className="flex flex-col gap-1 border-l-2 border-zinc-200 pl-3 text-xs dark:border-zinc-700">
                    {run.timeline.map((entry, i) => (
                      <li
                        key={i}
                        className={
                          entry.tone === "error"
                            ? "text-red-700 dark:text-red-300"
                            : entry.tone === "action"
                              ? "text-zinc-500"
                              : ""
                        }
                      >
                        <span className="font-mono tabular-nums">{String(entry.ms).padStart(5, " ")} ms</span> ·{" "}
                        {entry.label}
                      </li>
                    ))}
                  </ol>
                )}

                {snapshot && (
                  <div className="flex flex-col gap-2">
                    <div>
                      Trạng thái cuối: <Badge tone={STATUS_TONE[snapshot.status]}>{snapshot.status}</Badge>
                    </div>
                    {snapshot.status === "clarification" && (
                      <div className="flex flex-col gap-2">
                        <p className="text-sm">{snapshot.clarification_question}</p>
                        <div className="flex flex-wrap gap-2">
                          {CLARIFICATION_CHIPS.map((chip) => (
                            <Button
                              key={chip}
                              size="sm"
                              variant="secondary"
                              disabled={run.running}
                              onClick={() => void runScenario(scenario, chip, snapshot.conversation_id)}
                            >
                              {chip}
                            </Button>
                          ))}
                        </div>
                      </div>
                    )}
                    {snapshot.status === "awaiting_approval" && (
                      <div className="flex flex-wrap gap-2">
                        <Button size="sm" disabled={run.running} onClick={() => void approveNow(scenario, snapshot)}>
                          Xác nhận chạy
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={run.running}
                          onClick={() => void refetch(scenario, snapshot.query_id)}
                        >
                          Xem lại trạng thái (GET)
                        </Button>
                      </div>
                    )}
                    {(snapshot.status === "blocked" || snapshot.status === "failed") && (
                      <Alert tone="danger">{snapshot.error.message}</Alert>
                    )}
                    {snapshot.status === "completed" && <ResultPreview snapshot={snapshot} />}
                    <details>
                      <summary className="cursor-pointer text-xs text-zinc-500">JSON snapshot</summary>
                      <pre className="mt-1 max-h-64 overflow-auto rounded bg-zinc-100 p-2 text-xs dark:bg-zinc-900">
                        {JSON.stringify(snapshot, null, 2)}
                      </pre>
                    </details>
                  </div>
                )}
                {run.error && !snapshot && <Alert tone="danger">{run.error}</Alert>}
              </Card>
            );
          })}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Dữ liệu Admin</h2>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={() => void runAdmin("GET /logs (trang 1)", () => api.getLogs())}>
            GET /logs
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() =>
              void runAdmin("GET /logs (tải hết theo next_cursor)", async () => {
                const pages: { items: number; next_cursor: string | null }[] = [];
                let cursor: string | null = null;
                do {
                  const page = await api.getLogs(cursor);
                  pages.push({ items: page.items.length, next_cursor: page.next_cursor });
                  cursor = page.next_cursor;
                } while (cursor);
                return pages;
              })
            }
          >
            Tải hết log
          </Button>
          <Button size="sm" variant="secondary" onClick={() => void runAdmin("GET /admin/schema", () => api.getAdminSchema())}>
            GET /admin/schema
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() =>
              void runAdmin("PATCH /admin/schema users.email is_allowed=true (mong đợi 403)", () =>
                api.patchAdminSchema({ id: "users.email", is_allowed: true }),
              )
            }
          >
            Bật users.email
          </Button>
          <Button size="sm" variant="secondary" onClick={() => void runAdmin("GET /admin/settings", () => api.getAdminSettings())}>
            GET /admin/settings
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() =>
              void runAdmin("PATCH /admin/settings hitl > max (mong đợi 422)", () =>
                api.patchAdminSettings({ hitl_threshold_bytes: 314_572_800 }),
              )
            }
          >
            Ngưỡng duyệt &gt; trần
          </Button>
          <Button size="sm" variant="secondary" onClick={() => void runAdmin("GET /conversations", () => api.listConversations())}>
            GET /conversations
          </Button>
        </div>
        {adminOutput && (
          <pre className="max-h-96 overflow-auto rounded-lg bg-zinc-100 p-3 text-xs dark:bg-zinc-900">{adminOutput}</pre>
        )}
      </section>
    </main>
  );
}

/** Xem nhanh 5 dòng đầu (bảng/biểu đồ đầy đủ làm ở B3). */
function ResultPreview({ snapshot }: { snapshot: CompletedSnapshot }) {
  const { columns, rows, chart_spec, insight } = snapshot.result;
  return (
    <div className="flex flex-col gap-2 text-sm">
      <p>{insight}</p>
      <p className="text-xs text-zinc-500">
        Quét ước tính {formatBytes(snapshot.estimated_bytes)} · biểu đồ:{" "}
        {chart_spec ? `${chart_spec.type} (x=${chart_spec.x}, y=${chart_spec.y})` : "không vẽ"}
      </p>
      {rows.length === 0 ? (
        <Alert tone="info">Không có dữ liệu cho kỳ đã chọn</Alert>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full text-xs">
            <thead>
              <tr>
                {columns.map((column) => (
                  <th key={column} className="border-b px-2 py-1 text-left font-medium">
                    {getColumnLabel(column)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, 5).map((row, i) => (
                <tr key={i}>
                  {columns.map((column) => {
                    const kind = getColumnKind(column, rows);
                    return (
                      <td key={column} className={`border-b px-2 py-1 ${isNumericKind(kind) ? "text-right tabular-nums" : ""}`}>
                        {formatCell(row[column], kind)}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length > 5 && <p className="mt-1 text-xs text-zinc-500">… và {rows.length - 5} dòng nữa</p>}
        </div>
      )}
    </div>
  );
}
