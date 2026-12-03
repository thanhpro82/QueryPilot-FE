# 📝 Worklog — QueryPilot Frontend (`QueryPilot-FE`)

> Nhật ký ghi nhận công việc hàng ngày trên nhánh giao diện **`QueryPilot-FE`**.  
> ⚠️ **Quy định bắt buộc:** Mọi Pull Request gộp vào nhánh `develop` đều phải cập nhật dòng kết quả công việc tương ứng vào bảng dưới đây (được kiểm tra tự động bởi GitHub Actions `pr-governance.yml`). Lịch sử từng commit chi tiết được tự động ghi tại [`PROGRESS.md`](PROGRESS.md).

---

## 2026-12-03 (Ngày 1 — Khởi tạo & Chuẩn hóa Quy trình Tự động)

| Thành viên | Công việc thực hiện | Trạng thái | Đầu ra / Bằng chứng | Thời lượng |
| :--- | :--- | :--- | :--- | :--- |
| Nguyễn Tuấn Thành | Khởi tạo repository `QueryPilot-FE`, cấu hình luật Spec-Driven & Git Hooks tự động ghi `PROGRESS.md` + `.ai-log/` | ✅ Done | `README.md`, `CLAUDE.md`, `PROGRESS.md` | 1.0h |
| Nguyễn Tuấn Thành | Bổ sung cơ chế AI tự động chạy `setup_hooks` khi mới clone, chặn push thẳng `main`/`develop` và bot kiểm tra `WORKLOG.md` trên PR | ✅ Done | `.agents/rules/workflow-and-worklog.md`, `.github/workflows/pr-governance.yml` | 0.5h |
