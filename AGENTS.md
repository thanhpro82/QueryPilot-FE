# AGENTS.md — Quy tắc Chung cho Toàn bộ AI Coding Agents (`QueryPilot-FE`)

Mọi AI Agent làm việc trong repository này tuân thủ hướng dẫn chi tiết tại **[CLAUDE.md](CLAUDE.md)** và `.agents/rules/`:

1. **Đối chiếu Spec gốc bên Backend:** Bám sát `PRD.md` và hợp đồng `api_spec.md` tại `QueryPilot-BE/docs/` để đảm bảo các trường dữ liệu, luồng duyệt **HITL** và phân quyền `Analyst` / `Admin` khớp tuyệt đối.
2. **Làm việc theo nhịp Spec-Driven:** Tính năng mới đi theo trình tự *Brainstorm → lưu Spec tại `docs/superpowers/specs/` → lưu Plan tại `docs/superpowers/plans/` → Code & Kiểm chứng `build`/`lint`*.
3. **Tôn trọng cơ chế Auto-Log:** Không sửa tay `PROGRESS.md` hay `.ai-log/`; không gọi thủ công các script trong `scripts/log_*.py`; không bypass Git hooks bằng `--no-verify`.
