/**
 * ApiClient bản mock: giữ state trong bộ nhớ trình duyệt, phát chuỗi snapshot theo thời gian
 * qua cùng `subscribe` như SSE thật (spec FE §5). Áp đúng ngưỡng byte theo settings hiện hành,
 * kiểm tra version (cũ → 409 STALE_PLAN) và approved=false khi awaiting_approval
 * (→ 409 APPROVAL_REQUIRED). Tải lại trang là mất state (chấp nhận được với mock).
 *
 * KT-10 (phản hồi Vũ 06/12, PR #4): revise/execute/cancel khi trạng thái hiện tại không cho phép
 * → 409 STALE_PLAN; feedback trước `completed` → 422 INVALID_REQUEST; execute lặp lại cùng version
 * sau khi đã có job → trả snapshot hiện hành và dùng lại đúng job đã ghi nhận (api_spec mục "Duyệt…").
 */

import { getSupabase } from "@/lib/auth/supabase";
import { APPROVAL_TTL_MINUTES, authMode, LOGS_PAGE_SIZE } from "@/lib/config";
import { formatMiB } from "@/lib/format";
import {
  STREAM_END_STATUSES,
  type AdminSchemaItem,
  type AdminSchemaPatch,
  type AdminSettings,
  type AdminSettingsPatch,
  type AdminUser,
  type LogQuery,
  type ConversationSummary,
  type ErrorCode,
  type FeedbackRating,
  type FewShotItem,
  type Me,
  type QueryResult,
  type Snapshot,
} from "@/types/api";
import { ApiError, type ApiClient, type SnapshotListener } from "../types";
import {
  createDefaultSettings,
  createLogItems,
  createSchemaItems,
  PROTECTED_COLUMN_IDS,
  LOG_USERS,
} from "./admin-data";
import { createFewShotItems } from "./few-shot-data";
import { getAuthHooks } from "../http";
import { getMockUser, setMockUser, takeNextMockError } from "./control";
import { getScenario, matchScenario, type MockFlow, type MockScenario } from "./scenarios";

/** Khoảng cách giữa 2 snapshot (spec: ~600 ms). */
export const MOCK_STEP_MS = 600;
/** Độ trễ mạng giả cho mỗi lần gọi. */
const MOCK_LATENCY_MS = 150;

type SqlFlow = Extract<MockFlow, { kind: "sql" }>;

interface QueryRecord {
  queryId: string;
  conversationId: string;
  question: string;
  scenario: MockScenario;
  flow: MockFlow;
  snapshot: Snapshot;
  version: number;
  sql: string;
  estimatedBytes: number;
  result: QueryResult | null;
  /** Job chạy truy vấn; gán ở lần execute hợp lệ đầu tiên, execute lặp lại dùng lại (KT-10). */
  jobId: string | null;
  listeners: Set<SnapshotListener>;
  timers: Set<ReturnType<typeof setTimeout>>;
}

interface ConversationRecord {
  id: string;
  title: string;
  queryIds: string[];
  updatedAt: number;
}

interface MockStore {
  seq: number;
  queries: Map<string, QueryRecord>;
  conversations: Map<string, ConversationRecord>;
  feedback: Map<string, FeedbackRating>;
  settings: AdminSettings;
  schema: AdminSchemaItem[];
  logs: ReturnType<typeof createLogItems>;
  users: AdminUser[];
  fewShot: FewShotItem[];
  /** id mẫu → query_id của lượt 👍 đã tạo ra mẫu (BE lưu ở cột origin_query_id, không trả cho FE). */
  fewShotOrigin: Map<string, string>;
}

let store: MockStore = createStore();

function createStore(): MockStore {
  const fresh: MockStore = {
    seq: 0,
    queries: new Map(),
    conversations: new Map(),
    feedback: new Map(),
    settings: createDefaultSettings(),
    schema: createSchemaItems(),
    logs: createLogItems(),
    users: LOG_USERS.map((u, i) => ({
      id: u.id,
      email: u.email,
      role: u.role,
      created_at: new Date(Date.UTC(2026, 11, 1 + i)).toISOString(),
      last_sign_in_at: null,
    })),
    fewShot: createFewShotItems(),
    fewShotOrigin: new Map(),
  };
  return fresh;
}

/** Trang /dev/mocks: xóa toàn bộ state mock (hội thoại, settings, schema…). */
export function resetMockStore(): void {
  for (const record of store.queries.values()) clearTimers(record);
  store = createStore();
  seedConversations();
}

// ---------------------------------------------------------------------------
// Tiện ích
// ---------------------------------------------------------------------------

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function fail(status: number, code: ErrorCode, message: string): never {
  throw new ApiError(status, code, message);
}

function nextId(prefix: string): string {
  store.seq += 1;
  return `${prefix}-mock-${String(store.seq).padStart(4, "0")}`;
}

/** Mọi lần gọi: độ trễ giả + lỗi HTTP đặt từ trang dev + kiểm tra đăng nhập. */
async function enter(): Promise<Me> {
  await sleep(MOCK_LATENCY_MS);
  const injected = takeNextMockError();
  if (injected) {
    // Đi đúng đường xử lý 401 như bản real (http.ts). Mock không có làm mới phiên → đăng xuất ngay.
    if (injected.status === 401) getAuthHooks().onUnauthenticated();
    throw injected;
  }
  const user = getMockUser();
  if (!user) {
    getAuthHooks().onUnauthenticated();
    fail(401, "UNAUTHENTICATED", "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.");
  }
  return user;
}

/**
 * GET /auth/me ở CHẾ ĐỘ TRỘN (có NEXT_PUBLIC_SUPABASE_* nhưng NEXT_PUBLIC_API_MODE=mock).
 * Chế độ này chỉ để thử FE khi BE chưa sẵn sàng (BE #24); quyền thật vẫn do BE kiểm tra JWT.
 * Áp đúng luật BE (Vũ, PR #5): không có phiên → 401 UNAUTHENTICATED; role thiếu hoặc ngoài
 * analyst/admin → 403 ACCESS_DENIED. Chỉ đọc app_metadata (do server quản lý), KHÔNG đọc user_metadata.
 * Không log token hay phiên ra console.
 */
async function getMeFromSupabaseSession(): Promise<Me> {
  await sleep(MOCK_LATENCY_MS);
  const injected = takeNextMockError();
  if (injected) {
    if (injected.status === 401) getAuthHooks().onUnauthenticated();
    throw injected;
  }
  const supabase = getSupabase();
  const session = supabase ? (await supabase.auth.getSession()).data.session : null;
  if (!session) {
    setMockUser(null);
    getAuthHooks().onUnauthenticated();
    fail(401, "UNAUTHENTICATED", "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.");
  }
  const role: unknown = session.user.app_metadata?.role;
  if (role !== "analyst" && role !== "admin") {
    setMockUser(null);
    fail(403, "ACCESS_DENIED", "Quyền truy cập không hợp lệ.");
  }
  // email có thể trống nếu tài khoản Supabase không dùng email (ví dụ số điện thoại).
  const me: Me = { id: session.user.id, email: session.user.email ?? "", role };
  // Các API mock khác (Admin) dùng người dùng này để áp quyền.
  setMockUser(me);
  return { ...me };
}

async function enterAdmin(): Promise<Me> {
  const user = await enter();
  if (user.role !== "admin") fail(403, "ACCESS_DENIED", "Chức năng này chỉ dành cho Quản trị viên.");
  return user;
}

function getRecord(queryId: string): QueryRecord {
  const record = store.queries.get(queryId);
  if (!record) fail(404, "NOT_FOUND", "Không tìm thấy lượt hỏi.");
  return record;
}

/** Trang /dev/mocks: xem job_id mock của một lượt (snapshot không có trường job_id; Admin thấy qua logs). */
export function getMockJobId(queryId: string): string | null {
  return store.queries.get(queryId)?.jobId ?? null;
}

function isStreamEnd(snapshot: Snapshot): boolean {
  return STREAM_END_STATUSES.includes(snapshot.status);
}

function clearTimers(record: QueryRecord): void {
  for (const timer of record.timers) clearTimeout(timer);
  record.timers.clear();
}

function later(record: QueryRecord, ms: number, fn: () => void): void {
  const timer = setTimeout(() => {
    record.timers.delete(timer);
    fn();
  }, ms);
  record.timers.add(timer);
}

function emit(record: QueryRecord, snapshot: Snapshot): Snapshot {
  record.snapshot = snapshot;
  const conversation = store.conversations.get(record.conversationId);
  if (conversation) conversation.updatedAt = Date.now();
  for (const listener of [...record.listeners]) listener(snapshot);
  return snapshot;
}

/** Phát lần lượt các snapshot, mỗi cái cách nhau MOCK_STEP_MS. */
function runSteps(record: QueryRecord, steps: (() => Snapshot)[]): void {
  steps.forEach((step, i) => later(record, MOCK_STEP_MS * (i + 1), () => emit(record, step())));
}

const base = (r: QueryRecord) => ({
  query_id: r.queryId,
  conversation_id: r.conversationId,
  question: r.question,
});

const progress = (r: QueryRecord, status: "analyzing" | "generating_sql" | "executing" | "cancelled"): Snapshot => ({
  ...base(r),
  status,
});

// ---------------------------------------------------------------------------
// Luồng xử lý
// ---------------------------------------------------------------------------

/**
 * blocked COST_LIMIT theo trần HIỆN HÀNH của settings (200 MiB chỉ là mặc định, Admin đổi được).
 * TODO(KT-03): `estimated_bytes` + `max_bytes_billed` là đề xuất BE, chưa có trong api_spec.
 */
function costLimitSnapshot(record: QueryRecord, bytes: number): Snapshot {
  const max = store.settings.max_bytes_billed;
  return {
    ...base(record),
    status: "blocked",
    error: {
      code: "COST_LIMIT",
      message: `Truy vấn cần quét khoảng ${formatMiB(bytes)}, vượt giới hạn ${formatMiB(max)} đang áp dụng.`,
    },
    estimated_bytes: bytes,
    max_bytes_billed: max,
  };
}

/** Quyết định sau dry-run theo settings hiện hành (safety_and_hitl.md). */
function decideAfterDryRun(record: QueryRecord): Snapshot {
  const { hitl_threshold_bytes, max_bytes_billed } = store.settings;
  const bytes = record.estimatedBytes;
  if (bytes > max_bytes_billed) return costLimitSnapshot(record, bytes);
  const needsApproval = bytes >= hitl_threshold_bytes;
  if (needsApproval) scheduleExpiry(record);
  return {
    ...base(record),
    status: needsApproval ? "awaiting_approval" : "ready",
    sql: record.sql,
    version: record.version,
    estimated_bytes: bytes,
    requires_approval: needsApproval,
  };
}

/**
 * G-02: hết hạn duyệt → cancelled (chỉ trường chung). FE hiện "Lượt đã kết thúc.".
 * TODO(KT-05): BE #18 chưa chốt cách gửi lý do hết hạn → mock không gửi lý do.
 */
function scheduleExpiry(record: QueryRecord): void {
  const ttl = record.scenario.approvalTtlMs ?? APPROVAL_TTL_MINUTES * 60_000;
  const version = record.version;
  later(record, ttl, () => {
    if (record.snapshot.status === "awaiting_approval" && record.version === version) {
      emit(record, progress(record, "cancelled"));
    }
  });
}

function startFlow(record: QueryRecord): void {
  const flow = record.flow;
  switch (flow.kind) {
    case "sql":
      runSteps(record, [() => progress(record, "generating_sql"), () => decideAfterDryRun(record)]);
      return;
    case "clarification":
      runSteps(record, [
        () => ({ ...base(record), status: "clarification", clarification_question: flow.question }),
      ]);
      return;
    case "error": {
      const final = (): Snapshot =>
        flow.costLimit && flow.estimatedBytes !== undefined
          ? costLimitSnapshot(record, flow.estimatedBytes)
          : {
              ...base(record),
              status: flow.status,
              error: flow.error,
              ...(flow.estimatedBytes !== undefined ? { estimated_bytes: flow.estimatedBytes } : {}),
            };
      runSteps(
        record,
        flow.afterGeneratingSql ? [() => progress(record, "generating_sql"), final] : [final],
      );
      return;
    }
  }
}

function createRecord(question: string, conversationId: string, scenario: MockScenario, flow: MockFlow): QueryRecord {
  const record: QueryRecord = {
    queryId: nextId("q"),
    conversationId,
    question,
    scenario,
    flow,
    snapshot: { query_id: "", conversation_id: conversationId, question, status: "analyzing" },
    version: 1,
    sql: flow.kind === "sql" ? flow.sql : "",
    estimatedBytes: flow.kind === "sql" ? flow.estimatedBytes : 0,
    result: flow.kind === "sql" ? flow.result : null,
    jobId: null,
    listeners: new Set(),
    timers: new Set(),
  };
  record.snapshot = progress(record, "analyzing");
  store.queries.set(record.queryId, record);
  return record;
}

const WRITE_SQL = /\b(insert|update|delete|merge|drop|create|alter|truncate|grant|revoke|call|execute)\b/i;
const SENSITIVE_SQL = /\b(email|first_name|last_name|street_address|postal_code|latitude|longitude|ip_address|cost)\b/i;

// ---------------------------------------------------------------------------
// Dữ liệu hội thoại mẫu (cho thanh lịch sử)
// ---------------------------------------------------------------------------

function seedCompleted(conversation: ConversationRecord, question: string, flow: SqlFlow, scenario: MockScenario): void {
  const record = createRecord(question, conversation.id, scenario, flow);
  record.snapshot = {
    ...base(record),
    status: "completed",
    sql: flow.sql,
    version: 1,
    estimated_bytes: flow.estimatedBytes,
    result: flow.result,
  };
  record.jobId = nextId("job");
  conversation.queryIds.push(record.queryId);
}

function seedConversations(): void {
  const clar = getScenario("CLAR");
  const ts = getScenario("TS");
  if (clar.flow.kind !== "clarification" || ts.flow.kind !== "sql") return;

  const c1: ConversationRecord = { id: nextId("c"), title: ts.question, queryIds: [], updatedAt: Date.now() - 3_600_000 };
  store.conversations.set(c1.id, c1);
  seedCompleted(c1, ts.question, ts.flow, ts);

  const c2: ConversationRecord = { id: nextId("c"), title: clar.question, queryIds: [], updatedAt: Date.now() - 1_800_000 };
  store.conversations.set(c2.id, c2);
  const ask = createRecord(clar.question, c2.id, clar, clar.flow);
  ask.snapshot = { ...base(ask), status: "clarification", clarification_question: clar.flow.question };
  c2.queryIds.push(ask.queryId);
  if (clar.flow.followUp.kind === "sql") {
    seedCompleted(c2, "Theo quốc gia – năm nay", clar.flow.followUp, clar);
  }
}

seedConversations();

// ---------------------------------------------------------------------------
// Kiểm tra body Admin
// ---------------------------------------------------------------------------

const SCHEMA_PATCH_FIELDS = ["business_name_vi", "description_vi", "sample_values", "is_allowed"] as const;
const SETTINGS_FIELDS = ["hitl_threshold_bytes", "max_bytes_billed", "low_stock_threshold"] as const;

const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

/** Giống BE #40: from/to là ngày giờ Việt Nam, to tính trọn ngày; ngày sai hoặc from > to → 422. */
function filterMockLogs<T extends { created_at: string; user_id: string }>(logs: T[], filter?: LogQuery): T[] {
  if (!filter) return logs;
  const day = (value: string | undefined, label: string) => {
    if (!value) return null;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) invalid(`${label} phải có dạng YYYY-MM-DD.`);
    const ms = Date.parse(`${value}T00:00:00Z`);
    if (Number.isNaN(ms)) invalid(`${label} không phải ngày hợp lệ.`);
    return ms - VN_OFFSET_MS;
  };
  const start = day(filter.from, "Từ ngày");
  const endDay = day(filter.to, "Đến ngày");
  if (start !== null && endDay !== null && start > endDay) invalid("Từ ngày phải trước hoặc bằng Đến ngày.");
  const end = endDay === null ? null : endDay + 24 * 60 * 60 * 1000;
  return logs.filter((item) => {
    const at = Date.parse(item.created_at);
    if (start !== null && at < start) return false;
    if (end !== null && at >= end) return false;
    return !filter.user_id || item.user_id === filter.user_id;
  });
}

function invalid(message: string): never {
  fail(422, "INVALID_REQUEST", message);
}

function applySchemaPatch(item: AdminSchemaItem, body: AdminSchemaPatch, user: Me): AdminSchemaItem {
  const keys = Object.keys(body).filter((k) => k !== "id");
  if (keys.length === 0) invalid("Cần ít nhất một trường thay đổi.");
  const unknown = keys.find((k) => !(SCHEMA_PATCH_FIELDS as readonly string[]).includes(k));
  if (unknown) invalid(`Trường "${unknown}" không được phép cập nhật.`);
  if (body.business_name_vi !== undefined && typeof body.business_name_vi !== "string") invalid("Tên nghiệp vụ phải là chuỗi.");
  if (body.description_vi !== undefined && typeof body.description_vi !== "string") invalid("Mô tả phải là chuỗi.");
  if (
    body.sample_values !== undefined &&
    (!Array.isArray(body.sample_values) || body.sample_values.some((v) => typeof v !== "string"))
  ) {
    invalid("Giá trị mẫu phải là danh sách chuỗi.");
  }
  if (body.is_allowed !== undefined && typeof body.is_allowed !== "boolean") invalid("is_allowed phải là true/false.");
  if (body.is_allowed === true && PROTECTED_COLUMN_IDS.has(item.id)) {
    fail(403, "ACCESS_DENIED", "Không thể bật cột nhạy cảm/giá vốn theo chính sách.");
  }
  return {
    ...item,
    ...(body.business_name_vi !== undefined ? { business_name_vi: body.business_name_vi } : {}),
    ...(body.description_vi !== undefined ? { description_vi: body.description_vi } : {}),
    ...(body.sample_values !== undefined ? { sample_values: [...body.sample_values] } : {}),
    ...(body.is_allowed !== undefined ? { is_allowed: body.is_allowed } : {}),
    updated_by: user.id,
    updated_at: new Date().toISOString(),
  };
}

function applySettingsPatch(current: AdminSettings, body: AdminSettingsPatch): AdminSettings {
  const keys = Object.keys(body);
  if (keys.length === 0) invalid("Cần ít nhất một trường thay đổi.");
  const unknown = keys.find((k) => !(SETTINGS_FIELDS as readonly string[]).includes(k));
  if (unknown) invalid(`Trường "${unknown}" không được phép cập nhật.`);
  for (const key of SETTINGS_FIELDS) {
    const value = body[key];
    if (value !== undefined && !(Number.isSafeInteger(value) && value > 0)) {
      invalid("Giá trị cấu hình phải là số nguyên dương.");
    }
  }
  const merged: AdminSettings = { ...current, ...body };
  if (merged.hitl_threshold_bytes > merged.max_bytes_billed) {
    invalid("Ngưỡng cần duyệt phải nhỏ hơn hoặc bằng trần dung lượng quét.");
  }
  return merged;
}

// ---------------------------------------------------------------------------
// ApiClient
// ---------------------------------------------------------------------------

const LOG_CURSOR_PREFIX = "mock-cursor-";

// ---------------------------------------------------------------------------
// Duyệt mẫu AI (BE #60, FE #16): cùng luật chuyển trạng thái với BE few_shot.py
// ---------------------------------------------------------------------------

const FEW_SHOT_PAGE_SIZE = 50;
const FEW_SHOT_CURSOR_PREFIX = "mock-fs-";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function cloneFewShot(item: FewShotItem): FewShotItem {
  return {
    ...item,
    similar_example: item.similar_example ? { ...item.similar_example } : null,
    sample_rows: item.sample_rows.map((row) => ({ ...row })),
  };
}

/** Chuyển trạng thái khi đúng trạng thái trước; sai → 409 REVIEW_CONFLICT như BE. */
function reviewFewShot(
  id: string,
  before: FewShotItem["status"],
  updates: Partial<Pick<FewShotItem, "status" | "is_verified" | "approved_by">>,
): FewShotItem {
  if (!UUID_RE.test(id)) invalid("Mã mẫu không hợp lệ.");
  const item = store.fewShot.find((x) => x.id === id);
  if (!item) fail(404, "NOT_FOUND", "Không tìm thấy mẫu.");
  if (item.status !== before) {
    fail(409, "REVIEW_CONFLICT", "Trạng thái mẫu đã thay đổi hoặc không hợp lệ. Vui lòng tải lại.");
  }
  Object.assign(item, updates, { updated_at: new Date().toISOString() });
  return cloneFewShot(item);
}

/** UUID giả cho mẫu mới (mock chạy trên trình duyệt, crypto.randomUUID có sẵn). */
function mockUuid(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `00000000-0000-4000-8000-${String(Date.now()).slice(-12).padStart(12, "0")}`;
}

/**
 * 👍 trên câu trả lời completed có dữ liệu → tạo mẫu pending (BE #60 lớp 1: không tự vào RAG).
 * SQL trùng (so sánh sau khi gộp khoảng trắng) không tạo mẫu mới.
 */
function proposeFewShot(record: QueryRecord, email: string): void {
  if (!record.sql || !record.result || record.result.rows.length === 0) return;
  const normalized = record.sql.replace(/\s+/g, " ").trim().toLowerCase();
  const duplicate = store.fewShot.find((x) => x.sql_query.replace(/\s+/g, " ").trim().toLowerCase() === normalized);
  if (duplicate) {
    if (store.fewShotOrigin.get(duplicate.id) === record.queryId) duplicate.feedback_withdrawn = false;
    return;
  }
  const id = mockUuid();
  store.fewShotOrigin.set(id, record.queryId);
  store.fewShot.push({
    id,
    original_question: record.question,
    question_vi: record.question,
    sql_query: record.sql,
    source: "feedback",
    status: "pending",
    is_verified: false,
    created_by_email: email,
    feedback_withdrawn: false,
    similar_example: null,
    sample_rows: record.result.rows.slice(0, 3).map((row) => ({ ...row })),
    approved_by: null,
    updated_at: new Date().toISOString(),
  });
}

/** Đổi 👍 thành 👎: đánh dấu đã rút lượt thích, không tự tắt mẫu đã duyệt (api_spec). */
function withdrawFewShot(queryId: string): void {
  for (const item of store.fewShot) {
    if (store.fewShotOrigin.get(item.id) === queryId) item.feedback_withdrawn = true;
  }
}

export const mockApi: ApiClient = {
  mode: "mock",

  async getMe() {
    if (authMode === "supabase") return getMeFromSupabaseSession();
    return { ...(await enter()) };
  },

  async plan(body) {
    await enter();
    const question = typeof body.question === "string" ? body.question.trim() : "";
    if (question === "") invalid("Câu hỏi không được để trống.");

    let conversation: ConversationRecord;
    if (body.conversation_id) {
      const found = store.conversations.get(body.conversation_id);
      if (!found) fail(404, "NOT_FOUND", "Không tìm thấy hội thoại.");
      conversation = found;
    } else {
      conversation = { id: nextId("c"), title: question.slice(0, 80), queryIds: [], updatedAt: Date.now() };
      store.conversations.set(conversation.id, conversation);
    }

    // Lượt trước đang hỏi làm rõ → câu này là câu trả lời, dùng luồng followUp của kịch bản đó.
    const lastId = conversation.queryIds[conversation.queryIds.length - 1];
    const last = lastId ? store.queries.get(lastId) : undefined;
    let scenario: MockScenario;
    let flow: MockFlow;
    if (last && last.snapshot.status === "clarification" && last.flow.kind === "clarification") {
      scenario = last.scenario;
      flow = last.flow.followUp;
    } else {
      scenario = matchScenario(question);
      flow = scenario.flow;
    }

    const record = createRecord(question, conversation.id, scenario, flow);
    conversation.queryIds.push(record.queryId);
    startFlow(record);
    return { query_id: record.queryId, conversation_id: conversation.id, status: "analyzing" };
  },

  async getQuery(queryId) {
    await enter();
    return getRecord(queryId).snapshot;
  },

  async subscribe(queryId, onSnapshot, signal) {
    await enter();
    const record = getRecord(queryId);
    if (signal?.aborted) return null;
    // Như SSE thật: gửi trạng thái hiện tại ngay khi kết nối.
    onSnapshot(record.snapshot);
    if (isStreamEnd(record.snapshot)) return record.snapshot;

    return new Promise<Snapshot | null>((resolve) => {
      const onAbort = () => {
        record.listeners.delete(listener);
        resolve(null);
      };
      const listener: SnapshotListener = (snapshot) => {
        onSnapshot(snapshot);
        if (isStreamEnd(snapshot)) {
          record.listeners.delete(listener);
          signal?.removeEventListener("abort", onAbort);
          resolve(snapshot);
        }
      };
      record.listeners.add(listener);
      signal?.addEventListener("abort", onAbort, { once: true });
    });
  },

  async revise(queryId, body) {
    const user = await enter();
    // US-13 AC5 (BE PR #39): chỉ Admin được sửa SQL; Analyst nhận 403, preview giữ nguyên.
    if (user.role !== "admin") {
      fail(
        403,
        "ACCESS_DENIED",
        "Chỉ quản trị viên được sửa câu SQL. Bạn có thể duyệt, hủy, hoặc hỏi lại với phạm vi hẹp hơn " +
          "(ví dụ rút ngắn khoảng thời gian).",
      );
    }
    const record = getRecord(queryId);
    const status = record.snapshot.status;
    if (status !== "ready" && status !== "awaiting_approval") {
      // KT-10 (Vũ 06/12): mock thống nhất 409 STALE_PLAN khi trạng thái không cho revise. BE cần test khi làm endpoint.
      fail(409, "STALE_PLAN", "Lượt hỏi không còn ở trạng thái sửa được SQL.");
    }
    if (body.version !== record.version) fail(409, "STALE_PLAN", "Đã có phiên bản SQL mới, vui lòng xem lại.");
    const sql = typeof body.sql === "string" ? body.sql.trim() : "";
    if (sql === "") invalid("SQL không được để trống.");

    clearTimers(record);
    record.version += 1;
    record.sql = sql;

    // O-01 + chính sách quyền: chặn trước dry-run.
    if (WRITE_SQL.test(sql) || SENSITIVE_SQL.test(sql)) {
      const message = WRITE_SQL.test(sql)
        ? "QueryPilot chỉ hỗ trợ đọc và phân tích dữ liệu, không thể thêm, sửa hoặc xóa."
        : "Bạn không có quyền xem cột này.";
      const analyzing = emit(record, progress(record, "analyzing"));
      runSteps(record, [() => ({ ...base(record), status: "blocked", error: { code: "ACCESS_DENIED", message } })]);
      return analyzing;
    }

    // Mock ước tính lại: SQL có lọc created_ym và kịch bản có bản sửa → dùng số của bản sửa.
    const flow = record.flow;
    if (flow.kind === "sql" && flow.revised && /\bcreated_ym\b/i.test(sql)) {
      record.estimatedBytes = flow.revised.estimatedBytes;
      record.result = flow.revised.result;
    }
    const analyzing = emit(record, progress(record, "analyzing"));
    runSteps(record, [() => progress(record, "generating_sql"), () => decideAfterDryRun(record)]);
    return analyzing;
  },

  async execute(body) {
    await enter();
    const record = getRecord(body.query_id);
    const current = record.snapshot;
    if (body.version !== record.version) fail(409, "STALE_PLAN", "Đã có phiên bản SQL mới, vui lòng xem lại.");
    // KT-10: execute lặp lại cùng version sau khi đã có job → trả snapshot hiện hành, dùng lại job đã ghi nhận.
    if (record.jobId !== null) return current;
    if (current.status === "awaiting_approval" && body.approved !== true) {
      fail(409, "APPROVAL_REQUIRED", "Truy vấn này cần được xác nhận trước khi chạy.");
    }
    if (current.status !== "ready" && current.status !== "awaiting_approval") {
      // KT-10 (Vũ 06/12): trạng thái không cho execute (gồm cancelled do hết hạn chưa từng chạy) → 409 STALE_PLAN.
      fail(409, "STALE_PLAN", "Lượt hỏi không ở trạng thái có thể chạy.");
    }

    clearTimers(record);
    record.jobId = nextId("job");
    const executing = emit(record, progress(record, "executing"));
    const result = record.result;
    later(record, MOCK_STEP_MS * 2, () => {
      emit(
        record,
        result
          ? {
              ...base(record),
              status: "completed",
              sql: record.sql,
              version: record.version,
              estimated_bytes: record.estimatedBytes,
              result,
            }
          : {
              ...base(record),
              status: "failed",
              error: { code: "INTERNAL_ERROR", message: "Hệ thống gặp lỗi khi xử lý, vui lòng thử lại." },
            },
      );
    });
    return executing;
  },

  async cancel(queryId, body) {
    await enter();
    const record = getRecord(queryId);
    const status = record.snapshot.status;
    if (body.version !== record.version) fail(409, "STALE_PLAN", "Đã có phiên bản SQL mới, vui lòng xem lại.");
    if (status !== "ready" && status !== "awaiting_approval") {
      // KT-10 (Vũ 06/12): cancel ngoài ready/awaiting_approval (kể cả đã cancelled) → 409 STALE_PLAN.
      fail(409, "STALE_PLAN", "Lượt hỏi không còn ở trạng thái hủy được.");
    }
    clearTimers(record);
    return emit(record, progress(record, "cancelled"));
  },

  async listConversations() {
    await enter();
    const items: ConversationSummary[] = [...store.conversations.values()]
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .map(({ id, title }) => ({ id, title }));
    return { items };
  },

  async getConversation(conversationId) {
    await enter();
    const conversation = store.conversations.get(conversationId);
    if (!conversation) fail(404, "NOT_FOUND", "Không tìm thấy hội thoại.");
    return {
      id: conversation.id,
      turns: conversation.queryIds.map((id) => getRecord(id).snapshot),
    };
  },

  async sendFeedback(body) {
    const user = await enter();
    const record = getRecord(body.query_id);
    if (body.rating !== "up" && body.rating !== "down") invalid("Đánh giá phải là up hoặc down.");
    if (record.snapshot.status !== "completed") {
      // KT-10 (Vũ 06/12): feedback trước completed → 422 INVALID_REQUEST.
      invalid("Chỉ đánh giá được câu trả lời đã hoàn thành.");
    }
    store.feedback.set(record.queryId, body.rating);
    if (body.rating === "up") proposeFewShot(record, user.email);
    else withdrawFewShot(record.queryId);
  },

  async getLogs(cursor, filter) {
    await enterAdmin();
    const logs = filterMockLogs(store.logs, filter);
    let offset = 0;
    if (cursor) {
      const parsed = cursor.startsWith(LOG_CURSOR_PREFIX) ? Number(cursor.slice(LOG_CURSOR_PREFIX.length)) : NaN;
      if (!Number.isSafeInteger(parsed) || parsed < 0) invalid("Con trỏ phân trang không hợp lệ.");
      offset = parsed;
    }
    const items = logs.slice(offset, offset + LOGS_PAGE_SIZE);
    const nextOffset = offset + LOGS_PAGE_SIZE;
    return {
      items,
      next_cursor: nextOffset < logs.length ? `${LOG_CURSOR_PREFIX}${nextOffset}` : null,
    };
  },

  async listUsers() {
    await enterAdmin();
    return { items: [...store.users].sort((a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? "")) };
  },

  async createUser(body) {
    await enterAdmin();
    const email = body.email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) invalid("Email không hợp lệ.");
    if (body.password.length < 8) invalid("Mật khẩu cần ít nhất 8 ký tự.");
    if (body.role !== "analyst" && body.role !== "admin") invalid("Vai trò chỉ được là analyst hoặc admin.");
    if (store.users.some((u) => u.email === email)) invalid("Email này đã có tài khoản.");
    store.seq += 1;
    const displayName = body.display_name?.trim() || null;
    const user: AdminUser = {
      id: `u-mock-${store.seq}`,
      email,
      ...(displayName ? { display_name: displayName } : {}),
      role: body.role,
      created_at: new Date().toISOString(),
      last_sign_in_at: null,
    };
    store.users.push(user);
    return { ...user };
  },

  async updateProfile(body) {
    const user = await enter();
    const name = body.display_name.trim();
    if (!name || name.length > 80) invalid("Tên hiển thị cần từ 1 đến 80 ký tự.");
    const updated: Me = { ...user, display_name: name };
    setMockUser(updated);
    return { ...updated };
  },

  async getLowStockAlerts() {
    await enter();
    const threshold = store.settings.low_stock_threshold;
    return {
      threshold,
      total_low_stock_products: 148,
      out_of_stock_products: 23,
      top_categories: [
        { category: "Intimates", low_stock_count: 34, out_of_stock_count: 6 },
        { category: "Jeans", low_stock_count: 27, out_of_stock_count: 5 },
        { category: "Outerwear & Coats", low_stock_count: 19, out_of_stock_count: 4 },
      ],
      sample_items: [
        {
          product_id: 10042,
          product_name: "Classic Denim Jacket",
          category: "Outerwear & Coats",
          warehouse_name: "Chicago IL",
          stock_qty: 0,
        },
        {
          product_id: 10218,
          product_name: "Slim Fit Cotton Tee",
          category: "Tops & Tees",
          warehouse_name: "Memphis TN",
          stock_qty: 1,
        },
        {
          product_id: 10509,
          product_name: "Essential Wool Scarf",
          category: "Accessories",
          warehouse_name: "New Orleans LA",
          stock_qty: 2,
        },
      ],
      checked_at: new Date().toISOString(),
    };
  },

  async listFewShot(status, cursor) {
    await enterAdmin();
    if (status !== "pending" && status !== "approved" && status !== "disabled") {
      invalid("Trạng thái lọc chỉ được là pending, approved hoặc disabled.");
    }
    const items = store.fewShot
      .filter((item) => item.status === status)
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at) || b.id.localeCompare(a.id));
    let offset = 0;
    if (cursor) {
      const parsed = cursor.startsWith(FEW_SHOT_CURSOR_PREFIX) ? Number(cursor.slice(FEW_SHOT_CURSOR_PREFIX.length)) : NaN;
      if (!Number.isSafeInteger(parsed) || parsed < 0) invalid("Con trỏ không hợp lệ.");
      offset = parsed;
    }
    const next = offset + FEW_SHOT_PAGE_SIZE;
    return {
      items: items.slice(offset, next).map(cloneFewShot),
      next_cursor: next < items.length ? `${FEW_SHOT_CURSOR_PREFIX}${next}` : null,
    };
  },

  async approveFewShot(id) {
    const user = await enterAdmin();
    return reviewFewShot(id, "pending", { status: "approved", is_verified: true, approved_by: user.id });
  },

  async rejectFewShot(id) {
    await enterAdmin();
    return reviewFewShot(id, "pending", { status: "rejected", is_verified: false });
  },

  async setFewShotVerified(id, isVerified) {
    const user = await enterAdmin();
    if (typeof isVerified !== "boolean") invalid("is_verified phải là true hoặc false.");
    return isVerified
      ? reviewFewShot(id, "disabled", { status: "approved", is_verified: true, approved_by: user.id })
      : reviewFewShot(id, "approved", { status: "disabled", is_verified: false });
  },

  async getAdminSchema() {
    await enterAdmin();
    return { items: store.schema.map((item) => ({ ...item, sample_values: [...item.sample_values] })) };
  },

  async patchAdminSchema(body) {
    const user = await enterAdmin();
    const index = store.schema.findIndex((item) => item.id === body.id);
    if (index === -1) fail(404, "NOT_FOUND", "Không tìm thấy bản ghi schema.");
    const updated = applySchemaPatch(store.schema[index], body, user);
    store.schema[index] = updated;
    return { ...updated };
  },

  async getAdminSettings() {
    await enterAdmin();
    return { ...store.settings };
  },

  async patchAdminSettings(body) {
    await enterAdmin();
    store.settings = applySettingsPatch(store.settings, body);
    return { ...store.settings };
  },
};
