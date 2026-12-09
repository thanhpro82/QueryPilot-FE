"use client";

import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useQueryTurn } from "@/hooks/useQueryTurn";
import type { ConversationController, TurnState } from "@/hooks/useConversation";
import { formatDuration } from "@/lib/format";
import { cancelledMessage, PROGRESS_TEXT, readyText, TURN_DURATION_LABEL } from "@/lib/turn-ui";
import { ApprovalCard } from "./ApprovalCard";
import { BlockedCard } from "./BlockedCard";
import { ClarificationCard } from "./ClarificationCard";
import { FailedCard } from "./FailedCard";
import { ResultView } from "./ResultView";
import { SqlPreview } from "./SqlPreview";
import { StatusBubble } from "./StatusBubble";

interface TurnViewProps {
  conversation: ConversationController;
  turn: TurnState;
  /** Chỉ lượt cuối của hội thoại được thao tác chip / Hỏi lại / thẻ duyệt (quyết định B3 số 2). */
  isLast: boolean;
}

/**
 * Một lượt hỏi: câu hỏi của người dùng (bên phải) + khối trả lời (bên trái) theo `status`
 * (user_journey §2, spec FE §6). Không có nút chạy ở blocked / failed / cancelled.
 */
export function TurnView({ conversation, turn, isLast }: TurnViewProps) {
  const actions = useQueryTurn(conversation, turn, isLast);
  const { snapshot } = turn;
  const canAsk = actions.interactive && !actions.sending;

  let body;
  switch (snapshot.status) {
    case "analyzing":
    case "generating_sql":
    case "executing":
      body = <StatusBubble text={PROGRESS_TEXT[snapshot.status]} />;
      break;
    case "ready": {
      // US-10 AC1: tự chạy, không có nút; Xem SQL thu gọn (US-10 AC2).
      // Review #7: tự chạy lỗi → dừng spinner, hiện "Thử lại" (ô Gửi đang khóa ở ready nên cần lối ra).
      const executeFailed = turn.notice !== null && turn.pending === null;
      body = (
        <StatusBubble text={readyText(snapshot.estimated_bytes)} spinning={!executeFailed}>
          <SqlPreview sql={snapshot.sql} />
          {executeFailed && actions.interactive && (
            <Button size="sm" variant="secondary" className="w-fit" onClick={actions.retryExecute}>
              Thử lại
            </Button>
          )}
        </StatusBubble>
      );
      break;
    }
    case "clarification":
      body = (
        <ClarificationCard
          question={snapshot.clarification_question}
          interactive={canAsk}
          onAnswer={actions.askFollowUp}
        />
      );
      break;
    case "awaiting_approval":
      body = (
        <ApprovalCard
          snapshot={snapshot}
          pending={turn.pending}
          awaitingPreview={turn.awaitingPreviewFrom !== null}
          interactive={actions.interactive}
          onApprove={actions.approve}
          onRevise={actions.revise}
          onCancel={actions.cancel}
        />
      );
      break;
    case "completed":
      body = (
        <ResultView
          snapshot={snapshot}
          rating={turn.rating}
          feedbackPending={turn.pending === "feedback"}
          feedbackError={turn.feedbackError}
          onFeedback={actions.sendFeedback}
        />
      );
      break;
    case "blocked":
      body = <BlockedCard snapshot={snapshot} interactive={canAsk} onAsk={actions.askFollowUp} />;
      break;
    case "failed":
      body = <FailedCard interactive={canAsk} onRetry={() => actions.askFollowUp(snapshot.question)} />;
      break;
    case "cancelled":
      // KT-05: "Bạn đã hủy truy vấn này." chỉ khi tab này gửi cancel thành công; còn lại "Lượt đã kết thúc.".
      body = <StatusBubble text={cancelledMessage(turn.cancelledByMe)} spinning={false} />;
      break;
    default: {
      const unreachable: never = snapshot;
      body = unreachable;
    }
  }

  // Trạng thái đang xử lý đã có spinner + chữ trong bong bóng → không thêm badge (tránh lặp).
  const inProgress =
    snapshot.status === "analyzing" ||
    snapshot.status === "generating_sql" ||
    snapshot.status === "executing" ||
    snapshot.status === "ready";
  const durationMs = snapshot.status === "completed" ? turn.durationMs : null;
  const framed = snapshot.status === "completed";

  return (
    <article className="flex flex-col gap-3" aria-label={`Lượt hỏi: ${snapshot.question}`}>
      <div className="flex justify-end">
        <p className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-accent px-4 py-2.5 text-sm text-on-accent">
          {snapshot.question}
        </p>
      </div>
      <div
        className={`flex min-w-0 flex-col gap-3 ${framed ? "rounded-lg border border-line bg-surface p-5 xl:p-6" : ""}`}
      >
        {!inProgress && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <StatusBadge status={snapshot.status} />
            {durationMs !== null && (
              <span className="text-xs text-muted">
                {TURN_DURATION_LABEL}: {formatDuration(durationMs)}
              </span>
            )}
          </div>
        )}
        <div className="min-w-0">{body}</div>
      </div>
      {turn.notice && <Alert tone="warning">{turn.notice}</Alert>}
    </article>
  );
}
