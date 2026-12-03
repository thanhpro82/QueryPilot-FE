# 🖥️ QueryPilot — Frontend (`DATA-01`)

> **Giao diện Web Self-Service Analytics (Next.js + Recharts + Supabase Auth)**  
> Ứng dụng cho phép người dùng nghiệp vụ (`Analyst`) hỏi đáp số liệu tiếng Việt tự nhiên, duyệt truy vấn SQL trên dữ liệu lớn (**HITL**), xem Bảng + Biểu đồ + Lời giải thích, và hỗ trợ Quản trị viên (`Admin`) quản lý schema & theo dõi nhật ký chi phí quét.

- 🔗 **Repository Frontend (Repo này):** [`thanhpro82/QueryPilot-FE`](https://github.com/thanhpro82/QueryPilot-FE)
- 🔗 **Repository Backend & Tài liệu Gốc (`PRD`, `API Spec`, `Delivery Plan`):** [`thanhpro82/QueryPilot-BE`](https://github.com/thanhpro82/QueryPilot-BE)
- 📅 **Thời gian thực hiện:** `03/12/2026` → `21/12/2026`

---

## 🛠️ Tech Stack Giao diện

- **Framework:** Next.js (App Router, TypeScript)
- **Trực quan hóa Dữ liệu:** Recharts (Bar, Line, Pie, KPI Cards) + Data Table
- **Xác thực & Phân quyền:** Supabase Auth (`Analyst` / `Admin`)
- **Triển khai:** Vercel

---

## ⚡ Bước Đầu Tiên Bắt Buộc Sau Khi Clone Repo

Chạy 1 lần duy nhất sau khi `git clone` để bật **Git Hooks tự động ghi nhận commit vào `PROGRESS.md`** và thu thập nhật ký AI vào `.ai-log/session.jsonl`:

**Windows (PowerShell):**
```powershell
powershell -ExecutionPolicy Bypass -File scripts\setup_hooks.ps1
```

**macOS / Linux / Git Bash:**
```bash
bash scripts/setup_hooks.sh
```

---

## 📚 Tài liệu Tham chiếu Bắt buộc

Để tránh trùng lặp và lệch phiên bản giữa 2 repo, bộ tài liệu sản phẩm và hợp đồng kỹ thuật trung tâm đặt tại **`QueryPilot-BE/docs/`**:
- 📄 **PRD & Phạm vi P0/P1:** `QueryPilot-BE/docs/PRD.md`
- 🗓️ **Kế hoạch 18 ngày & Phân vai:** `QueryPilot-BE/docs/delivery_plan.md`
- 🔌 **Hợp đồng API & An toàn HITL:** `QueryPilot-BE/docs/api_spec.md` & `safety_and_hitl.md` *(cập nhật sau Kick-off)*
- 🌿 **[Quy trình Git & PR tại Repo này](docs/GIT_WORKFLOW.md)**
- 📈 **[Nhật ký Commit Tự động FE (`PROGRESS.md`)](PROGRESS.md)**
- 📓 **Journal & Worklog chung toàn đội:** cập nhật tập trung tại `QueryPilot-BE/JOURNAL.md` và `QueryPilot-BE/WORKLOG.md`.
