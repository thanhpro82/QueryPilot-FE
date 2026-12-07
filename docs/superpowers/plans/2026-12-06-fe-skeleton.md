# Plan — Khung QueryPilot-FE (FE #1)

- **Spec:** `docs/superpowers/specs/2026-12-06-fe-skeleton-design.md` · **Nhánh:** `feat/fe-skeleton` · **Hạn:** 08/12/2026
- **Nguyên tắc:** Claude viết code theo từng bước, dừng sau mỗi nhóm để Hân chạy lệnh kiểm tra. **Hân tự chạy mọi lệnh npm/git, tự commit và push.** Không sửa `README.md`, `CLAUDE.md`, `AGENTS.md`, `scripts/`, `.agents/`, `pr-governance.yml`, `WORKLOG.md`, `PROGRESS.md`, `.ai-log/`. Không `--no-verify`, không `--force`.
- **Kiểm tra chuẩn sau mỗi bước có code:** `npm run lint` và `npm run build` xanh; `git status` không có `.env`, `node_modules/`, `.next/`.
- **Commit:** có thể commit nhỏ theo từng bước dưới đây, hoặc gộp 1 commit/bước lớn theo file 09. Push sau mỗi bước lớn.

## B0 — Spec + Plan (06/12)
| # | Việc | File | Kiểm tra | Commit gợi ý |
|---|---|---|---|---|
| 0.1 | Spec + plan | 2 file trong `docs/superpowers/` | Hân đọc và duyệt | `docs(fe): spec và plan khung FE theo api_spec (#1)` |

## B1 — Khởi tạo + kiểu dữ liệu + lớp API + mock + CI (checkbox 1, 06/12 tối – 07/12 sáng)
| # | Việc | File | Kiểm tra | Commit gợi ý |
|---|---|---|---|---|
| 1.1 | Hân tạo dự án tạm: `cd D:\QueryPilot; npx create-next-app@latest fe-tmp --ts --eslint --tailwind --app --src-dir --import-alias "@/*" --use-npm` (nếu được hỏi thêm tùy chọn khác: chọn mặc định, không bật Turbopack/React Compiler nếu không chắc) | `D:\QueryPilot\fe-tmp` | `cd fe-tmp; npm run build` xanh | — |
| 1.2 | Chép vào repo: `package.json`, `package-lock.json`, `tsconfig.json`, `next.config.ts`, `eslint.config.mjs`, `postcss.config.mjs`, `src/`, `public/`. **Không chép** `README.md`, `.gitignore`, `AGENTS.md`, `CLAUDE.md`, `.git/`, `node_modules/`, `.next/`, `next-env.d.ts`. Đổi `name` trong `package.json` thành `querypilot-fe` | các file trên | `npm install`; `npm i recharts @supabase/supabase-js`; `npm run lint`; `npm run build` | `chore(fe): khởi tạo Next.js App Router, TypeScript, Tailwind, Recharts, supabase-js (#1)` |
| 1.3 | Bổ sung `.gitignore` (chỉ dòng thiếu: `*.pem`, `npm-debug.log*`, `yarn-debug.log*`, `yarn-error.log*`, `.pnpm-debug.log*`, `.vercel`); tạo `.env.example` (4 biến, giá trị rỗng, `NEXT_PUBLIC_API_MODE=mock`) | `.gitignore`, `.env.example` | `git diff .gitignore` chỉ có dòng thêm | gộp vào 1.2 |
| 1.4 | Kiểu dữ liệu theo api_spec | `src/types/api.ts` | `npx tsc --noEmit`; đối chiếu tay từng trường với `api_spec.md` | `feat(fe): kiểu dữ liệu theo api_spec (#1)` |
| 1.5 | Config + định dạng + nhãn cột. Hàm `formatUSD`, `formatPct`, `formatBytes` nhận `number \| string` (Decimal/số lớn trả chuỗi theo api_spec); nhãn/đơn vị KPI theo business_glossary, tỷ lệ thang 0–100 không nhân 100, `_pct` chỉ là dấu hiệu bổ sung (TODO KT-07) | `src/lib/config.ts`, `src/lib/format.ts`, `src/lib/columns.ts` | lint/build; trang dev 1.9 hiển thị đúng `"12345.678"` → `$12,345.68`, `12.34` (tỷ lệ) → `12.3%`, `"133245462"` → `127,07 MiB (133.245.462 byte)` | gộp vào 1.4 |
| 1.6 | Interface + HTTP + SSE + bản real (khung) | `src/lib/api/{types,http,sse,real,index}.ts` | lint/build (chưa gọi BE thật) | `feat(fe): lớp API mock/real và đọc SSE bằng fetch (#1)` |
| 1.7 | Mock: kịch bản A…EXPIRE, giả lập SSE, kiểm tra version/approved, ngưỡng byte | `src/lib/api/mock/{index,scenarios,control}.ts` | lint/build; trang dev 1.9 chạy từng mock | `feat(fe): bộ mock đủ trạng thái theo file 09 mục 4 (#1)` |
| 1.8 | Mock Admin: ≥ 120 log, cursor, schema 7 bảng (cột QC-09 và giá vốn `is_allowed=false`), settings `52428800/209715200/3` | `src/lib/api/mock/admin-data.ts` | lint/build | gộp vào 1.7 |
| 1.9 | Trang dev tạm liệt kê mock + nút giả lập lỗi HTTP (chỉ khi mode mock) | `src/app/(app)/dev/mocks/page.tsx` (tạm để ngoài guard đến B2), `src/components/ui/*` | `npm run dev` → mở `/dev/mocks`, bấm từng mock thấy chuỗi status đúng | gộp vào 1.7 |
| 1.10 | CI: PR vào `develop` chạy `npm ci`, `npm run lint`, `npm run build`, Node 20, không có biến môi trường | `.github/workflows/fe-ci.yml` | Sau khi push: tab Checks xanh | `chore(ci): kiểm tra lint và build trên PR (#1)` |
| 1.11 | Push + mở **Draft PR** `feat(fe): khung Next.js, Supabase Auth và mock UI theo api_spec (#1)`, có `Closes #1` | — | CI xanh (Worklog check đỏ là bình thường đến B5) | — |

## B2 — Supabase Auth + phân quyền (checkbox 2, 07/12 · nhánh `feat/fe-auth`)
Quyết định chi tiết ở spec §4; KT-11 ở spec §10. Đổi `name` trong `package.json` thành `querypilot-fe` (yêu cầu PM PR #4); **Hân tự chạy `npm install`** để `package-lock.json` tự cập nhật, không sửa tay.

| # | Việc | File | Kiểm tra | Commit gợi ý |
|---|---|---|---|---|
| 2.1 | Client Supabase tạo lười (chỉ khi đủ biến), mock auth (`analyst@demo`, `admin@demo`, mật khẩu `demo`, chỉ khi `mock` + thiếu Supabase, phiên trong `sessionStorage` `qp:mock-session`), lưu câu đang gõ `qp:draft`, kiểm tra `next` | `src/lib/auth/{supabase,mock-auth,draft,redirect}.ts` | lint/build không có `.env` | `feat(auth): client Supabase và đăng nhập mock có điều kiện (#1)` |
| 2.2 | Store trạng thái đăng nhập + `AuthProvider`/`useAuth`, `GET /auth/me` (chỉ `id`, `email`, `role`), gắn `configureAuth` của `http.ts`; mock 401 gọi cùng `onUnauthenticated`; `currentUser` mock mặc định `null`; root layout `lang="vi"` | `src/lib/auth/{auth-store.ts,auth-context.tsx}`, `src/lib/api/mock/{index,control}.ts`, `src/app/layout.tsx` | lint/build | gộp vào 2.1 |
| 2.3 | Trang `/login` (lỗi chung tiếng Việt, nhãn "Chế độ demo", `misconfigured` khóa form, `reason=expired`) + trang gốc chuyển hướng | `src/app/login/{page,LoginForm}.tsx`, `src/app/page.tsx` | sai email và sai mật khẩu ra **cùng** một câu; đúng → `/chat` | `feat(auth): trang đăng nhập (#1)` |
| 2.4 | Guard `(app)/layout.tsx` (skeleton, `/login?next=`), nav theo vai trò, màn `no_role` (KT-11); `(app)/admin/layout.tsx` chặn Analyst; khung `/admin/{logs,schema,settings}` gọi thử API (403 → `error.message`); khung `/chat` | `src/app/(app)/**`, `src/components/auth/*`, `src/components/admin/AdminPlaceholder.tsx`, `src/components/chat/ChatPlaceholder.tsx` | analyst không thấy "Quản trị", gõ `/admin/logs` thấy "Chức năng này chỉ dành cho Quản trị viên."; admin thấy cả hai | `feat(auth): GET /auth/me và tách điều hướng Analyst/Admin (#1)` |
| 2.5 | 401: real làm mới 1 lần; mock đăng xuất ngay; giữ câu đang gõ theo `me.id`; `/dev/mocks` có "Chuyển nhanh analyst/admin" + "Giả lập 401 ngay" | `src/components/dev/MocksDevPanel.tsx`, `src/app/(app)/dev/mocks/page.tsx` | `/chat` gõ dở → "Giả lập 401" → login có "Phiên đăng nhập đã hết hạn" → đăng nhập lại → câu còn nguyên | gộp vào 2.4 |
| 2.6 | Spec §4/§9/§10 + plan B2 | 2 file `docs/superpowers/` | đọc lại | `docs(fe): cập nhật spec và plan B2 (#1)` |
| 2.8 | Sửa theo review Vũ PR #5: chế độ trộn đọc `app_metadata.role` từ phiên Supabase (bỏ gán analyst mặc định); `/auth/me` 3 nhánh 401 / 403 hoặc role sai / mạng-5xx-mã chưa mô tả; `ConnectionErrorScreen`; nút giả lập 403/503/lỗi mạng | `src/lib/api/mock/{index,control}.ts`, `src/lib/auth/{auth-store,draft}.ts`, `src/components/auth/ConnectionErrorScreen.tsx`, `src/app/(app)/layout.tsx`, `src/app/login/LoginForm.tsx`, `src/components/dev/MocksDevPanel.tsx`, spec §4/§10 | `/dev/mocks`: "→ 403" → màn chưa được cấp quyền (chỉ có Đăng xuất); "→ 503" và "→ lỗi mạng" → màn mất kết nối, bấm "Thử lại" vào lại được; thử đăng nhập thật bằng tài khoản test (tự nhập trên trình duyệt, không ghi vào file) | `fix(auth): xử lý /auth/me theo phản hồi review và chế độ trộn đọc app_metadata (#1)` |
| 2.7 | Thử chế độ `real` thiếu Supabase: đặt `NEXT_PUBLIC_API_MODE=real` trong `.env.local` | — | login báo thiếu cấu hình, không vào được; xóa `.env.local` sau khi thử | — |

**Kịch bản thử tay B2 (mode mock):** (1) `/chat` khi chưa đăng nhập → `/login?next=%2Fchat`; (2) sai email / sai mật khẩu → cùng một câu; (3) analyst: không có "Quản trị", `/admin/logs` → màn 403; (4) admin: thấy cả hai, `/admin/logs` tải được log; (5) 401 giữ câu đang gõ; (6) Đăng xuất → `/login`, vào lại `/chat` bị chuyển về login; (7) `/login?next=//evil.com` → sau đăng nhập về `/chat`; (8) `/dev/mocks` đặt 403 rồi mở Nhật ký → màn không có quyền với message của API.

## B3 — Màn hỏi đáp (checkbox 3, 07/12 – 08/12 sáng · nhánh `feat/fe-chat`)
Quyết định B3 ở spec §6 (Hân chốt 07/12); KT-13, KT-14 ở spec §10. Không đổi lớp API, types, auth/guard B2.

| # | Việc | File | Kiểm tra | Commit gợi ý |
|---|---|---|---|---|
| 3.1 | `useConversation` (giữ `conversation_id`, danh sách lượt, plan → subscribe, tự `execute approved:false` 1 lần cho mỗi (query_id, version) ở `ready`, đo "Tổng thời gian của lượt hỏi" plan → completed — KT-08, đọc lại snapshot mỗi 10 giây khi thẻ duyệt còn mở) + `useQueryTurn` (duyệt / sửa SQL / hủy / đánh giá, 409 → tải lại snapshot) + câu chữ trạng thái và `describeActionError` | `src/hooks/{useConversation,useQueryTurn}.ts`, `src/lib/turn-ui.ts` | lint/build | `feat(chat): quản lý lượt hỏi và hội thoại (#1)` |
| 3.2 | Màn chat ở `chat/layout.tsx` (giữ trạng thái khi URL đổi `/chat` ↔ `/chat/<id>`) + `ChatScreen` (màn trống có câu hỏi mẫu) + `ChatInput` (khóa khi trống / đang xử lý / 429, giữ cơ chế lưu câu đang gõ B2) + `TurnView` (10 trạng thái) + `StatusBubble` + `SqlPreview` | `src/app/(app)/chat/{layout,page}.tsx`, `src/app/(app)/chat/[conversationId]/page.tsx`, `src/components/chat/{ChatScreen,ChatInput,TurnView,StatusBubble,SqlPreview}.tsx` | mock A: thấy analyzing → generating_sql → ready → executing → completed | `feat(chat): màn hỏi đáp đa lượt (#1)` |
| 3.3 | `ResultView`: Diễn giải → `ResultChart` (Recharts bar/line, tooltip; không vẽ khi `chart_spec` null, ≤ 1 dòng hoặc x/y không có trong `columns`) → `ResultTable` (nhãn `KPI_COLUMNS`, định dạng, rỗng, đúng 1.000 dòng → "Đang hiển thị 1.000 dòng") → `InfoBar` + Xem SQL | `src/components/chat/{ResultView,ResultChart,ResultTable,InfoBar}.tsx` | mock A (bar 26 dòng), TS (line), ONE (không biểu đồ), EMPTY (thông báo rỗng) | `feat(chat): bảng, biểu đồ và diễn giải kết quả (#1)` |
| 3.4 | `ClarificationCard`: ô nhập tự do + chip kỳ báo cáo chỉ khi câu làm rõ hỏi về kỳ (`isPeriodClarification`, TODO KT-01) | `ClarificationCard.tsx` | mock CLAR: không có chip, gõ câu trả lời → lượt mới cùng `conversation_id`; mock CLAR-KY: hiện chip kỳ, bấm chip → lượt mới | `feat(chat): câu hỏi làm rõ và chip gợi ý (#1)` |
| 3.5 | `ApprovalCard`: Xác nhận / Sửa SQL / Hủy, khóa nút khi gửi và khi chờ preview mới, xử lý 409; không ghi cứng ngưỡng/trần (TODO KT-13); mock có nút "Điền SQL mẫu đã lọc (mock)" | `ApprovalCard.tsx` | mock B: xác nhận → completed; B-REV: sửa → ready v2 → completed; CANCEL → "Bạn đã hủy truy vấn này."; EXPIRE → sau 20 giây "Lượt đã kết thúc." (không hiện "Đã hết hạn", KT-05); giả lập 409 ở `/dev/mocks` | `feat(chat): thẻ duyệt HITL (#1)` |
| 3.6 | `BlockedCard` (`error.message` + gợi ý theo `error.code` qua `getBlockedHint`, số byte/trần chỉ hiện khi có, TODO KT-02/KT-03), `FailedCard` (Hỏi lại), thông báo 429 | `BlockedCard.tsx`, `FailedCard.tsx` | mock C (có số byte + trần theo settings), PII, WRITE (1 gợi ý chỉ số được phép), FAIL (Hỏi lại tạo lượt mới); giả lập 429 thấy số giây | `feat(chat): thẻ chặn và thẻ lỗi kèm gợi ý (#1)` |
| 3.7 | `FeedbackButtons` (chỉ `completed`, đổi được 👍↔👎, chỉ tô màu sau 204 — KT-09) + `ConversationSidebar` (GET /conversations, mở lại hội thoại, 404, ngăn kéo trên mobile — TODO KT-14); xóa `ChatPlaceholder.tsx` | `FeedbackButtons.tsx`, `ConversationSidebar.tsx` | đánh giá → nút tô màu; mở hội thoại cũ thấy đúng thứ tự, hỏi tiếp được; giao diện mobile | `feat(chat): đánh giá câu trả lời và lịch sử hội thoại (#1)` |

**14 kịch bản chạy từ `/chat` (mock, màn trống có sẵn 14 câu mẫu kèm mã):**
| Mã | Gõ/bấm | Thao tác thêm |
|---|---|---|
| A, TS, ONE, EMPTY | Câu mẫu tương ứng | — |
| CLAR | "Doanh thu theo khu vực" | Gõ câu trả lời (không có chip) |
| CLAR-KY | "Số đơn hợp lệ là bao nhiêu?" | Bấm chip kỳ |
| B | Câu phễu | Xác nhận chạy |
| B-REV | Câu phễu "(thử sửa SQL)" | Sửa SQL → "Điền SQL mẫu đã lọc (mock)" → Gửi SQL đã sửa |
| CANCEL | Câu phễu "(thử hủy)" | Hủy |
| EXPIRE | Câu phễu "(thử hết hạn duyệt)" | Chờ ~20–30 giây |
| C, PII, WRITE | Câu mẫu tương ứng | Bấm chip gợi ý → lượt mới |
| FAIL | "Giả lập lỗi dịch vụ" | Hỏi lại |

Giả lập 409/422/429/404/500: đặt ở `/dev/mocks` rồi thao tác ở `/chat`. Sau B3 chụp màn hình từng mock để đính kèm PR.

## B4 — Trang Admin (checkbox 4, 08/12)
| # | Việc | File | Kiểm tra | Commit gợi ý |
|---|---|---|---|---|
| 4.1 | Nhật ký: `LogTable` + "Tải thêm" theo `next_cursor` + `LogSummaryCards` ("tính trên dữ liệu đã tải") | `src/app/(app)/admin/logs/page.tsx`, `src/components/admin/Log*.tsx` | 50 dòng/lần, tải tới hết thì nút ẩn; số thẻ thay đổi theo dữ liệu đã tải | `feat(admin): nhật ký truy vấn và thẻ tổng hợp (#1)` |
| 4.2 | Schema: `SchemaTable` sửa mô tả/giá trị mẫu/bật tắt, lưu từng dòng, 403 khi bật cột nhạy cảm | `src/app/(app)/admin/schema/page.tsx`, `SchemaTable.tsx` | sửa mô tả → "Đã lưu" + `updated_at`; bật `users.email` → báo lỗi | `feat(admin): quản lý schema (#1)` |
| 4.3 | Cấu hình: `SettingsForm` nhập MiB gửi byte, chặn `hitl > max`, 422, low stock mặc định 3 | `src/app/(app)/admin/settings/page.tsx`, `SettingsForm.tsx` | nhập ngưỡng duyệt > trần → báo lỗi, không gửi; lưu hợp lệ → giá trị mới | `feat(admin): cấu hình ngưỡng (#1)` |
| 4.4 | Kiểm tra quyền lần cuối: Analyst bị chặn cả 3 trang; Admin vẫn dùng chat | — | đăng nhập lần lượt 2 tài khoản mock | — |

## B5 — Kiểm chứng và gửi review (08/12 chiều, thread riêng)
Đối chiếu spec/plan, bảng kiểm mock → AC, thêm dòng `WORKLOG.md` của repo FE, log AI thủ công, sửa mô tả PR + ảnh chụp, **Ready for review**, chờ Thành. Không tự merge.
