/**
 * Câu chữ và quy tắc hiển thị TẠM cho một lượt hỏi, theo phản hồi của Vũ ngày 06/12 trong PR #4.
 * Dùng chung cho trang /dev/mocks và màn hỏi đáp (B3). Mỗi chỗ tạm có đánh dấu TODO(KT-xx).
 */

import type { ErrorCode } from "@/types/api";
import { normalizeText } from "./text";

// ---------------------------------------------------------------------------
// KT-01 · Làm rõ
// ---------------------------------------------------------------------------

/** Chip trả lời nhanh khi câu làm rõ hỏi về kỳ báo cáo (user_journey §2). */
export const PERIOD_CHIPS = ["Tháng này", "Quý này", "Năm nay", "Từ trước đến nay"] as const;

/** Từ khóa (đã bỏ dấu) cho thấy câu làm rõ đang hỏi về kỳ báo cáo. */
const PERIOD_KEYWORDS = [
  "ky bao cao",
  "khoang thoi gian",
  "thoi gian nao",
  "giai doan",
  "thang nao",
  "quy nao",
  "nam nao",
];

/**
 * TODO(KT-01): api_spec chưa trả danh sách gợi ý; FE TẠM nhận biết câu làm rõ về kỳ báo cáo
 * bằng từ khóa trong `clarification_question`. Ô nhập tự do luôn hiện; chip kỳ chỉ hiện khi hàm này trả true.
 * Khi BE có trường gợi ý thì bỏ hàm này.
 */
export function isPeriodClarification(clarificationQuestion: string): boolean {
  const q = normalizeText(clarificationQuestion);
  return PERIOD_KEYWORDS.some((k) => q.includes(k));
}

// ---------------------------------------------------------------------------
// KT-02 · Bị chặn
// ---------------------------------------------------------------------------

export interface BlockedHint {
  /** Câu gợi ý hiển thị dưới `error.message`. */
  text: string;
  /** Chip gợi ý; bấm → lượt plan mới cùng conversation_id (làm ở B3). */
  chips: readonly string[];
}

/**
 * Gợi ý theo `error.code` (Vũ: "FE có thể thêm gợi ý theo mã lỗi").
 * - COST_LIMIT → thu hẹp khoảng thời gian.
 * - ACCESS_DENIED → MỘT chỉ số đã được phép theo business_glossary (M01). Không bao giờ gợi ý
 *   chỉ số bị chặn như giá vốn M12–M14 (Q-01) hay dữ liệu cá nhân (QC-09).
 * - Mã khác → không có gợi ý.
 */
export function getBlockedHint(code: ErrorCode): BlockedHint | null {
  switch (code) {
    case "COST_LIMIT":
      return {
        text: "Hãy thu hẹp khoảng thời gian để giảm dung lượng quét.",
        chips: ["Tháng này", "Quý này", "Năm nay"],
      };
    case "ACCESS_DENIED":
      return {
        text: "Bạn có thể hỏi về chỉ số được phép, ví dụ:",
        chips: ["Doanh thu thuần tháng này"],
      };
    default:
      return null;
  }
}

// ---------------------------------------------------------------------------
// KT-05 · Lượt đã hủy / kết thúc
// ---------------------------------------------------------------------------

/**
 * `cancelled`: luôn khóa nút chạy.
 * - `cancelledByMe` = true chỉ khi CHÍNH tab này đã gửi `cancel` thành công.
 * - Mọi trường hợp khác (hết hạn, hủy ở tab khác, tải lại trang) → "Lượt đã kết thúc."
 * TODO(KT-05): chỉ hiện "Đã hết hạn" khi BE trả lý do (BE #18); chưa có tên trường nên không đặt.
 */
export function cancelledMessage(cancelledByMe: boolean): string {
  return cancelledByMe ? "Bạn đã hủy truy vấn này." : "Lượt đã kết thúc.";
}

// ---------------------------------------------------------------------------
// KT-08 · Thời gian
// ---------------------------------------------------------------------------

/**
 * FE đo từ lúc gửi `plan` tới `completed`, gồm cả thời gian chờ người dùng duyệt.
 * TODO(KT-08): muốn hiện thời gian chạy BigQuery cần BE trả thống kê.
 */
export const TURN_DURATION_LABEL = "Tổng thời gian của lượt hỏi";
