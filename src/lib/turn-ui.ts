/**
 * Câu chữ và quy tắc hiển thị TẠM cho một lượt hỏi, theo phản hồi của Vũ ngày 06/12 trong PR #4.
 * Dùng chung cho trang /dev/mocks và màn hỏi đáp (B3). Mỗi chỗ tạm có đánh dấu TODO(KT-xx).
 */

import { isApiError } from "@/lib/api/types";
import type { ErrorCode, QueryStatus } from "@/types/api";
import { formatMiB } from "./format";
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
 * KT-01: BE #18 (08/12) chốt KHÔNG có trường gợi ý riêng — 2–3 phương án nằm ngay trong `clarification_question`
 * và FE hiển thị nguyên văn. BE giữ cụm hỏi "khoảng thời gian nào" khi thiếu kỳ, nên FE nhận biết câu làm rõ
 * về kỳ báo cáo bằng từ khóa để hiện chip kỳ. Ô nhập tự do luôn hiện; chip kỳ chỉ hiện khi hàm này trả true.
 * FE không đếm số vòng hỏi lại (BE giới hạn 2 vòng).
 */
export function isPeriodClarification(clarificationQuestion: string): boolean {
  const q = normalizeText(clarificationQuestion);
  return PERIOD_KEYWORDS.some((k) => q.includes(k));
}

// ---------------------------------------------------------------------------
// KT-02 · Bị chặn
// ---------------------------------------------------------------------------

export interface BlockedHint {
  /** Câu gợi ý hiển thị dưới `error.message`; null khi `error.message` của BE đã kèm gợi ý (BE PR #39). */
  text: string | null;
  /** Chip gợi ý; bấm → lượt plan mới cùng conversation_id (làm ở B3). */
  chips: readonly string[];
}

/**
 * Gợi ý theo `error.code` (Vũ: "FE có thể thêm gợi ý theo mã lỗi"). `error.message` của BE luôn là nội dung chính;
 * hàm này chỉ thêm gợi ý hành động bên dưới.
 * BE PR #39 (11/12): với `blocked`, `error.message` đã nêu lý do cụ thể KÈM gợi ý (api_spec "Audit và lỗi") →
 * COST_LIMIT và ACCESS_DENIED không thêm câu gợi ý của FE nữa (tránh lặp/mâu thuẫn), chỉ giữ chip hỏi nhanh.
 * - COST_LIMIT → chip thu hẹp khoảng thời gian.
 * - ACCESS_DENIED → chip MỘT chỉ số đã được phép theo business_glossary (M01). Không bao giờ gợi ý
 *   chỉ số bị chặn như giá vốn M12–M14 (Q-01) hay dữ liệu cá nhân (QC-09).
 * - INVALID_REQUEST (BE #18: hết 2 vòng hỏi lại vẫn mơ hồ; message đã nêu kết luận + phương án) → nhắc nêu rõ
 *   chỉ số, khoảng thời gian, nhóm/kênh. Không có chip (Hân chốt 08/12).
 * - Mã khác → không có gợi ý.
 */
export function getBlockedHint(code: ErrorCode): BlockedHint | null {
  switch (code) {
    case "COST_LIMIT":
      return {
        text: null,
        chips: ["Tháng này", "Quý này", "Năm nay"],
      };
    case "ACCESS_DENIED":
      return {
        text: null,
        chips: ["Doanh thu thuần tháng này"],
      };
    case "INVALID_REQUEST":
      return {
        text: "Hãy hỏi lại và nêu rõ chỉ số, khoảng thời gian và nhóm/kênh cần xem.",
        chips: [],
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

// ---------------------------------------------------------------------------
// B3 · Câu chữ theo trạng thái (user_journey §2) và lỗi thao tác (spec FE §6)
// ---------------------------------------------------------------------------

/** Câu hiển thị cho 3 trạng thái tiến trình (user_journey §2). */
export const PROGRESS_TEXT = {
  analyzing: "Đang phân tích câu hỏi…",
  generating_sql: "Đang tạo truy vấn và ước tính dung lượng quét…",
  executing: "Đang chạy truy vấn trên kho dữ liệu…",
} as const satisfies Partial<Record<QueryStatus, string>>;

/** `ready`: "Ước tính quét X MiB — dưới ngưỡng, đang chạy" (user_journey §2, §3 bước 3). */
export function readyText(estimatedBytes: number): string {
  return `Ước tính quét ${formatMiB(estimatedBytes)} — dưới ngưỡng, đang chạy`;
}

/**
 * Thẻ duyệt (US-11 AC2, user_journey §5.1).
 * KT-13 ✅ (PR #7, P0 giữ gợi ý tĩnh): snapshot `awaiting_approval` chưa có ngưỡng duyệt / trần áp dụng cho lượt và chưa có gợi ý
 * giảm dung lượng từ BE; Analyst không đọc được /admin/settings (403). FE KHÔNG ghi số ngưỡng/trần
 * (50/200 MiB chỉ là mặc định, Admin đổi được) và dùng gợi ý tĩnh dưới đây.
 */
export const APPROVAL_TITLE = "Truy vấn này cần bạn xác nhận trước khi chạy";
export const APPROVAL_REASON = "Dung lượng ước tính đạt mức cần bạn xác nhận trước khi chạy.";
export const APPROVAL_HINT = "Gợi ý: thu hẹp khoảng thời gian (ví dụ 1 quý) để giảm dung lượng quét.";

/** Thẻ lỗi dịch vụ (user_journey §2). */
export const FAILED_TITLE = "Hệ thống gặp lỗi khi xử lý";

/** Kết quả rỗng (US-07 AC3). */
export const EMPTY_RESULT_TEXT = "Không có dữ liệu cho kỳ đã chọn";

/** Khóa ô nhập khi lượt cuối đang chạy hoặc chờ duyệt (quyết định B3 số 1, Hân chốt 07/12). */
export const BUSY_STATUSES: readonly QueryStatus[] = [
  "analyzing",
  "generating_sql",
  "ready",
  "executing",
  "awaiting_approval",
];

/**
 * Lý do khóa ô nhập. FE #17 (E2E vòng 2): chỉ Admin có nút Sửa SQL (US-13 AC5) nên chỉ Admin thấy chữ "sửa".
 */
export function inputLockedReason(status: QueryStatus | null, canEditSql = false): string | null {
  if (status === null || !BUSY_STATUSES.includes(status)) return null;
  if (status !== "awaiting_approval") return "Đang xử lý câu hỏi trước, vui lòng chờ.";
  return canEditSql
    ? "Hãy xác nhận, sửa hoặc hủy truy vấn đang chờ duyệt trước khi hỏi tiếp."
    : "Hãy xác nhận chạy hoặc hủy truy vấn đang chờ duyệt trước khi hỏi tiếp.";
}

/**
 * Đổi lỗi khi gọi API thành câu tiếng Việt cho người dùng (spec FE §6). KHÔNG bao giờ trả mã lỗi (NFR-04).
 * - 403/422: hiện `message` do BE trả (BE trả tiếng Việt; spec §4 quyết định 4).
 * - 409/404/429/5xx/lỗi mạng: câu cố định của FE.
 */
export function describeActionError(error: unknown): string {
  if (!isApiError(error)) return "Hệ thống gặp lỗi khi xử lý, vui lòng thử lại.";
  if (error.status === 0) return "Không kết nối được máy chủ, vui lòng thử lại.";
  switch (error.status) {
    case 401:
      return "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.";
    case 403:
    case 422:
      return error.message || "Yêu cầu không hợp lệ.";
    case 404:
      return "Không tìm thấy hội thoại.";
    case 409:
      return error.code === "APPROVAL_REQUIRED"
        ? "Truy vấn này cần bạn xác nhận trước khi chạy."
        : "Đã có phiên bản SQL mới, vui lòng xem lại.";
    case 429:
      return error.retryAfter !== undefined
        ? `Bạn đang gửi quá nhanh, vui lòng thử lại sau ${error.retryAfter} giây.`
        : "Bạn đang gửi quá nhanh, vui lòng thử lại sau.";
    default:
      return "Hệ thống gặp lỗi khi xử lý, vui lòng thử lại.";
  }
}

// ---------------------------------------------------------------------------
// B3 · Câu hỏi mẫu ở chế độ real (Hân chốt 07/12)
// ---------------------------------------------------------------------------

/**
 * Câu hỏi mẫu "an toàn" lấy từ business_glossary.md §7 (không hỏi lại, không cần duyệt, không bị chặn).
 * Chế độ mock hiện đủ các câu của bộ mock (spec FE §9) thay cho danh sách này.
 */
export const REAL_SAMPLE_QUESTIONS: readonly string[] = [
  "Doanh thu quý 3/2025 theo danh mục?",
  "GMV tháng 9/2025 là bao nhiêu?",
  "Sản phẩm nào sắp hết hàng ở kho Chicago?",
  "Tỷ lệ hoàn trả của đồ nữ năm 2025",
];
