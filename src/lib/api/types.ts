/**
 * Interface chung cho lớp API (spec FE §5). Bản mock và bản real cùng cài đặt interface này,
 * giao diện chỉ gọi qua `api` trong `@/lib/api` nên đổi chế độ chỉ cần NEXT_PUBLIC_API_MODE.
 */

import type { ApiMode } from "@/lib/config";
import type {
  AdminSchemaItem,
  AdminSchemaList,
  AdminSchemaPatch,
  AdminSettings,
  AdminSettingsPatch,
  AdminUser,
  AdminUserList,
  CreateUserRequest,
  LogQuery,
  CancelRequest,
  Conversation,
  ConversationList,
  ErrorCode,
  ExecuteRequest,
  FeedbackRequest,
  FewShotItem,
  FewShotListStatus,
  FewShotPage,
  LogPage,
  LowStockAlerts,
  Me,
  PlanRequest,
  PlanResponse,
  ProfilePatchRequest,
  ReviseRequest,
  Snapshot,
} from "@/types/api";

export type SnapshotListener = (snapshot: Snapshot) => void;

export interface ApiClient {
  readonly mode: ApiMode;

  /** GET /auth/me */
  getMe(): Promise<Me>;
  /** PATCH /auth/me */
  updateProfile(body: ProfilePatchRequest): Promise<Me>;
  /** GET /alerts/low-stock */
  getLowStockAlerts(refresh?: boolean): Promise<LowStockAlerts>;

  /** POST /query/plan → 202 */
  plan(body: PlanRequest): Promise<PlanResponse>;
  /** GET /query/{query_id} */
  getQuery(queryId: string): Promise<Snapshot>;
  /**
   * GET /query/{query_id}/events (SSE). Gọi `onSnapshot` cho từng snapshot nhận được;
   * resolve bằng snapshot cuối khi stream đóng ở trạng thái kết thúc stream,
   * hoặc `null` khi bị hủy qua `signal`.
   */
  subscribe(
    queryId: string,
    onSnapshot: SnapshotListener,
    signal?: AbortSignal,
  ): Promise<Snapshot | null>;
  /** POST /query/{query_id}/revise → 202 snapshot analyzing (version mới) */
  revise(queryId: string, body: ReviseRequest): Promise<Snapshot>;
  /** POST /query/execute → 202 executing (200 nếu đã hoàn thành) */
  execute(body: ExecuteRequest): Promise<Snapshot>;
  /** POST /query/{query_id}/cancel → 200 cancelled */
  cancel(queryId: string, body: CancelRequest): Promise<Snapshot>;

  /** GET /conversations */
  listConversations(): Promise<ConversationList>;
  /** GET /conversations/{id} */
  getConversation(conversationId: string): Promise<Conversation>;
  /** POST /feedback → 204 */
  sendFeedback(body: FeedbackRequest): Promise<void>;

  /** GET /logs?cursor=&from=&to=&user_id= (Admin). Trang sau truyền nguyên next_cursor và cùng bộ lọc. */
  getLogs(cursor?: string | null, filter?: LogQuery): Promise<LogPage>;
  /** GET /admin/users (BE #41) */
  listUsers(): Promise<AdminUserList>;
  /** POST /admin/users → 201 tài khoản mới (BE #41) */
  createUser(body: CreateUserRequest): Promise<AdminUser>;
  /** GET /admin/few-shot?status=&cursor= (BE #60) */
  listFewShot(status: FewShotListStatus, cursor?: string | null): Promise<FewShotPage>;
  /** POST /admin/few-shot/{id}/approve: chỉ pending → approved (tạo vector Qwen). */
  approveFewShot(id: string): Promise<FewShotItem>;
  /** POST /admin/few-shot/{id}/reject: chỉ pending → rejected. */
  rejectFewShot(id: string): Promise<FewShotItem>;
  /** PATCH /admin/few-shot/{id}: false tắt mẫu approved, true bật lại mẫu disabled (rollback 1 chạm). */
  setFewShotVerified(id: string, isVerified: boolean): Promise<FewShotItem>;
  /** GET /admin/schema */
  getAdminSchema(): Promise<AdminSchemaList>;
  /** PATCH /admin/schema → bản ghi đã lưu */
  patchAdminSchema(body: AdminSchemaPatch): Promise<AdminSchemaItem>;
  /** GET /admin/settings */
  getAdminSettings(): Promise<AdminSettings>;
  /** PATCH /admin/settings → cấu hình sau khi lưu */
  patchAdminSettings(body: AdminSettingsPatch): Promise<AdminSettings>;
}

/**
 * Lỗi HTTP đã chuẩn hóa từ {"error":{code,message}}.
 * status = 0: lỗi mạng hoặc thiếu cấu hình (chưa tới được BE).
 */
export class ApiError extends Error {
  readonly status: number;
  readonly code: ErrorCode;
  /** Số giây đọc từ header Retry-After (429), nếu có. */
  readonly retryAfter?: number;

  constructor(status: number, code: ErrorCode, message: string, retryAfter?: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.retryAfter = retryAfter;
  }
}

export function isApiError(value: unknown): value is ApiError {
  return value instanceof ApiError;
}
