/**
 * Giữ câu hỏi đang gõ dở khi phiên hết hạn (US-01 AC3, spec FE §4).
 * - Ô nhập câu hỏi đăng ký nguồn bằng registerDraftSource.
 * - Khi 401 (sau khi đã thử làm mới phiên), AuthProvider gọi saveDraftForUser(me.id) trước khi đăng xuất.
 * - Sau khi đăng nhập lại, ô nhập đọc readDraft(me.id): chỉ khôi phục cho ĐÚNG người dùng cũ (cùng id),
 *   tránh lộ câu hỏi của người khác trên máy dùng chung.
 * - Người dùng tự bấm Đăng xuất → clearDraft (không giữ).
 * Lưu trong sessionStorage khóa `qp:draft` = {userId, text}.
 * userId luôn là me.id từ GET /auth/me (chế độ trộn = ID người dùng Supabase); chưa có me.id thì không lưu/khôi phục.
 */

export const DRAFT_KEY = "qp:draft";

type DraftSource = () => string;

let source: DraftSource | null = null;

/** Ô nhập gọi khi mount; trả hàm hủy đăng ký để gọi khi unmount. */
export function registerDraftSource(getter: DraftSource): () => void {
  source = getter;
  return () => {
    if (source === getter) source = null;
  };
}

export function saveDraftForUser(userId: string): void {
  const text = source?.().trim() ?? "";
  if (text === "") return;
  try {
    window.sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ userId, text }));
  } catch {
    // sessionStorage bị chặn: không giữ được câu đang gõ
  }
}

/** Đọc (không xóa) câu đang gõ đã lưu của đúng userId. Khác người → trả "" và xóa bản lưu. */
export function readDraft(userId: string): string {
  try {
    const raw = window.sessionStorage.getItem(DRAFT_KEY);
    if (!raw) return "";
    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      (parsed as { userId?: unknown }).userId === userId &&
      typeof (parsed as { text?: unknown }).text === "string"
    ) {
      return (parsed as { text: string }).text;
    }
    window.sessionStorage.removeItem(DRAFT_KEY);
  } catch {
    // dữ liệu hỏng → bỏ qua
  }
  return "";
}

export function clearDraft(): void {
  try {
    window.sessionStorage.removeItem(DRAFT_KEY);
  } catch {
    // bỏ qua
  }
}
