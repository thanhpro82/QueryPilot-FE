"use client";

/**
 * Hành động trên MỘT lượt hỏi (plan B3 bước 3.1), dùng trong TurnView.
 * - approve: POST /query/execute {approved:true} với version của preview cuối (US-12 AC1); 409 APPROVAL_REQUIRED
 *   giữ thẻ duyệt (US-12 AC4); 409 STALE_PLAN tải lại snapshot (US-13 AC2, spec §6).
 * - revise: POST /query/{id}/revise; khóa Xác nhận đến khi có preview mới (US-13 AC4); kết nối lại SSE.
 * - cancel: POST /query/{id}/cancel; đánh dấu cancelledByMe (KT-05).
 * - feedback: POST /feedback; chỉ tô màu sau 204 (KT-09), đổi 👍↔👎 được (US-24 AC2).
 * Lượt `ready` tự execute trong useConversation (không qua hook này); tự chạy lỗi → nút "Thử lại" gọi
 * retryExecute (review #7, cùng khóa query_id:version nên không gửi trùng).
 */

import { useCallback } from "react";
import { api } from "@/lib/api";
import type { FeedbackRating } from "@/types/api";
import type { ConversationController, TurnState } from "./useConversation";

export function useQueryTurn(conversation: ConversationController, turn: TurnState, isLast: boolean) {
  const { runAction, retryExecute: retryExecuteTurn, updateTurn, follow, ask } = conversation;
  const { queryId, snapshot } = turn;
  const busy = turn.pending !== null;

  const approve = useCallback(async () => {
    if (snapshot.status !== "awaiting_approval") return;
    const { version } = snapshot;
    const ok = await runAction(queryId, "approve", () =>
      api.execute({ query_id: queryId, version, approved: true }),
    );
    // api_spec: kết nối lại SSE sau execute.
    if (ok) follow(queryId);
  }, [snapshot, queryId, runAction, follow]);

  const revise = useCallback(
    async (sql: string): Promise<boolean> => {
      if (snapshot.status !== "awaiting_approval" && snapshot.status !== "ready") return false;
      const { version } = snapshot;
      updateTurn(queryId, (t) => ({ ...t, awaitingPreviewFrom: version }));
      const ok = await runAction(queryId, "revise", () => api.revise(queryId, { version, sql }));
      if (ok) follow(queryId);
      return ok;
    },
    [snapshot, queryId, runAction, updateTurn, follow],
  );

  const cancel = useCallback(async () => {
    if (snapshot.status !== "awaiting_approval" && snapshot.status !== "ready") return;
    const { version } = snapshot;
    const ok = await runAction(queryId, "cancel", () => api.cancel(queryId, { version }));
    // KT-05: chỉ đánh dấu khi cancel từ chính tab này thành công.
    if (ok) updateTurn(queryId, (t) => ({ ...t, cancelledByMe: true }));
  }, [snapshot, queryId, runAction, updateTurn]);

  const sendFeedback = useCallback(
    async (rating: FeedbackRating) => {
      if (snapshot.status !== "completed") return; // US-24 AC3
      const ok = await runAction(queryId, "feedback", () => api.sendFeedback({ query_id: queryId, rating }));
      if (ok) updateTurn(queryId, (t) => ({ ...t, rating }));
    },
    [snapshot.status, queryId, runAction, updateTurn],
  );

  /** Gửi một câu mới cùng conversation_id (câu trả lời làm rõ, chip gợi ý, Hỏi lại). Chỉ lượt cuối. */
  const askFollowUp = useCallback(
    (question: string) => (isLast ? ask(question) : Promise.resolve(false)),
    [ask, isLast],
  );

  /** Lượt ready tự chạy bị lỗi: gửi lại execute {approved:false} đúng version hiện tại. */
  const retryExecute = useCallback(() => retryExecuteTurn(queryId), [retryExecuteTurn, queryId]);

  return {
    busy,
    /** Chỉ lượt cuối mới thao tác được chip / Hỏi lại / thẻ duyệt (quyết định B3 số 2). */
    interactive: isLast,
    sending: conversation.sending,
    approve,
    revise,
    cancel,
    sendFeedback,
    askFollowUp,
    retryExecute,
  };
}
