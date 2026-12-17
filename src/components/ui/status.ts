import type { QueryStatus } from "@/types/api";
import type { BadgeTone } from "./Badge";

/** Màu nhãn cho 10 trạng thái (dùng chung trang dev và màn chat B3). */
export const STATUS_TONE: Record<QueryStatus, BadgeTone> = {
  analyzing: "info",
  generating_sql: "info",
  clarification: "warning",
  ready: "info",
  awaiting_approval: "warning",
  executing: "info",
  completed: "success",
  cancelled: "neutral",
  blocked: "danger",
  failed: "danger",
};
