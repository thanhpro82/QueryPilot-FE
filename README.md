# 🖥️ QueryPilot — Frontend (`DATA-01`)

> **Giao diện Web Self-Service Analytics (Next.js 16 + Recharts + Supabase Auth)**  
> Ứng dụng cho phép người dùng nghiệp vụ (`Analyst`) hỏi đáp số liệu tiếng Việt tự nhiên, duyệt truy vấn SQL trên dữ liệu lớn (**HITL**), xem **Bảng dữ liệu + Biểu đồ + Lời giải thích**, xuất file **CSV/Excel**, nhận cảnh báo tồn kho thấp, và hỗ trợ Quản trị viên (`Admin`) quản lý Schema, Cấu hình, Nhật ký và Tài khoản.

- 🌐 **Ứng dụng Online (Live Demo):** https://query-pilot-fe.vercel.app
- 🩺 **Backend API:** https://querypilot-be.onrender.com/api/v1/healthz
- 🔗 **Repository Frontend (Repo này):** [`thanhpro82/QueryPilot-FE`](https://github.com/thanhpro82/QueryPilot-FE)
- 🔗 **Repository Backend & Tài liệu Gốc (`PRD`, `API Spec`, `Delivery Plan`):** [`thanhpro82/QueryPilot-BE`](https://github.com/thanhpro82/QueryPilot-BE)
- 📅 **Thời gian thực hiện:** `03/12/2026` → `21/12/2026`

---

## 🛠️ Tech Stack Giao diện

- **Framework:** Next.js 16 (App Router, React 19, TypeScript, Tailwind CSS)
- **Trực quan hóa & Xuất dữ liệu:** Recharts (Bar, Line) + Data Table + Export CSV (UTF-8 BOM, chống CSV formula injection)
- **Xác thực & Phân quyền:** Supabase Auth (`Analyst` / `Admin`) + hồ sơ hiển thị tên/email tùy chỉnh
- **Triển khai:** Vercel (Production & Preview)

---

## ⚙️ Hướng dẫn Chạy Local

### 1. Cài đặt Git Hooks (chạy 1 lần duy nhất sau khi clone)
**Windows (PowerShell):**
```powershell
powershell -ExecutionPolicy Bypass -File scripts\setup_hooks.ps1
```
**macOS / Linux / Git Bash:**
```bash
bash scripts/setup_hooks.sh
```
Git Hooks sẽ tự động ghi nhận commit vào **[PROGRESS.md](PROGRESS.md)** và thu thập nhật ký AI vào `.ai-log/session.jsonl`.

### 2. Cài đặt & Cấu hình môi trường
```bash
npm install
cp .env.example .env.local
```
Điền các biến trong `.env.local`:
- `NEXT_PUBLIC_API_MODE=real` *(hoặc `mock` để chạy giao diện không cần Backend)*
- `NEXT_PUBLIC_API_BASE_URL=http://localhost:8000` *(hoặc `https://querypilot-be.onrender.com`)*
- `NEXT_PUBLIC_SUPABASE_URL` & `NEXT_PUBLIC_SUPABASE_ANON_KEY`

### 3. Khởi chạy & Kiểm tra
```bash
# Chạy môi trường phát triển tại http://localhost:3000
npm run dev

# Kiểm tra lint & build production
npm run lint
npm run build
```

---

## 📚 Tài liệu Tham chiếu Bắt buộc

Bộ tài liệu sản phẩm và hợp đồng kỹ thuật trung tâm đặt tại **`QueryPilot-BE/docs/`**:
- 📄 **PRD & Phạm vi P0/P1:** `QueryPilot-BE/docs/PRD.md`
- 🗓️ **Kế hoạch 18 ngày & Phân vai:** `QueryPilot-BE/docs/delivery_plan.md`
- 🔌 **Hợp đồng API & An toàn HITL:** `QueryPilot-BE/docs/api_spec.md` & `QueryPilot-BE/docs/safety_and_hitl.md`
- 🌿 **[Quy trình Git & PR tại Repo này](docs/GIT_WORKFLOW.md)**
- 📈 **[Nhật ký Commit Tự động FE (`PROGRESS.md`)](PROGRESS.md)** · 📝 **[WORKLOG FE](WORKLOG.md)**
- 📓 **Journal chung toàn đội:** cập nhật tập trung tại `QueryPilot-BE/JOURNAL.md`.
