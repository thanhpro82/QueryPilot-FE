# CLAUDE.md — Hướng dẫn cho AI Coding Agent (`QueryPilot-FE`)

Tài liệu này quy định bối cảnh dự án, nguyên tắc **Spec-Driven** và cơ chế tự động ghi log cho mọi AI Agent (Antigravity, Claude Code, Cursor, Codex, Gemini) khi làm việc trên repository **`QueryPilot-FE`**.

---

## 1. Bối cảnh & Liên kết Giữa 2 Repository

**QueryPilot (`DATA-01`)** gồm 2 repository hoạt động đồng bộ:
- **`QueryPilot-FE` (Repo này):** Ứng dụng Web Next.js + TypeScript + Recharts + Supabase Auth, triển khai trên Vercel.
- **`QueryPilot-BE` (`../QueryPilot-BE` hoặc `https://github.com/thanhpro82/QueryPilot-BE`):** Backend FastAPI + LangGraph + LlamaIndex + BigQuery, đồng thời là nơi giữ **bộ tài liệu gốc (`docs/PRD.md`, `docs/delivery_plan.md`, `docs/api_spec.md`, `docs/safety_and_hitl.md`)**.

---

## 2. Quy tắc Spec-Driven Khi Code Giao diện

1. **Khớp 100% Hợp đồng API với Backend:**
   - Trước khi viết types, services gọi API hoặc dữ liệu mock, bắt buộc kiểm tra hợp đồng trong `QueryPilot-BE/docs/api_spec.md` (nếu mở chung workspace `QueryPilot` thì đọc trực tiếp `../QueryPilot-BE/docs/api_spec.md`).
   - Không tự ý đặt lệch tên trường JSON giữa FE và BE.
2. **Quy trình 3 bước cho tính năng lớn (Superpowers Workflow):**
   - **Bước 1 — Brainstorm & Spec:** Chốt luồng màn hình và các trạng thái giao diện (loading, câu hỏi mơ hồ hỏi lại, chờ xác nhận SQL **HITL**, vượt ngưỡng chi phí quét, lỗi mạng) vào `docs/superpowers/specs/YYYY-MM-DD-<ten-task>-design.md`.
   - **Bước 2 — Plan:** Chia bước triển khai vào `docs/superpowers/plans/YYYY-MM-DD-<ten-task>.md`.
   - **Bước 3 — Code & Kiểm chứng:** TypeScript chặt chẽ (không lạm dụng `any`), giao diện responsive, hỗ trợ rõ ràng 2 vai trò `Analyst` / `Admin`, chạy `npm run lint` & `npm run build` xanh trước khi tạo PR.

---

## 3. Tự động Ghi Log Tiến độ & AI Usage — KHÔNG SỬA TAY

- **`PROGRESS.md`:** Được tự động nối thêm dòng mới sau mỗi lệnh `git commit` bởi `scripts/log_progress.py`. **Không chỉnh sửa tay `PROGRESS.md`.**
- **`.ai-log/session.jsonl`:** Được tự động thu thập bởi IDE hooks và `pre-push` hook (`scripts/log_antigravity.py --auto`). Theo `.agents/rules/ai-log-hook.md`:
  - ❌ **KHÔNG** tự gọi `scripts/log_antigravity.py` hoặc `scripts/log_manual.py` từ phía AI.
  - ❌ **KHÔNG** sửa hoặc xóa file trong `.ai-log/`.
  - ❌ **KHÔNG** bypass hook bằng `--no-verify`.
