import { Ban, Check, Hourglass, LoaderCircle, Minus, X } from "lucide-react";
import type { ErrorCode, QueryStatus } from "@/types/api";

/** 5 bước hiển thị của một lượt hỏi (chỉ trình bày — suy ra từ `status`, không thêm trạng thái mới). */
export const TURN_STEPS = ["Hiểu câu hỏi", "Lập SQL", "Kiểm tra an toàn", "Ước tính chi phí", "Chạy BigQuery"] as const;

export type StepState = "done" | "active" | "waiting" | "blocked" | "stopped" | "todo";

const STATE_LABEL: Record<StepState, string> = {
  done: "đã xong",
  active: "đang chạy",
  waiting: "chờ bạn",
  blocked: "bị chặn",
  stopped: "đã dừng",
  todo: "chưa tới",
};

function fill(done: number, current: StepState | null, rest: StepState = "todo"): StepState[] {
  return TURN_STEPS.map((_, i) => (i < done ? "done" : i === done && current ? current : rest));
}

/**
 * Ánh xạ trạng thái lượt → trạng thái từng bước. `failed` trả null (không biết lỗi ở bước nào → không vẽ thanh).
 * blocked: INVALID_REQUEST dừng ở "Hiểu câu hỏi", COST_LIMIT ở "Ước tính chi phí", mã khác ở "Kiểm tra an toàn".
 */
export function stepsForStatus(status: QueryStatus, errorCode?: ErrorCode): StepState[] | null {
  switch (status) {
    case "analyzing":
      return fill(0, "active");
    case "clarification":
      return fill(0, "waiting");
    case "generating_sql":
      return fill(1, "active");
    case "awaiting_approval":
      return fill(3, "waiting");
    case "ready":
    case "executing":
      return fill(4, "active");
    case "completed":
      return fill(5, null);
    case "cancelled":
      return fill(3, "stopped", "stopped");
    case "blocked":
      if (errorCode === "INVALID_REQUEST") return fill(0, "blocked", "stopped");
      if (errorCode === "COST_LIMIT") return fill(3, "blocked", "stopped");
      return fill(2, "blocked", "stopped");
    case "failed":
      return null;
  }
}

function StepIcon({ state }: { state: StepState }) {
  const cls = "h-3.5 w-3.5";
  switch (state) {
    case "done":
      return <Check aria-hidden className={cls} strokeWidth={3} />;
    case "active":
      return <LoaderCircle aria-hidden className={`${cls} animate-spin`} strokeWidth={2.5} />;
    case "waiting":
      return <Hourglass aria-hidden className={cls} strokeWidth={2.5} />;
    case "blocked":
      return <Ban aria-hidden className={cls} strokeWidth={2.5} />;
    case "stopped":
      return <X aria-hidden className={cls} strokeWidth={2.5} />;
    default:
      return <Minus aria-hidden className={cls} strokeWidth={2.5} />;
  }
}

const DOT: Record<StepState, string> = {
  done: "border-accent bg-accent text-on-accent",
  active: "border-accent bg-accent-soft text-accent-link",
  waiting: "border-warning bg-warning-soft text-warning",
  blocked: "border-danger bg-danger-soft text-danger",
  stopped: "border-line-strong bg-surface text-muted",
  todo: "border-line-strong bg-surface text-muted",
};

/** Thanh tiến trình 5 bước: biểu tượng + chữ cho từng bước (không chỉ dựa vào màu). */
export function TurnProgress({ steps }: { steps: StepState[] }) {
  return (
    <ol aria-label="Tiến trình xử lý" className="grid grid-cols-5 gap-1">
      {TURN_STEPS.map((label, i) => {
        const state = steps[i];
        const lineDone = i > 0 && steps[i - 1] === "done" && state !== "todo" && state !== "stopped";
        return (
          <li key={label} className="relative flex min-w-0 flex-col items-center gap-1.5 text-center">
            {i > 0 && (
              <span
                aria-hidden
                style={{ right: "calc(50% + 16px)", width: "calc(100% + 0.25rem - 32px)" }}
                className={`absolute top-3 h-0.5 -translate-y-1/2 rounded-full ${lineDone ? "bg-accent" : "bg-line"}`}
              />
            )}
            <span
              className={`relative z-10 inline-flex h-6 w-6 items-center justify-center rounded-full border-2 ${DOT[state]}`}
            >
              <StepIcon state={state} />
            </span>
            <span
              className={`text-xs leading-tight ${
                state === "todo" || state === "stopped" ? "text-muted" : "font-medium text-ink"
              }`}
            >
              {label}
              <span className="sr-only">: {STATE_LABEL[state]}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
