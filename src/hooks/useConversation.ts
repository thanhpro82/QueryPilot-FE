"use client";

/**
 * Quản lý MỘT hội thoại trên màn hỏi đáp (plan B3 bước 3.1, spec FE §5–§6).
 * - Giữ `conversationId` + danh sách lượt theo thứ tự thời gian (US-04, US-28).
 * - `ask` → POST /query/plan (kèm conversation_id khi đã có) → theo dõi SSE (`subscribe`).
 * - Lượt `ready`: tự gửi `execute {approved:false}` ĐÚNG 1 LẦN cho mỗi (query_id, version) (US-10 AC1).
 * - Thao tác của từng lượt (duyệt / sửa SQL / hủy / đánh giá) do useQueryTurn gọi qua `runAction`.
 * - Đo "Tổng thời gian của lượt hỏi" từ lúc gửi plan tới completed (KT-08); lượt mở lại từ lịch sử không đo.
 * - Đổi hội thoại / rời trang: hủy mọi kết nối SSE; kết quả về muộn của hội thoại cũ bị bỏ qua.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { api, isApiError } from "@/lib/api";
import { describeActionError } from "@/lib/turn-ui";
import {
  FINAL_STATUSES,
  STREAM_END_STATUSES,
  type FeedbackRating,
  type PlanRequest,
  type PreviewSnapshot,
  type Snapshot,
} from "@/types/api";

/** Thao tác đang gửi của một lượt (khóa nút tương ứng). */
export type TurnAction = "execute" | "approve" | "revise" | "cancel" | "feedback";

export interface TurnState {
  queryId: string;
  snapshot: Snapshot;
  /** performance.now() lúc gửi plan; null với lượt mở lại từ lịch sử (không đo thời gian). */
  startedAt: number | null;
  /** "Tổng thời gian của lượt hỏi" (ms), chỉ có khi lượt bắt đầu ở tab này (KT-08). */
  durationMs: number | null;
  /** KT-05: true chỉ khi CHÍNH tab này đã gửi cancel thành công. */
  cancelledByMe: boolean;
  /** KT-09: chỉ đặt sau khi POST /feedback trả 204; tải lại = null. */
  rating: FeedbackRating | null;
  /** Thao tác đang gửi (null = rảnh). */
  pending: TurnAction | null;
  /** US-13 AC4: đã gửi revise từ version này, chờ preview mới → khóa Xác nhận chạy. */
  awaitingPreviewFrom: number | null;
  /** Lỗi/thông báo của thao tác trên thẻ (tiếng Việt, không có mã lỗi). */
  notice: string | null;
  /** Lỗi gửi đánh giá. */
  feedbackError: string | null;
}

/** Lỗi ở mức màn hình (gửi câu hỏi, mở hội thoại). */
export interface ChatError {
  message: string;
  /** 429: thời điểm (Date.now) được gửi lại. */
  retryAt: number | null;
  /** 404 khi mở hội thoại → gợi ý bắt đầu hội thoại mới. */
  notFound: boolean;
}

export type LoadState = "idle" | "loading" | "loaded" | "error";

/** Khi thẻ duyệt còn mở mà SSE đã đóng: đọc lại snapshot để biết lượt đã hết hạn (G-02, KT-05). */
const APPROVAL_POLL_MS = 10_000;

function isStreamEnd(snapshot: Snapshot): boolean {
  return STREAM_END_STATUSES.includes(snapshot.status);
}

function newTurn(snapshot: Snapshot, startedAt: number | null): TurnState {
  return {
    queryId: snapshot.query_id,
    snapshot,
    startedAt,
    durationMs: null,
    cancelledByMe: false,
    rating: null,
    pending: null,
    awaitingPreviewFrom: null,
    notice: null,
    feedbackError: null,
  };
}

function toChatError(error: unknown): ChatError {
  const retryAt =
    isApiError(error) && error.status === 429 && error.retryAfter !== undefined
      ? Date.now() + error.retryAfter * 1000
      : null;
  return {
    message: describeActionError(error),
    retryAt,
    notFound: isApiError(error) && error.status === 404,
  };
}

export interface UseConversationOptions {
  /** Gọi khi lượt đầu của hội thoại mới được BE cấp conversation_id (đổi URL, tải lại sidebar). */
  onConversationCreated?: (conversationId: string) => void;
}

export function useConversation({ onConversationCreated }: UseConversationOptions = {}) {
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [turns, setTurns] = useState<TurnState[]>([]);
  const [loadState, setLoadState] = useState<LoadState>("idle");
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState<ChatError | null>(null);

  // Bản sao đồng bộ để đọc trong callback bất đồng bộ.
  const turnsRef = useRef<TurnState[]>([]);
  const conversationIdRef = useRef<string | null>(null);
  /** Tăng mỗi lần đổi hội thoại; callback của thế hệ cũ bị bỏ qua. */
  const generation = useRef(0);
  const streams = useRef(new Map<string, AbortController>());
  /** Khóa "query_id:version" đã tự execute (chống gửi 2 lần, kể cả khi React chạy effect 2 lần). */
  const autoExecuted = useRef(new Set<string>());
  const onCreatedRef = useRef(onConversationCreated);

  useEffect(() => {
    onCreatedRef.current = onConversationCreated;
  }, [onConversationCreated]);

  const commit = useCallback((next: TurnState[]) => {
    turnsRef.current = next;
    setTurns(next);
  }, []);

  const updateTurn = useCallback(
    (queryId: string, fn: (turn: TurnState) => TurnState) => {
      const current = turnsRef.current;
      if (!current.some((t) => t.queryId === queryId)) return;
      commit(current.map((t) => (t.queryId === queryId ? fn(t) : t)));
    },
    [commit],
  );

  const getTurn = useCallback(
    (queryId: string) => turnsRef.current.find((t) => t.queryId === queryId) ?? null,
    [],
  );

  const stopAll = useCallback(() => {
    for (const controller of streams.current.values()) controller.abort();
    streams.current.clear();
  }, []);


  // ------------------------------------------------------------------------
  // Nhận snapshot + tự execute + theo dõi SSE
  // ------------------------------------------------------------------------

  // Khai báo trước để applySnapshot ↔ follow ↔ autoExecute gọi lẫn nhau (gán thật trong effect bên dưới).
  const followRef = useRef<(queryId: string) => void>(() => undefined);
  const applySnapshotRef = useRef<(snapshot: Snapshot, gen: number) => void>(() => undefined);

  const autoExecute = useCallback(
    async (snapshot: PreviewSnapshot, gen: number) => {
      const key = `${snapshot.query_id}:${snapshot.version}`;
      // Giữ khóa trong lúc gọi để không gửi trùng; chỉ giữ hẳn khi execute thành công (review #7).
      if (autoExecuted.current.has(key)) return;
      autoExecuted.current.add(key);
      updateTurn(snapshot.query_id, (t) => ({ ...t, pending: "execute", notice: null }));
      try {
        const next = await api.execute({ query_id: snapshot.query_id, version: snapshot.version, approved: false });
        if (gen !== generation.current) return;
        applySnapshotRef.current(next, gen);
        followRef.current(snapshot.query_id);
      } catch (error) {
        if (gen !== generation.current) {
          autoExecuted.current.delete(key);
          return;
        }
        if (isApiError(error) && error.code === "STALE_PLAN") {
          // spec §6: tải lại snapshot hiện hành (khóa vẫn giữ trong lúc này để không tự gọi lại ngay).
          try {
            applySnapshotRef.current(await api.getQuery(snapshot.query_id), gen);
          } catch {
            // giữ thông báo bên dưới
          }
        }
        // Lỗi → bỏ khóa: snapshot ready nhận lại sau hoặc nút "Thử lại" chạy lại được cùng query_id:version.
        autoExecuted.current.delete(key);
        updateTurn(snapshot.query_id, (t) => ({ ...t, notice: describeActionError(error) }));
      } finally {
        if (gen === generation.current) updateTurn(snapshot.query_id, (t) => ({ ...t, pending: t.pending === "execute" ? null : t.pending }));
      }
    },
    [updateTurn],
  );

  const applySnapshot = useCallback(
    (snapshot: Snapshot, gen: number) => {
      if (gen !== generation.current) return;
      const now = performance.now();
      updateTurn(snapshot.query_id, (t) => {
        const isNewPreview =
          (snapshot.status === "ready" || snapshot.status === "awaiting_approval") &&
          t.awaitingPreviewFrom !== null &&
          snapshot.version > t.awaitingPreviewFrom;
        return {
          ...t,
          snapshot,
          durationMs:
            snapshot.status === "completed" && t.startedAt !== null && t.durationMs === null
              ? now - t.startedAt
              : t.durationMs,
          awaitingPreviewFrom:
            isNewPreview || FINAL_STATUSES.includes(snapshot.status) ? null : t.awaitingPreviewFrom,
        };
      });
      if (snapshot.status === "ready") void autoExecute(snapshot, gen);
    },
    [updateTurn, autoExecute],
  );

  useEffect(() => {
    applySnapshotRef.current = applySnapshot;
  }, [applySnapshot]);

  /** Nút "Thử lại" của lượt ready tự chạy bị lỗi (review #7): cùng khóa query_id:version nên không gửi trùng. */
  const retryExecute = useCallback(
    (queryId: string) => {
      const turn = getTurn(queryId);
      if (!turn || turn.pending !== null || turn.snapshot.status !== "ready") return;
      void autoExecute(turn.snapshot, generation.current);
    },
    [getTurn, autoExecute],
  );

  const follow = useCallback(
    (queryId: string) => {
      const gen = generation.current;
      streams.current.get(queryId)?.abort();
      const controller = new AbortController();
      streams.current.set(queryId, controller);
      api
        .subscribe(queryId, (snapshot) => applySnapshotRef.current(snapshot, gen), controller.signal)
        .catch((error: unknown) => {
          if (controller.signal.aborted || gen !== generation.current) return;
          updateTurn(queryId, (t) => ({ ...t, notice: describeActionError(error) }));
        })
        .finally(() => {
          if (streams.current.get(queryId) === controller) streams.current.delete(queryId);
        });
    },
    [updateTurn],
  );

  useEffect(() => {
    followRef.current = follow;
  }, [follow]);

  // Mount, hoặc Next.js hiện lại màn đã giữ trạng thái (cacheComponents giữ route cũ ở chế độ ẩn và chạy lại
  // effect khi quay lại): theo dõi tiếp các lượt chưa kết thúc stream. Rời màn → đóng mọi SSE.
  useEffect(() => {
    for (const turn of turnsRef.current) {
      if (!isStreamEnd(turn.snapshot)) follow(turn.queryId);
    }
    return stopAll;
  }, [follow, stopAll]);

  // ------------------------------------------------------------------------
  // Hội thoại: mới / mở lại / hỏi
  // ------------------------------------------------------------------------

  /** Hội thoại mới: không mang conversation_id cũ (US-04 AC3). */
  const reset = useCallback(() => {
    generation.current += 1;
    stopAll();
    conversationIdRef.current = null;
    setConversationId(null);
    commit([]);
    setLoadState("idle");
    setChatError(null);
    setSending(false);
  }, [commit, stopAll]);

  /** Mở lại hội thoại (US-28 AC2): turns đúng thứ tự; lượt cuối chưa kết thúc stream thì theo dõi tiếp. */
  const load = useCallback(
    async (id: string) => {
      generation.current += 1;
      const gen = generation.current;
      stopAll();
      conversationIdRef.current = id;
      setConversationId(id);
      commit([]);
      setChatError(null);
      setSending(false);
      setLoadState("loading");
      try {
        const conversation = await api.getConversation(id);
        if (gen !== generation.current) return;
        commit(conversation.turns.map((snapshot) => newTurn(snapshot, null)));
        setLoadState("loaded");
        const last = conversation.turns[conversation.turns.length - 1];
        if (!last) return;
        if (!isStreamEnd(last)) followRef.current(last.query_id);
        // Quyết định B3 số 3: lượt cuối đang ready → vẫn tự execute 1 lần (execute lặp an toàn theo api_spec).
        else if (last.status === "ready") applySnapshotRef.current(last, gen);
      } catch (error) {
        if (gen !== generation.current) return;
        setLoadState("error");
        setChatError(toChatError(error));
      }
    },
    [commit, stopAll],
  );

  /** Gửi câu hỏi (hoặc câu trả lời làm rõ / chip gợi ý) cùng conversation_id hiện tại. Trả true nếu BE nhận. */
  const ask = useCallback(
    async (question: string): Promise<boolean> => {
      const text = question.trim();
      if (text === "" || sending) return false;
      const gen = generation.current;
      const currentId = conversationIdRef.current;
      setSending(true);
      setChatError(null);
      const startedAt = performance.now();
      try {
        const body: PlanRequest = currentId ? { question: text, conversation_id: currentId } : { question: text };
        const planned = await api.plan(body);
        if (gen !== generation.current) return false;
        const first: Snapshot = {
          query_id: planned.query_id,
          conversation_id: planned.conversation_id,
          question: text,
          status: planned.status,
        };
        commit([...turnsRef.current, newTurn(first, startedAt)]);
        if (!currentId) {
          conversationIdRef.current = planned.conversation_id;
          setConversationId(planned.conversation_id);
          setLoadState("loaded");
          onCreatedRef.current?.(planned.conversation_id);
        }
        followRef.current(planned.query_id);
        return true;
      } catch (error) {
        if (gen === generation.current) setChatError(toChatError(error));
        return false;
      } finally {
        if (gen === generation.current) setSending(false);
      }
    },
    [commit, sending],
  );

  /**
   * Chạy một thao tác của lượt: khóa nút (pending), xóa thông báo cũ, bắt lỗi thành câu tiếng Việt.
   * 409 STALE_PLAN → tải lại snapshot (spec §6). Trả true nếu thành công.
   */
  const runAction = useCallback(
    async (queryId: string, action: TurnAction, fn: () => Promise<Snapshot | void>): Promise<boolean> => {
      const gen = generation.current;
      const turn = getTurn(queryId);
      if (!turn || turn.pending !== null) return false;
      updateTurn(queryId, (t) => ({
        ...t,
        pending: action,
        ...(action === "feedback" ? { feedbackError: null } : { notice: null }),
      }));
      try {
        const result = await fn();
        if (gen !== generation.current) return false;
        if (result) applySnapshotRef.current(result, gen);
        return true;
      } catch (error) {
        if (gen !== generation.current) return false;
        const message = describeActionError(error);
        if (action === "feedback") {
          updateTurn(queryId, (t) => ({ ...t, feedbackError: message }));
          return false;
        }
        if (isApiError(error) && error.code === "STALE_PLAN") {
          try {
            const fresh = await api.getQuery(queryId);
            if (gen !== generation.current) return false;
            applySnapshotRef.current(fresh, gen);
            // Lượt đã kết thúc (vd. hết hạn duyệt) → thẻ cancelled tự hiện "Lượt đã kết thúc.", không cần thông báo thêm.
            updateTurn(queryId, (t) => ({ ...t, awaitingPreviewFrom: null, notice: fresh.status === "cancelled" ? null : message }));
            if (!isStreamEnd(fresh)) followRef.current(queryId);
            return false;
          } catch {
            // rơi xuống hiện thông báo
          }
        }
        updateTurn(queryId, (t) => ({ ...t, awaitingPreviewFrom: null, notice: message }));
        return false;
      } finally {
        if (gen === generation.current) updateTurn(queryId, (t) => ({ ...t, pending: null }));
      }
    },
    [getTurn, updateTurn],
  );

  // ------------------------------------------------------------------------
  // Thẻ duyệt còn mở: đọc lại snapshot định kỳ để thấy lượt hết hạn (G-02)
  // ------------------------------------------------------------------------

  const lastTurn = turns[turns.length - 1] ?? null;
  const pollQueryId =
    lastTurn && lastTurn.snapshot.status === "awaiting_approval" && lastTurn.pending === null ? lastTurn.queryId : null;

  useEffect(() => {
    if (!pollQueryId) return;
    const gen = generation.current;
    const timer = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      api
        .getQuery(pollQueryId)
        .then((snapshot) => {
          const turn = getTurn(pollQueryId);
          // Chỉ cập nhật khi lượt đã đổi trạng thái và không có thao tác đang gửi.
          if (turn && turn.pending === null && snapshot.status !== turn.snapshot.status) {
            applySnapshotRef.current(snapshot, gen);
          }
        })
        .catch(() => {
          // Lỗi đọc định kỳ: bỏ qua, thao tác của người dùng sẽ báo lỗi nếu có.
        });
    }, APPROVAL_POLL_MS);
    return () => clearInterval(timer);
  }, [pollQueryId, getTurn]);

  return {
    conversationId,
    turns,
    lastTurn,
    loadState,
    sending,
    chatError,
    clearChatError: () => setChatError(null),
    ask,
    load,
    reset,
    runAction,
    retryExecute,
    updateTurn,
    follow,
  };
}

export type ConversationController = ReturnType<typeof useConversation>;
