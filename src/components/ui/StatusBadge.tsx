import type { QueryStatus } from "@/types/api";
import { STATUS_LABEL_VI } from "@/lib/admin-ui";
import { Badge } from "./Badge";
import { STATUS_TONE } from "./status";

/** Badge cho 10 trạng thái một lượt hỏi: cùng màu (STATUS_TONE), cùng nhãn tiếng Việt (STATUS_LABEL_VI). */
export function StatusBadge({ status }: { status: QueryStatus }) {
  return <Badge tone={STATUS_TONE[status] ?? "neutral"}>{STATUS_LABEL_VI[status] ?? status}</Badge>;
}
