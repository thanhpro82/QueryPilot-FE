/**
 * ApiClient gọi BE thật: NEXT_PUBLIC_API_BASE_URL + /api/v1, Bearer token Supabase.
 * Khung cho Sprint 2 — chưa chạy với BE thật ở FE #1.
 */

import {
  STREAM_END_STATUSES,
  type AdminSchemaItem,
  type AdminSchemaList,
  type AdminSettings,
  type AdminUser,
  type AdminUserList,
  type Conversation,
  type ConversationList,
  type FewShotItem,
  type FewShotPage,
  type LogPage,
  type LowStockAlerts,
  type Me,
  type PlanResponse,
  type Snapshot,
} from "@/types/api";
import { authorizedFetch, requestJson } from "./http";
import { readSseStream } from "./sse";
import { ApiError, type ApiClient, type SnapshotListener } from "./types";

const enc = encodeURIComponent;
const MAX_RECONNECTS = 5;

function isStreamEnd(snapshot: Snapshot): boolean {
  return STREAM_END_STATUSES.includes(snapshot.status);
}

function wait(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        resolve();
      },
      { once: true },
    );
  });
}

/**
 * Theo dõi SSE; mất kết nối thì đọc snapshot hiện hành (GET) rồi nối lại nếu còn đang xử lý
 * (api_spec mục "SSE và retry"). Lỗi HTTP (401/403/404…) ném ra cho giao diện xử lý.
 */
async function subscribeReal(
  queryId: string,
  onSnapshot: SnapshotListener,
  signal?: AbortSignal,
): Promise<Snapshot | null> {
  let last: Snapshot | null = null;

  for (let attempt = 0; attempt <= MAX_RECONNECTS; attempt += 1) {
    if (signal?.aborted) return null;
    try {
      const response = await authorizedFetch(`/query/${enc(queryId)}/events`, {
        headers: { Accept: "text/event-stream" },
        signal,
      });
      await readSseStream(
        response,
        (event) => {
          if (event.event !== "snapshot") return false;
          const snapshot = JSON.parse(event.data) as Snapshot;
          last = snapshot;
          onSnapshot(snapshot);
          return isStreamEnd(snapshot);
        },
        signal,
      );
      if (last !== null && isStreamEnd(last)) return last;
    } catch (error) {
      if (signal?.aborted) return null;
      if (error instanceof ApiError && error.status !== 0) throw error;
      // Lỗi mạng: rơi xuống đọc snapshot hiện hành.
    }

    if (signal?.aborted) return null;
    const current = await requestJson<Snapshot>(`/query/${enc(queryId)}`, { signal });
    last = current;
    onSnapshot(current);
    if (isStreamEnd(current)) return current;
    await wait(Math.min(1000 * 2 ** attempt, 8000), signal);
  }

  throw new ApiError(0, "INTERNAL_ERROR", "Mất kết nối khi theo dõi tiến trình truy vấn.");
}

export const realApi: ApiClient = {
  mode: "real",

  getMe: () => requestJson<Me>("/auth/me"),
  updateProfile: (body) => requestJson<Me>("/auth/me", { method: "PATCH", body }),
  getLowStockAlerts: (refresh) =>
    requestJson<LowStockAlerts>("/alerts/low-stock", {
      query: refresh ? { refresh: "true" } : undefined,
    }),

  plan: (body) => requestJson<PlanResponse>("/query/plan", { method: "POST", body }),
  getQuery: (queryId) => requestJson<Snapshot>(`/query/${enc(queryId)}`),
  subscribe: subscribeReal,
  revise: (queryId, body) =>
    requestJson<Snapshot>(`/query/${enc(queryId)}/revise`, { method: "POST", body }),
  execute: (body) => requestJson<Snapshot>("/query/execute", { method: "POST", body }),
  cancel: (queryId, body) =>
    requestJson<Snapshot>(`/query/${enc(queryId)}/cancel`, { method: "POST", body }),

  listConversations: () => requestJson<ConversationList>("/conversations"),
  getConversation: (conversationId) =>
    requestJson<Conversation>(`/conversations/${enc(conversationId)}`),
  sendFeedback: (body) => requestJson<void>("/feedback", { method: "POST", body }),

  getLogs: (cursor, filter) =>
    requestJson<LogPage>("/logs", {
      query: { cursor, from: filter?.from, to: filter?.to, user_id: filter?.user_id },
    }),
  listUsers: () => requestJson<AdminUserList>("/admin/users"),
  createUser: (body) => requestJson<AdminUser>("/admin/users", { method: "POST", body }),
  listFewShot: (status, cursor) =>
    requestJson<FewShotPage>("/admin/few-shot", { query: { status, cursor: cursor ?? undefined } }),
  approveFewShot: (id) => requestJson<FewShotItem>(`/admin/few-shot/${enc(id)}/approve`, { method: "POST" }),
  rejectFewShot: (id) => requestJson<FewShotItem>(`/admin/few-shot/${enc(id)}/reject`, { method: "POST" }),
  setFewShotVerified: (id, isVerified) =>
    requestJson<FewShotItem>(`/admin/few-shot/${enc(id)}`, { method: "PATCH", body: { is_verified: isVerified } }),
  getAdminSchema: () => requestJson<AdminSchemaList>("/admin/schema"),
  patchAdminSchema: (body) =>
    requestJson<AdminSchemaItem>("/admin/schema", { method: "PATCH", body }),
  getAdminSettings: () => requestJson<AdminSettings>("/admin/settings"),
  patchAdminSettings: (body) =>
    requestJson<AdminSettings>("/admin/settings", { method: "PATCH", body }),
};
