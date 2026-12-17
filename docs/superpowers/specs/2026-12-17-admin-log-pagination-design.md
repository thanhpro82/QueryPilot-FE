# Phân trang nhật ký Admin

Theo US-18, giữ nguyên GET /logs và bộ lọc. Mặc định 10 dòng, chọn 10, 25 hoặc 50 rồi quay về đầu. Hiện tối đa 5 số trang trên màn rộng và 3 trên màn hẹp, đánh dấu trang hiện tại bằng vòng tròn xanh. Có nút trước, sau, đầu và cuối. Khi còn cursor, chỉ báo số dòng đã tải, chưa cho nhảy đến cuối. Lỗi tải giữ nguyên bảng và cho thử lại.

Nút Làm mới nhật ký tải lại trang đầu với bộ lọc đã áp dụng, kể cả khi bảng trống. Giữ số dòng, lọc nhanh và nội dung chưa áp dụng. Chặn thao tác tải chồng nhau. Chỉ thay dữ liệu và cursor khi thành công.
