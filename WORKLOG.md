# 📝 Worklog — QueryPilot Frontend (`QueryPilot-FE`)

> Nhật ký ghi nhận công việc hàng ngày trên nhánh giao diện **`QueryPilot-FE`**.  
> ⚠️ **Quy định bắt buộc:** Mọi Pull Request gộp vào nhánh `develop` đều phải cập nhật dòng kết quả công việc tương ứng vào bảng dưới đây (được kiểm tra tự động bởi GitHub Actions `pr-governance.yml`). Lịch sử từng commit chi tiết được tự động ghi tại [`PROGRESS.md`](PROGRESS.md).

---

## 2026-12-03 (Ngày 1 — Khởi tạo & Chuẩn hóa Quy trình Tự động)

| Thành viên | Công việc thực hiện | Trạng thái | Đầu ra / Bằng chứng | Thời lượng |
| :--- | :--- | :--- | :--- | :--- |
| Nguyễn Tuấn Thành | Khởi tạo repository `QueryPilot-FE`, cấu hình luật Spec-Driven & Git Hooks tự động ghi `PROGRESS.md` + `.ai-log/` | ✅ Done | `README.md`, `CLAUDE.md`, `PROGRESS.md` | 1.0h |
| Nguyễn Tuấn Thành | Bổ sung cơ chế AI tự động chạy `setup_hooks` khi mới clone, chặn push thẳng `main`/`develop` và bot kiểm tra `WORKLOG.md` trên PR | ✅ Done | `.agents/rules/workflow-and-worklog.md`, `.github/workflows/pr-governance.yml` | 0.5h |

---

## 2026-12-06 (Sprint 1: FE #1 — khung Next.js và mock UI)

| Thành viên | Công việc thực hiện | Trạng thái | Đầu ra / Bằng chứng | Thời lượng |
| :--- | :--- | :--- | :--- | :--- |
| Lê Thị Ngọc Hân | [#1](https://github.com/thanhpro82/QueryPilot-FE/issues/1) B0: spec + plan khung FE theo `api_spec` (bảng Khoảng trống chờ BE KT-01 → KT-10) | ✅ Done | `docs/superpowers/specs/2026-12-06-fe-skeleton-design.md`, `docs/superpowers/plans/2026-12-06-fe-skeleton.md` | 2h |
| Lê Thị Ngọc Hân | [#1](https://github.com/thanhpro82/QueryPilot-FE/issues/1) Khởi tạo Next.js 16.5 + B1: kiểu dữ liệu theo `api_spec`, lớp API mock/real + SSE, bộ mock 13 kịch bản, dữ liệu Admin, trang `/dev/mocks`, CI lint/build | 🔍 PR Draft | [PR #4](https://github.com/thanhpro82/QueryPilot-FE/pull/4) | 2h |
| Lê Thị Ngọc Hân | [#1](https://github.com/thanhpro82/QueryPilot-FE/issues/1) Cập nhật theo phản hồi KT-01 → KT-10 của Vũ: thêm `turn-ui.ts` (chip kỳ báo cáo, gợi ý theo mã lỗi, thông báo `cancelled`), nhãn cột theo glossary, mock CLAR-KY / C trả `estimated_bytes`, `max_bytes_billed` / tự kiểm tra KT-10, spec §10 thêm cột phản hồi; thống nhất merge khung trước (`Refs #1`) | ✅ Done | Commit `3335384`, [PR #4](https://github.com/thanhpro82/QueryPilot-FE/pull/4) | 1.5h |
| Lê Thị Ngọc Hân | [#1](https://github.com/thanhpro82/QueryPilot-FE/issues/1) B2: đăng nhập, `/auth/me`, phân quyền route Analyst/Admin — đã tạo nhánh `feat/fe-auth`, chuyển sang 07/12 (chờ Supabase key, làm mock trước) | ⏳ Todo | Nhánh `feat/fe-auth` | 0h |

## 2026-12-07 (Sprint 1: FE #1 — B2 đăng nhập và phân quyền)

| Thành viên | Công việc thực hiện | Trạng thái | Đầu ra / Bằng chứng | Thời lượng |
| :--- | :--- | :--- | :--- | :--- |
| Lê Thị Ngọc Hân | [#1](https://github.com/thanhpro82/QueryPilot-FE/issues/1) B2: /login (Supabase + demo), `/auth/me`, guard route, nav Analyst/Admin, 401/403, màn chưa cấp quyền (KT-11); đổi tên package `querypilot-fe`; spec §9 bảng 14 kịch bản | 🔍 Ready for review | [PR #5](https://github.com/thanhpro82/QueryPilot-FE/pull/5) | 3h |
| Lê Thị Ngọc Hân | [#1](https://github.com/thanhpro82/QueryPilot-FE/issues/1) Sửa PR B2 theo review Vũ: chế độ trộn đọc `app_metadata.role` từ phiên Supabase, khóa nháp theo ID thật; `/auth/me` 3 nhánh 401/403/mạng-5xx, màn lỗi kết nối + Thử lại; KT-11 đã chốt; thử đăng nhập Supabase thật bằng tài khoản test analyst/admin | ✅ Done | [PR #6](https://github.com/thanhpro82/QueryPilot-FE/pull/6) | 1.5h |

## 2026-12-07 (Sprint 1: FE #1 — B3 màn Hỏi đáp)

| Thành viên | Công việc thực hiện | Trạng thái | Đầu ra / Bằng chứng | Thời lượng |
| :--- | :--- | :--- | :--- | :--- |
| Lê Thị Ngọc Hân | [#1](https://github.com/thanhpro82/QueryPilot-FE/issues/1) B3: màn `/chat` đa lượt (lịch sử hội thoại, hỏi nối tiếp), thẻ làm rõ / duyệt HITL / chặn / lỗi, kết quả diễn giải + biểu đồ + bảng, đánh giá 👍/👎; 14 kịch bản mock chạy từ `/chat`; spec §6, KT-13, KT-14; commit AGENTS.md theo chốt của PM | 🔍 Ready for review | [PR #7](https://github.com/thanhpro82/QueryPilot-FE/pull/7) | 3h |

## 2026-12-08 (Sprint 1: FE #1 — B4 trang Admin)

| Thành viên | Công việc thực hiện | Trạng thái | Đầu ra / Bằng chứng | Thời lượng |
| :--- | :--- | :--- | :--- | :--- |
| Lê Thị Ngọc Hân | [#1](https://github.com/thanhpro82/QueryPilot-FE/issues/1) B4: `/admin/logs` (bảng 14 trường, Tải thêm theo `next_cursor`, lọc trên dữ liệu đã tải, 4 thẻ số liệu, hộp chi tiết), `/admin/schema` (sửa mô tả, bật/tắt cột, xử lý 403/404/422), `/admin/settings` (MiB→byte, kiểm tra ngưỡng ≤ trần); spec §7, KT-15→KT-19; 21 kịch bản thử | 🔍 Ready for review | [PR #8](https://github.com/thanhpro82/QueryPilot-FE/pull/8) | 3h |
| Lê Thị Ngọc Hân | [#1](https://github.com/thanhpro82/QueryPilot-FE/issues/1) Sửa theo review #7–#8: autoExecute cho phép chạy lại sau lỗi mạng; spec §10 chốt KT-13→KT-19; thêm `npm run verify`, `npm run demo` và VS Code task theo góp ý mentor | 🔍 Ready for review | [PR #9](https://github.com/thanhpro82/QueryPilot-FE/pull/9) | 1h |
| Lê Thị Ngọc Hân | [#1](https://github.com/thanhpro82/QueryPilot-FE/issues/1) Đồng bộ FE theo BE #18: gợi ý `INVALID_REQUEST` hiện kết luận của BE, xuống dòng ở thẻ làm rõ/bị chặn; mock CLAR, CLAR-KY theo khuôn mới, thêm CLAR-2 (hỏi lại 2 vòng rồi bị chặn) và NO-CHART; spec §6, §9, §10 (KT-20, KT-21 đề xuất sau demo) | 🔍 Ready for review | [PR #10](https://github.com/thanhpro82/QueryPilot-FE/pull/10) | 1h |

## 2026-12-08 (Sprint 1: FE #1 - Chỉnh sửa sáng tối)
| Lê Thị Ngọc Hân | [#1](https://github.com/thanhpro82/QueryPilot-FE/issues/1) Làm mới giao diện theo góp ý mentor: theme sáng/tối, font Be Vietnam Pro, cỡ chữ ≥16px; bố cục /chat, thẻ kết quả có tiến trình 5 bước, biểu đồ ngang, thẻ SQL, thước chi phí ở thẻ duyệt, menu tài khoản; sửa lỗi 2 thanh cuộn. Thêm `lucide-react` | 🔍 Ready for review | [PR #11](https://github.com/thanhpro82/QueryPilot-FE/pull/11) | 6h |

## 2026-12-09 (Sprint 1: FE #1 - Giao diện theo mockup)

| Thành viên | Công việc thực hiện | Trạng thái | Đầu ra / Bằng chứng | Thời lượng |
| :--- | :--- | :--- | :--- | :--- |
| Lê Thị Ngọc Hân | [#1](https://github.com/thanhpro82/QueryPilot-FE/issues/1) Đổi giao diện theo mockup 09/12 (chỉ FE, không đổi API): bảng màu sáng + tối navy, màn trống "Chào bạn" với thẻ gợi ý có biểu tượng đặt trên ô nhập, ô nhập dạng thẻ, sidebar có tìm hội thoại + thẻ chỉ đọc, dải chỉ số có ▲/▼ so với kỳ trước, biểu đồ vùng, trang đăng nhập navy; báo rõ khi máy chủ chưa hỗ trợ API (404); spec `2026-12-09-ui-restyle-mockup-design.md` | 🔍 Ready for review | Nhánh `feat/ui-restyle-mockup` | 2h |

## 2026-12-10 (Sprint 1: QA E2E - issue BE #36)

| Thành viên | Công việc thực hiện | Trạng thái | Đầu ra / Bằng chứng | Thời lượng |
| :--- | :--- | :--- | :--- | :--- |
| Lê Thị Ngọc Hân | [BE #36](https://github.com/thanhpro82/QueryPilot-BE/issues/36) BUG-05: cột mã ID, năm, tháng YYYYMM (`*_id`, `year`, `nam`, `*_ym`, `month` = 202507) hiển thị nguyên văn, không chèn dấu phẩy hàng nghìn và không bị cộng vào dải chỉ số; kỳ tháng YYYYMM hiển thị dạng `07/2025` (bảng, trục X, dải chỉ số); BUG-04 (phần FE): không vẽ biểu đồ khi trục X lặp giá trị (vd 12 dòng cùng "2025"), dải chỉ số chọn cột nhãn có giá trị riêng; nhận YYYYMM là kỳ thời gian | 🔍 Ready for review | Nhánh `fix/bug-05-number-format` | 1h |
| Từ Hữu Minh Vũ | Admin: trang **Tài khoản** (xem danh sách, tạo tài khoản với email, mật khẩu ban đầu, vai trò; [BE #41](https://github.com/thanhpro82/QueryPilot-BE/issues/41)); Nhật ký hiện email người hỏi/người duyệt, lọc phía server theo khoảng ngày giờ VN và theo tài khoản ([BE #40](https://github.com/thanhpro82/QueryPilot-BE/issues/40)); ẩn nút Sửa SQL với Analyst ([#14](https://github.com/thanhpro82/QueryPilot-FE/issues/14)). Mock cập nhật theo cùng hợp đồng | 🔍 Chờ review | `tsc` và `eslint` sạch; thử trên trình duyệt (mock): tạo tài khoản, báo lỗi mật khẩu ngắn, lọc 6/12 + analyst@demo đúng 10 dòng, Analyst chỉ thấy Xác nhận chạy và Hủy | 2h |

## 2026-12-11 (Sprint 2: theo BE PR #39 - chỉ Admin sửa SQL, lý do chặn rõ ràng)

| Thành viên | Công việc thực hiện | Trạng thái | Đầu ra / Bằng chứng | Thời lượng |
| :--- | :--- | :--- | :--- | :--- |
| Lê Thị Ngọc Hân | [BE PR #39](https://github.com/thanhpro82/QueryPilot-BE/pull/39) phần FE: mock `revise` trả 403 cho Analyst như BE (nút "Sửa SQL" đã được Vũ ẩn ở FE #14); thẻ bị chặn hiển thị nguyên văn `error.message`, tiêu đề `ACCESS_DENIED` trung tính "Câu hỏi bị chặn", bỏ câu gợi ý FE trùng với lời báo mới của BE (giữ chip hỏi nhanh, hết lỗi "ví dụ:" lơ lửng); [FE #14](https://github.com/thanhpro82/QueryPilot-FE/issues/14) tùy chọn: `instant = false` cho `/chat` (tách layout thành Server Component + `ChatLayoutClient`) để tắt thông báo Insight của Next.js 16 | 🔍 Ready for review | Nhánh `fix/analyst-hide-revise` | 1h |

## 2026-12-14 (Sprint 3: sửa 4 lỗi nhỏ từ E2E vòng 2 - FE #17)

| Thành viên | Công việc thực hiện | Trạng thái | Đầu ra / Bằng chứng | Thời lượng |
| :--- | :--- | :--- | :--- | :--- |
| Lê Thị Ngọc Hân | [FE #17](https://github.com/thanhpro82/QueryPilot-FE/issues/17) theo báo cáo E2E vòng 2 ([BE PR #53](https://github.com/thanhpro82/QueryPilot-BE/pull/53), [BE PR #54](https://github.com/thanhpro82/QueryPilot-BE/pull/54)): khóa "Xác nhận chạy", "Hủy", "Gửi SQL đã sửa" ngay trong lần bấm đầu; thẻ `INVALID_REQUEST` đổi tiêu đề trung tính "Chưa trả lời được câu hỏi này" và biểu tượng hỏi thay khiên đỏ; câu nhắc khi khóa ô nhập chỉ có chữ "sửa" với Admin; thêm nhãn tiếng Việt cho `created_ym`, `session_count`, `quantity_sold` và các tên cột tiếng Việt không dấu mà 41 ví dụ few-shot dạy Agent dùng (BE #48) | 🔍 Ready for review | Nhánh `fix/analyst-hide-revise`. `npm run lint` sạch, `npm run build` thành công | 1.5h |

## 2026-12-14 (Sprint 3: nút Tải CSV trên bảng kết quả - FE #18)

| Thành viên | Công việc thực hiện | Trạng thái | Đầu ra / Bằng chứng | Thời lượng |
| :--- | :--- | :--- | :--- | :--- |
| Lê Thị Ngọc Hân | [FE #18](https://github.com/thanhpro82/QueryPilot-FE/issues/18) Nút **Tải CSV** trên thanh tiêu đề "Bảng dữ liệu" (chỉ hiện khi có dòng): file UTF-8 có BOM để Excel đọc đúng tiếng Việt, escape dấu phẩy, ngoặc kép, xuống dòng theo RFC 4180, tiêu đề cột dùng nhãn tiếng Việt, giá trị giữ số thô để Excel tính được, chặn chèn công thức (ô bắt đầu bằng `=`, `+`, `-`, `@`), tên file `querypilot-YYYYMMDD-HHmm.csv`. Làm hoàn toàn ở FE, không đổi API | 🔍 Ready for review | Nhánh `feat/export-csv`. `npm run lint` sạch, `npm run build` thành công; chạy thử hàm `toCsv` bằng Node: BOM `EF BB BF`, escape và chặn công thức đúng | 1h |

## 2026-12-14 (Sprint 3: Hồ sơ hiển thị Tên + Email & Chuông cảnh báo tồn kho thấp)

| Thành viên | Công việc thực hiện | Trạng thái | Đầu ra / Bằng chứng | Thời lượng |
| :--- | :--- | :--- | :--- | :--- |
| Nguyễn Tuấn Thành | Nâng cấp `UserMenu` hiển thị **Tên đậm ở trên + Email ở dưới + Badge vai trò** kèm nút sửa tên hiển thị (`PATCH /auth/me`), bổ sung ô Họ và tên tùy chọn tại `/admin/users`, và thêm **Chuông cảnh báo tồn kho thấp (`LowStockBell`)** trên thanh điều hướng kết nối `GET /alerts/low-stock` kèm nút điền nhanh câu hỏi vào `/chat`. | 🔍 Chờ review | `src/components/auth/UserMenu.tsx`, `src/components/auth/LowStockBell.tsx`, `src/components/auth/AppNav.tsx`, `src/components/admin/AdminUsersScreen.tsx`, `src/components/chat/ChatScreen.tsx`, `src/lib/auth/*`, `src/lib/api/*`, `src/types/api.ts` | 1h |

## 2026-12-15 (Sprint 3: Cập nhật README Deliverables)

| Thành viên | Công việc thực hiện | Trạng thái | Đầu ra / Bằng chứng | Thời lượng |
| :--- | :--- | :--- | :--- | :--- |
| Nguyễn Tuấn Thành | Cập nhật `README.md` theo hiện trạng Sprint 3: bổ sung Live Demo URL (Vercel + Render), Tech Stack thực tế (Next.js 16, Export CSV, Hồ sơ, Chuông tồn kho) và hướng dẫn chạy local (`npm install`, `.env.local`, `npm run dev/lint/build`). | 🔍 Chờ review | `README.md` | 0.2h |

## 2026-12-15 (Sprint 3: màn Admin Duyệt mẫu AI - FE #16)

| Thành viên | Công việc thực hiện | Trạng thái | Đầu ra / Bằng chứng | Thời lượng |
| :--- | :--- | :--- | :--- | :--- |
| Lê Thị Ngọc Hân | [FE #16](https://github.com/thanhpro82/QueryPilot-FE/issues/16) theo [BE #60](https://github.com/thanhpro82/QueryPilot-BE/issues/60) và `api_spec.md` mục "Duyệt ví dụ SQL từ phản hồi": trang `/admin/few-shot` (mục **Duyệt mẫu AI**, chỉ Admin) với 3 tab Chờ duyệt / Đang dùng / Đã tắt; mỗi mẫu lấy **câu AI sẽ học** (`question_vi`) làm tiêu đề, kèm "Người dùng gõ (lượt cuối)" khi khác (luồng hỏi lại có `original_question` chỉ là "Năm nay", đã thử với BE thật), email người bấm 👍, nguồn, cờ đã rút 👍, mẫu gần giống kèm độ giống, SQL đầy đủ và tối đa 3 dòng kết quả mẫu; nút **Duyệt**, **Từ chối** (hỏi xác nhận vì không khôi phục được), công tắc tắt/bật lại 1 chạm; khóa bấm đúp; 409 `REVIEW_CONFLICT` báo và tải lại danh sách; thêm mã lỗi `REVIEW_CONFLICT`, `SERVICE_UNAVAILABLE` để giữ lời báo tiếng Việt của BE; mock: dữ liệu mẫu và lượt 👍 tạo mẫu chờ duyệt | 🔍 Ready for review | Nhánh `feat/admin-few-shot-review`. `npm run lint` sạch, `npm run build` thành công | 3h |
| Lê Thị Ngọc Hân | [FE #16](https://github.com/thanhpro82/QueryPilot-FE/issues/16) Sửa theo review của Vũ trên PR #23: bỏ phản hồi GET cũ theo từng tab (không ghi đè trạng thái sau khi duyệt/tắt/bật), tải lại danh sách sau khi lưu, với 409 chỉ báo "đã tải lại" khi tải xong thật; đổi lời thông báo duyệt/bật lại thành "Mẫu đã bật; AI có thể dùng cho câu hỏi phù hợp"; thêm Vitest và 2 test (GET cũ về muộn, 409) | 🔍 Ready for review | Nhánh `feat/admin-few-shot-review`. Hai test đều fail trên bản cũ, pass trên bản mới. `npm run verify` (lint, test, build) đạt | 1h |

## 2026-12-16 · Nhật ký hiệu năng Admin

| Thành viên | Công việc thực hiện | Trạng thái | Đầu ra / Bằng chứng | Thời lượng |
| --- | --- | --- | --- | --- |
| Vũ | Hiển thị token và thời gian từng bước trong chi tiết lượt hỏi theo GET /logs | Đã kiểm tra local | npm run verify đạt, 4 test qua. Edge 1366 và 375 px, kiểm thử 8 bước giả lập. Lượt thật 6 bước khớp API, 10.694 token và 29,05 giây. | — |

## 2026-12-16 · Phân trang Nhật ký Admin

| Thành viên | Công việc thực hiện | Trạng thái | Đầu ra / Bằng chứng | Thời lượng |
| --- | --- | --- | --- | --- |
| Vũ | Đổi Tải thêm thành Trang trước, số trang và Trang sau. Giữ cursor theo bộ lọc. | Đã kiểm tra local | npm run verify đạt, gồm lint, 3 test và build. | — |

## 2026-12-17 · Sửa L1, L2 từ UAT online (BE #62)

| Thành viên | Công việc thực hiện | Trạng thái | Đầu ra / Bằng chứng | Thời lượng |
| --- | --- | --- | --- | --- |
| Lê Thị Ngọc Hân | L1: bấm Đăng xuất xóa phiên trên trình duyệt trước, rồi mới gọi máy chủ thu hồi phiên (`signOut` scope `local`). Trước đây tải lại trang lúc chờ Supabase, hoặc mạng lỗi, vẫn còn đăng nhập. L2: thêm nhãn "Danh mục" cho `danh_muc` và "Số lượng sản phẩm" cho `so_luong_san_pham`, áp dụng cho bảng kết quả và CSV | Đã kiểm tra local | Thêm `auth-store.test.ts` (client supabase-js thật, kiểm tra phiên đã xóa trước khi máy chủ trả lời và khi mạng lỗi) và `columns.test.ts`; cả 4 test fail trước khi sửa. `npm test` 9 test qua, lint sạch, build đạt | — |

## 2026-12-17 · Nút Tải lại ở màn Nhật ký Admin

| Thành viên | Công việc thực hiện | Trạng thái | Đầu ra / Bằng chứng | Thời lượng |
| --- | --- | --- | --- | --- |
| Lê Thị Ngọc Hân | Thêm nút "Tải lại" cuối hàng lọc ngày và tài khoản. Bấm sẽ lấy lại trang đầu với bộ lọc đang áp dụng và về Trang 1. Lỗi thì giữ bảng cũ, báo "Không tải được nhật ký" | Đã kiểm tra local | Thêm 1 test trong `AdminLogsScreen.test.tsx`, test fail trước khi sửa. `npm test` 10 test qua, lint sạch, build đạt. Đã xem giao diện ở chế độ mock | — |

## 17/12/2026 · Nhật ký Admin

| Thành viên | Công việc thực hiện | Trạng thái | Đầu ra / Bằng chứng | Thời lượng |
| --- | --- | --- | --- | --- |
| Vũ | Tiếp nối FE #25, chọn 10, 25 hoặc 50 dòng và chuyển trang theo số. | Đã kiểm tra local | npm run verify đạt 6 test, lint và build. [Chrome 620 và 294 px với dữ liệu mẫu](docs/reports/admin-pagination-2026-12-17.png). | — |
| Vũ | FE #27 · Thêm nút Làm mới nhật ký, giữ bộ lọc và số dòng, tải lại trang đầu. | Đã kiểm tra local | npm run verify đạt lint, 8 test và build. Kiểm tra bảng trống, tải lỗi và thay cursor khi tải thành công. | — |
| Vũ | Đồng bộ FE #27 với #28, dùng một nút Tải lại với phân trang. | Đã kiểm tra local | npm run verify đạt lint, 13 test gồm 5 test nhật ký và build. | — |

## 2026-12-17 · Sửa nốt L2 sau khi QA kiểm lại (BE #62)

| Thành viên | Công việc thực hiện | Trạng thái | Đầu ra / Bằng chứng | Thời lượng |
| --- | --- | --- | --- | --- |
| Lê Thị Ngọc Hân | Thêm nhãn cho 2 biến thể cột QA gặp: `so_san_pham` → "Số sản phẩm", `so_luong_san_pham_hien_co` → "Số lượng sản phẩm hiện có". Cột chưa có nhãn: bỏ dấu gạch dưới, viết hoa chữ đầu thay vì hiện tên kỹ thuật | Đã kiểm tra local | Thêm 2 test vào `columns.test.ts`. `npm test` 15 test qua sau khi rebase lên `develop`, lint sạch, build đạt | — |
