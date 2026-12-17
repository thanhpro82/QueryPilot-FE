/** Tiện ích chuỗi dùng chung (mock chọn kịch bản, nhận biết câu làm rõ). */

/** Bỏ dấu tiếng Việt + chữ thường + gộp khoảng trắng, để so khớp từ khóa. */
export function normalizeText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}
