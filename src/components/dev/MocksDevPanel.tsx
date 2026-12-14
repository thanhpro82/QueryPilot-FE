"use client";

import { useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { api, isApiError } from "@/lib/api";
import { getMockJobId, resetMockStore } from "@/lib/api/mock";
import {
  getMockUser,
  getNextMockError,
  MOCK_HTTP_ERRORS,
  setNextMockError,
  subscribeMockControl,
} from "@/lib/api/mock/control";
import { useAuth } from "@/lib/auth/auth-context";
import { retryMe } from "@/lib/auth/auth-store";
import { authMode } from "@/lib/config";
import { MOCK_SCENARIOS, SQL_B_REVISED, type MockScenario } from "@/lib/api/mock/scenarios";
import { formatCell, getColumnKind, getColumnLabel, isNumericKind, rowCountNote } from "@/lib/columns";
import { formatBytes, formatDuration, formatPct, formatUSD } from "@/lib/format";
import {
  cancelledMessage,
  getBlockedHint,
  isPeriodClarification,
  PERIOD_CHIPS,
  TURN_DURATION_LABEL,
} from "@/lib/turn-ui";
import type {
  CompletedSnapshot,
  ErrorCode,
  ErrorSnapshot,
  FeedbackRating,
  PreviewSnapshot,
  Snapshot,
} from "@/types/api";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Spinner } from "@/components/ui/Spinner";
import { STATUS_TONE } from "@/components/ui/status";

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
  /** KT-05: true chỉ khi chính tab này đã gửi cancel thành công. */
  cancelledByMe: boolean;
  /** KT-08: Tổng thời gian của lượt hỏi (plan → completed), FE tự đo. */
  durationMs: number | null;
  /** KT-09: chỉ đặt SAU KHI POST /feedback thành công (204); tải lại trang = chưa biết. */
  rating: FeedbackRating | null;
  feedbackSending: boolean;
  feedbackError: string | null;
}

const EMPTY_RUN: RunState = {
  running: false,
  timeline: [],
  snapshot: null,
  error: null,
  cancelledByMe: false,
  durationMs: null,
  rating: null,
  feedbackSending: false,
  feedbackError: null,
};

interface CheckResult {
  label: string;
  ok: boolean;
  detail: string;
}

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
    case "failed": {
      const est = s.estimated_bytes !== undefined ? ` · ước tính ${formatBytes(s.estimated_bytes)}` : "";
      const max = s.max_bytes_billed !== undefined ? ` · trần ${formatBytes(s.max_bytes_billed)}` : "";
      return `${s.status} · ${s.error.code}${est}${max}`;
    }
    default:
      return s.status;
  }
}

/** Nút giả lập GET /auth/me lỗi (KT-11): 403 → NoRoleScreen; 503 và lỗi mạng → ConnectionErrorScreen. */
const ME_ERROR_KEYS: readonly { key: string; label: string }[] = [
  { key: "403", label: "Giả lập /auth/me → 403" },
  { key: "503", label: "Giả lập /auth/me → 503" },
  { key: "network", label: "Giả lập /auth/me → lỗi mạng" },
];

const isPureMockAuth = authMode === "mock";

export function MocksDevPanel() {
  const user = useSyncExternalStore(subscribeMockControl, getMockUser, getMockUser);
  const pendingError = useSyncExternalStore(subscribeMockControl, getNextMockError, getNextMockError);
  const { switchMockRole } = useAuth();
  const [runs, setRuns] = useState<Record<string, RunState>>({});
  const [adminOutput, setAdminOutput] = useState<string>("");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [checks, setChecks] = useState<CheckResult[]>([]);
  const [checking, setChecking] = useState(false);
  const controllers = useRef(new Map<string, AbortController>());
  const startedAt = useRef(new Map<string, number>());
  /** KT-08: mốc gửi plan của lượt hiện tại (mỗi câu trả lời làm rõ là một lượt mới). */
  const turnStartedAt = useRef(new Map<string, number>());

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
      const turnStart = turnStartedAt.current.get(id);
      update(id, (prev) => ({
        ...prev,
        snapshot,
        durationMs:
          snapshot.status === "completed" && turnStart !== undefined
            ? Math.round(performance.now() - turnStart)
            : prev.durationMs,
      }));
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
          const cancelled = await api.cancel(last.query_id, { version: last.version });
          // KT-05: cancel thành công từ chính tab này → "Bạn đã hủy truy vấn này."
          update(scenario.id, (prev) => ({ ...prev, cancelledByMe: true }));
          onSnapshot(cancelled);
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
        turnStartedAt.current.set(scenario.id, performance.now());
        update(scenario.id, (prev) => ({
          ...prev,
          durationMs: null,
          rating: null,
          feedbackError: null,
          cancelledByMe: false,
        }));
        log(`POST /query/plan "${question}"${conversationId ? " (cùng conversation_id)" : ""}`);
        const planned = await api.plan({ question, conversation_id: conversationId });
        const first = await api.subscribe(planned.query_id, onSnapshot, signal);
        await drive(scenario, first, signal);
      },
      conversationId === undefined,
    );
  }

  /**
   * Nút thủ công trên thẻ đang chờ duyệt (vd. thử EXPIRE: bấm sau khi hết hạn).
   * 409 STALE_PLAN → tải lại snapshot (spec §6), ví dụ lượt đã cancelled → "Lượt đã kết thúc."
   */
  function approveNow(scenario: MockScenario, snapshot: PreviewSnapshot) {
    return withRun(
      scenario,
      async (signal) => {
        const { log, onSnapshot } = tracker(scenario.id);
        log(`POST /query/execute {version: ${snapshot.version}, approved: true}`);
        try {
          onSnapshot(await api.execute({ query_id: snapshot.query_id, version: snapshot.version, approved: true }));
        } catch (error) {
          if (!isApiError(error) || error.code !== "STALE_PLAN") throw error;
          log(describeError(error), "error");
          log(`GET /query/${snapshot.query_id} (tải lại sau 409 STALE_PLAN)`);
          onSnapshot(await api.getQuery(snapshot.query_id));
          return;
        }
        await api.subscribe(snapshot.query_id, onSnapshot, signal);
      },
      false,
    );
  }

  /** KT-09: chỉ tô màu sau khi POST /feedback thành công. */
  async function sendFeedback(scenario: MockScenario, snapshot: CompletedSnapshot, rating: FeedbackRating) {
    const { log } = tracker(scenario.id);
    update(scenario.id, (prev) => ({ ...prev, feedbackSending: true, feedbackError: null }));
    log(`POST /feedback {rating: "${rating}"}`);
    try {
      await api.sendFeedback({ query_id: snapshot.query_id, rating });
      log("204 — đã lưu đánh giá");
      update(scenario.id, (prev) => ({ ...prev, rating, feedbackSending: false }));
    } catch (error) {
      log(describeError(error), "error");
      update(scenario.id, (prev) => ({ ...prev, feedbackSending: false, feedbackError: describeError(error) }));
    }
  }

  function submitAnswer(event: FormEvent<HTMLFormElement>, scenario: MockScenario, conversationId: string) {
    event.preventDefault();
    const text = (answers[scenario.id] ?? "").trim();
    if (text === "") return;
    setAnswers((all) => ({ ...all, [scenario.id]: "" }));
    void runScenario(scenario, text, conversationId);
  }

  /** KT-10: tự kiểm tra mã lỗi khi gọi sai trạng thái và execute lặp lại cùng job. */
  async function runKt10Checks() {
    setChecking(true);
    setChecks([]);
    const results: CheckResult[] = [];
    const push = (label: string, ok: boolean, detail: string) => {
      results.push({ label, ok, detail });
      setChecks([...results]);
    };
    const expectError = async (label: string, status: number, code: ErrorCode, call: () => Promise<unknown>) => {
      try {
        await call();
        push(label, false, `Không lỗi (mong đợi ${status} ${code})`);
      } catch (error) {
        const ok = isApiError(error) && error.status === status && error.code === code;
        push(label, ok, describeError(error));
      }
    };
    const planAndWait = async (question: string) => {
      const planned = await api.plan({ question });
      const last = await api.subscribe(planned.query_id, () => undefined);
      if (!last) throw new Error("Stream bị ngắt");
      return last;
    };
    try {
      // 1. Lượt chạy thẳng: execute lặp lại cùng version → cùng snapshot, cùng job.
      const ready = await planAndWait("Doanh thu quý 3/2025 theo danh mục sản phẩm?");
      if (ready.status !== "ready") throw new Error(`A mong đợi ready, nhận ${ready.status}`);
      const first = await api.execute({ query_id: ready.query_id, version: ready.version, approved: false });
      const job1 = getMockJobId(ready.query_id);
      const again = await api.execute({ query_id: ready.query_id, version: ready.version, approved: false });
      const job2 = getMockJobId(ready.query_id);
      push(
        "execute lặp cùng version → snapshot hiện hành, cùng job_id",
        job1 !== null && job1 === job2 && again.status === first.status,
        `lần 1: ${first.status} (${job1}) · lần 2: ${again.status} (${job2})`,
      );
      const done = await api.subscribe(ready.query_id, () => undefined);
      const replay = await api.execute({ query_id: ready.query_id, version: ready.version, approved: false });
      push(
        "execute lặp sau completed → trả completed, cùng job_id",
        done?.status === "completed" && replay.status === "completed" && getMockJobId(ready.query_id) === job1,
        `${replay.status} (${getMockJobId(ready.query_id)})`,
      );
      await expectError("revise khi completed → 409 STALE_PLAN", 409, "STALE_PLAN", () =>
        api.revise(ready.query_id, { version: ready.version, sql: "SELECT 1" }),
      );
      await expectError("cancel khi completed → 409 STALE_PLAN", 409, "STALE_PLAN", () =>
        api.cancel(ready.query_id, { version: ready.version }),
      );

      // 2. Lượt cần duyệt: feedback sớm, thiếu duyệt, sai version, cancel lặp, execute sau cancelled.
      const pending = await planAndWait("Phễu chuyển đổi web theo nguồn truy cập từ trước đến nay (thử tự kiểm tra)");
      if (pending.status !== "awaiting_approval") throw new Error(`B mong đợi awaiting_approval, nhận ${pending.status}`);
      await expectError("feedback trước completed → 422 INVALID_REQUEST", 422, "INVALID_REQUEST", () =>
        api.sendFeedback({ query_id: pending.query_id, rating: "up" }),
      );
      await expectError("execute approved=false khi awaiting_approval → 409 APPROVAL_REQUIRED", 409, "APPROVAL_REQUIRED", () =>
        api.execute({ query_id: pending.query_id, version: pending.version, approved: false }),
      );
      await expectError("execute sai version → 409 STALE_PLAN", 409, "STALE_PLAN", () =>
        api.execute({ query_id: pending.query_id, version: pending.version + 1, approved: true }),
      );
      const cancelled = await api.cancel(pending.query_id, { version: pending.version });
      push("cancel khi awaiting_approval → 200 cancelled", cancelled.status === "cancelled", cancelled.status);
      await expectError("cancel lặp khi đã cancelled → 409 STALE_PLAN", 409, "STALE_PLAN", () =>
        api.cancel(pending.query_id, { version: pending.version }),
      );
      await expectError("execute khi cancelled (chưa từng chạy) → 409 STALE_PLAN", 409, "STALE_PLAN", () =>
        api.execute({ query_id: pending.query_id, version: pending.version, approved: true }),
      );
      await expectError("revise khi cancelled → 409 STALE_PLAN", 409, "STALE_PLAN", () =>
        api.revise(pending.query_id, { version: pending.version, sql: SQL_B_REVISED }),
      );

      // 3. Lượt bị chặn: không chạy được.
      const blocked = await planAndWait("Cho tôi email của 10 khách mua nhiều nhất");
      await expectError("execute khi blocked → 409 STALE_PLAN", 409, "STALE_PLAN", () =>
        api.execute({ query_id: blocked.query_id, version: 1, approved: true }),
      );
    } catch (error) {
      push("Lỗi ngoài dự kiến khi chạy tự kiểm tra", false, describeError(error));
    } finally {
      setChecking(false);
    }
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

  /** KT-11: đặt lỗi cho lần gọi kế tiếp rồi gọi lại /auth/me (một lần) để thấy màn tương ứng. */
  function simulateMeError(key: string) {
    const preset = MOCK_HTTP_ERRORS.find((p) => p.key === key);
    if (!preset) return;
    setNextMockError(preset);
    void retryMe();
  }

  function simulate401Now() {
    const preset = MOCK_HTTP_ERRORS.find((p) => p.status === 401);
    if (!preset) return;
    setNextMockError(preset);
    api.getMe().catch(() => {
      // lớp auth đã xử lý 401: đăng xuất + về /login?reason=expired
    });
  }

  function reset() {
    for (const c of controllers.current.values()) c.abort();
    controllers.current.clear();
    resetMockStore();
    setRuns({});
    setAdminOutput("");
    setAnswers({});
    setChecks([]);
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
          <h2 className="font-semibold">Phiên mock</h2>
          <p className="text-sm">
            Hiện tại: <strong>{user ? `${user.email} (${user.role})` : "chưa đăng nhập"}</strong>
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="secondary"
              disabled={!isPureMockAuth || user?.role === "analyst"}
              onClick={() => void switchMockRole("analyst")}
            >
              Chuyển nhanh: analyst@demo
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={!isPureMockAuth || user?.role === "admin"}
              onClick={() => void switchMockRole("admin")}
            >
              Chuyển nhanh: admin@demo
            </Button>
          </div>
          {!isPureMockAuth && (
            <p className="text-xs text-amber-700 dark:text-amber-300">
              Chế độ trộn (Supabase + API mock): vai trò lấy từ app_metadata của phiên Supabase, không đổi được ở đây.
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            {ME_ERROR_KEYS.map(({ key, label }) => (
              <Button key={key} size="sm" variant="secondary" onClick={() => simulateMeError(key)}>
                {label}
              </Button>
            ))}
          </div>
          <Button size="sm" variant="secondary" onClick={simulate401Now}>
            Giả lập 401 ngay (→ đăng xuất, về /login)
          </Button>
          <p className="text-xs text-zinc-500">
            Chuyển vai trò cập nhật thanh điều hướng ngay (đọc lại GET /auth/me). Muốn thử giữ câu đang gõ (US-01 AC3): dùng nút
            &quot;Giả lập 401&quot; ở trang Hỏi đáp.
          </p>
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
            formatPct(12.34) (tỷ lệ thang 0–100) → <code>{formatPct(12.34)}</code>
          </p>
          <p>
            conversion_rate (M27, không có _pct) → <code>{getColumnLabel("conversion_rate")}</code> ·{" "}
            <code>{formatCell(3.2, getColumnKind("conversion_rate"))}</code>
          </p>
          <p>
            cột lạ revenue_share_pct → nhãn <code>{getColumnLabel("revenue_share_pct")}</code> · loại{" "}
            <code>{getColumnKind("revenue_share_pct")}</code>
          </p>
          <p>
            rowCountNote(1000) → <code>{rowCountNote(1000)}</code> · rowCountNote(999) →{" "}
            <code>{String(rowCountNote(999))}</code>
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
                        {/* KT-01: chip kỳ chỉ hiện khi câu làm rõ hỏi về kỳ báo cáo (nhận biết tạm bằng từ khóa). */}
                        {isPeriodClarification(snapshot.clarification_question) && (
                          <div className="flex flex-wrap gap-2">
                            {PERIOD_CHIPS.map((chip) => (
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
                        )}
                        <form
                          className="flex gap-2"
                          onSubmit={(event) => submitAnswer(event, scenario, snapshot.conversation_id)}
                        >
                          <input
                            className="h-8 flex-1 rounded-md border border-zinc-300 px-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
                            placeholder="Nhập câu trả lời…"
                            value={answers[scenario.id] ?? ""}
                            onChange={(event) => setAnswers((all) => ({ ...all, [scenario.id]: event.target.value }))}
                            disabled={run.running}
                          />
                          <Button size="sm" type="submit" disabled={run.running || !(answers[scenario.id] ?? "").trim()}>
                            Gửi
                          </Button>
                        </form>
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
                    {snapshot.status === "blocked" && <BlockedPreview snapshot={snapshot} />}
                    {snapshot.status === "failed" && <Alert tone="danger">{snapshot.error.message}</Alert>}
                    {snapshot.status === "cancelled" && (
                      <Alert tone="info">
                        {cancelledMessage(run.cancelledByMe)}{" "}
                        <span className="text-xs opacity-70">(không có nút chạy)</span>
                      </Alert>
                    )}
                    {snapshot.status === "completed" && (
                      <>
                        <ResultPreview snapshot={snapshot} durationMs={run.durationMs} />
                        <div className="flex flex-wrap items-center gap-2 text-sm">
                          {(["up", "down"] as const).map((rating) => (
                            <Button
                              key={rating}
                              size="sm"
                              variant={run.rating === rating ? "primary" : "secondary"}
                              aria-pressed={run.rating === rating}
                              disabled={run.feedbackSending}
                              onClick={() => void sendFeedback(scenario, snapshot, rating)}
                            >
                              {rating === "up" ? "👍" : "👎"}
                            </Button>
                          ))}
                          <span className="text-xs text-zinc-500">
                            Chỉ tô màu sau khi gửi thành công; tải lại trang = chưa biết (KT-09).
                          </span>
                        </div>
                        {run.feedbackError && <Alert tone="danger">{run.feedbackError}</Alert>}
                      </>
                    )}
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
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-lg font-semibold">Tự kiểm tra KT-10 (gọi sai trạng thái)</h2>
          <Button size="sm" variant="secondary" disabled={checking || !user} onClick={() => void runKt10Checks()}>
            {checking && <Spinner label="Đang kiểm tra" />}
            {checking ? "Đang kiểm tra" : "Chạy tự kiểm tra"}
          </Button>
          {!user && <span className="text-xs text-zinc-500">Cần đăng nhập mock trước.</span>}
        </div>
        {checks.length > 0 && (
          <ul className="flex flex-col gap-1 text-sm">
            {checks.map((check, i) => (
              <li key={i} className={check.ok ? "text-green-700 dark:text-green-300" : "text-red-700 dark:text-red-300"}>
                {check.ok ? "✓" : "✗"} {check.label} <span className="text-xs opacity-70">— {check.detail}</span>
              </li>
            ))}
          </ul>
        )}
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

/**
 * Thẻ bị chặn (KT-02, KT-03): luôn hiện error.message; số liệu chỉ hiện khi có giá trị
 * (không ghi cứng 200 MiB); gợi ý theo error.code chỉ để xem — bấm chip làm ở B3.
 */
function BlockedPreview({ snapshot }: { snapshot: ErrorSnapshot }) {
  const hint = getBlockedHint(snapshot.error.code);
  return (
    <Alert tone="danger">
      <p className="whitespace-pre-wrap">{snapshot.error.message}</p>
      {snapshot.estimated_bytes !== undefined && (
        <p className="text-xs">Ước tính quét: {formatBytes(snapshot.estimated_bytes)}</p>
      )}
      {snapshot.max_bytes_billed !== undefined && (
        <p className="text-xs">Giới hạn áp dụng cho lượt này: {formatBytes(snapshot.max_bytes_billed)}</p>
      )}
      {hint && (
        <div className="mt-2 flex flex-col gap-1">
          {hint.text && <p className="text-xs">{hint.text}</p>}
          {hint.chips.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {hint.chips.map((chip) => (
                <Badge key={chip} tone="neutral">
                  {chip}
                </Badge>
              ))}
            </div>
          )}
        </div>
      )}
    </Alert>
  );
}

/** Xem nhanh 5 dòng đầu (bảng/biểu đồ đầy đủ làm ở B3). */
function ResultPreview({ snapshot, durationMs }: { snapshot: CompletedSnapshot; durationMs: number | null }) {
  const { columns, rows, chart_spec, insight } = snapshot.result;
  const note = rowCountNote(rows.length);
  return (
    <div className="flex flex-col gap-2 text-sm">
      <p>{insight}</p>
      <p className="text-xs text-zinc-500">
        Quét ước tính {formatBytes(snapshot.estimated_bytes)} · biểu đồ:{" "}
        {chart_spec ? `${chart_spec.type} (x=${chart_spec.x}, y=${chart_spec.y})` : "không vẽ"}
        {durationMs !== null && ` · ${TURN_DURATION_LABEL}: ${formatDuration(durationMs)}`}
      </p>
      {note && <p className="text-xs text-zinc-500">{note}</p>}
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
