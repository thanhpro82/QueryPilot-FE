---
description: "Quy tắc phát triển Spec-Driven và đồng bộ hợp đồng API cho QueryPilot-FE"
activation: always-on
---

# Spec-Driven Frontend Rules

1. **Khớp Hợp đồng với `QueryPilot-BE`:** Trước khi tạo hoặc sửa API client, TypeScript interfaces hoặc mock data, hãy đối chiếu tài liệu trong `QueryPilot-BE/docs/` (`PRD.md`, `api_spec.md`, `safety_and_hitl.md`). Không tự ý đổi tên trường JSON lệch với Backend.
2. **Brainstorm → Spec → Plan → Verify:** Với màn hình hoặc luồng tương tác mới, hãy lưu thiết kế ngắn tại `docs/superpowers/specs/`, lập kế hoạch tại `docs/superpowers/plans/`, xử lý đầy đủ trạng thái (loading, empty, clarification, HITL approval, error) và kiểm tra `lint`/`build` thành công trước khi hoàn tất.
3. **Bảo mật:** Không lưu service role key hoặc khóa bí mật phía client (`NEXT_PUBLIC_*` chỉ dùng cho biến thực sự công khai như Supabase URL và Anon Key).
