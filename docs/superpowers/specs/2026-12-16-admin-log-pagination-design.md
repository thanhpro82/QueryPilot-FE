# Phân trang Nhật ký Admin

Hiển thị từng trang kết quả với nút Trang trước, số trang hiện tại và Trang sau. Mỗi trang tối đa 50 dòng theo hợp đồng GET /logs. Lưu các trang đã tải trong phiên để quay lại ngay. API chỉ trả cursor tiếp theo nên không hiển thị tổng số trang.

Lọc theo ngày hoặc tài khoản tải lại từ trang 1. Bộ lọc nhanh áp dụng trên trang hiện tại. Thẻ tổng quan vẫn tính trên các trang đã tải. Trong lúc tải, khóa thao tác đổi trang và áp bộ lọc. Nếu tải lỗi, giữ nguyên trang và cho thử lại. Detail lượt hỏi tiếp tục mở từ dòng đang xem.

Kiểm tra chuyển qua lại, trang cuối, lỗi rồi thử lại và đặt lại phân trang khi áp bộ lọc.
