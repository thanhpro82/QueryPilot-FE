# Đổi giao diện theo mockup 09/12 (chỉ FE)

**Mockup:** "QueryPilot UI mockup", Hân duyệt 09/12, 4 màn: màn trống sáng, thẻ kết quả sáng, thẻ kết quả tối navy, đăng nhập.
**Phạm vi:** chỉ phần hiển thị. Không đổi API, kiểu dữ liệu, hook hay luồng trạng thái; BE không phải sửa gì.

## Quyết định

| Chủ đề | Quyết định |
| :--- | :--- |
| Màu | Sáng: nền `#F7F8FC`, bề mặt trắng, chữ `#0F172A`. Tối navy: nền `#0B1020`, bề mặt `#121A2E`. Nhấn `#2563EB` ở cả hai. Đổi tập trung ở token `globals.css`; mọi cặp chữ/nền ≥ 4,5:1, viền ô nhập ≥ 3:1. |
| Màn trống `/chat` | Lời chào "Chào bạn, hôm nay bạn muốn xem số liệu gì?" (không gọi tên). Thẻ gợi ý có biểu tượng đặt **trên** ô nhập (Hân: để dưới dễ bị khuất). Ô nhập ở giữa màn; khi đã có lượt hỏi thì về đáy. |
| Ô nhập | Thẻ bo 20px, nút Gửi tròn trong thẻ; giữ nguyên Enter/Shift+Enter, khóa khi đang chạy, đếm ngược 429. |
| Sidebar | Nút "Hội thoại mới" có biểu tượng, ô "Tìm hội thoại" lọc theo tiêu đề trên danh sách đã tải (không gọi API), mục đang chọn tô nền nhấn, thẻ "Chế độ chỉ đọc" ở cuối. |
| Thẻ kết quả | Thẻ bo 16px có bóng, trượt nhẹ khi xuất hiện. Dải chỉ số: Tổng · Cao nhất · Kỳ gần nhất (▲/▼ % so với kỳ trước). Ô thứ ba chỉ hiện khi cột x là nhãn thời gian ISO và xếp tăng dần; còn lại giữ "Số dòng". Biểu đồ đường → vùng tô chuyển màu. |
| Đăng nhập | Luôn dùng bảng màu tối navy (`data-theme="dark"` cho riêng trang), quầng sáng, thẻ form nền mờ. Không dùng con số chưa kiểm chứng. |
| Chuyển động | Quả cầu "thở", thẻ trả lời trượt lên; tắt khi `prefers-reduced-motion`. |

## Để sau (cần BE)

- So sánh với cùng kỳ năm trước (cần truy vấn thêm kỳ trước).
- Chip "hỏi tiếp" do AI gợi ý theo câu hỏi (API chưa có trường).
- Thời gian chạy do BE đo (hiện FE tự đo từ lúc gửi).
