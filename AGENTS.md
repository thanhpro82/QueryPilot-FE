# AGENTS.md — Quy tắc Chung cho Toàn bộ AI Coding Agents (`QueryPilot-FE`)

Mọi AI Agent làm việc trong repository này tuân thủ hướng dẫn chi tiết tại **[CLAUDE.md](CLAUDE.md)** và `.agents/rules/`:

1. **Tự động Cài Git Hooks & Tách Nhánh khi vào dự án:** Ngay đầu phiên làm việc, nếu chưa có `.git/hooks/post-commit` hoặc `.git/hooks/pre-push` thì tự chạy `scripts/setup_hooks.ps1` (Windows) hoặc `scripts/setup_hooks.sh` (macOS/Linux); luôn tạo nhánh mới từ `develop` trước khi sửa file.
2. **Đối chiếu Spec gốc bên Backend:** Bám sát `PRD.md` và hợp đồng `api_spec.md` tại `QueryPilot-BE/docs/` để đảm bảo các trường dữ liệu, luồng duyệt **HITL** và phân quyền `Analyst` / `Admin` khớp tuyệt đối.
3. **Làm việc theo nhịp Spec-Driven & Ghi `WORKLOG.md`:** Tính năng mới đi theo trình tự *Brainstorm → Spec → Plan → Code & Kiểm chứng `build`/`lint` → Ghi kết quả vào `WORKLOG.md` → Mở Pull Request về `develop`*.
4. **Tôn trọng cơ chế Auto-Log:** Không sửa tay `PROGRESS.md` hay `.ai-log/`; không gọi thủ công các script trong `scripts/log_*.py`; không bypass Git hooks bằng `--no-verify`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
