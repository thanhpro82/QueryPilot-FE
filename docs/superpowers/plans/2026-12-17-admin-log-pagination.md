# Kế hoạch phân trang

1. Kiểm thử chuyển trang, đổi số dòng, lọc lại, lỗi mạng và hết dữ liệu.
2. Chia mỗi lô 50 dòng thành các trang nhỏ, dùng lại lô đã tải. Chỉ gọi tiếp khi vượt lô cuối.
3. Kiểm tra giao diện hẹp và rộng, chạy npm run verify.
4. Dùng chung bước tải trang đầu cho lọc và làm mới. Kiểm tra cursor mới, lỗi mạng, số dòng và bộ lọc đang dùng.
