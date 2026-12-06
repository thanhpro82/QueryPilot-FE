# Spec — Khung QueryPilot-FE (FE #1)

- **Issue:** FE #1 `[FE/INIT] Khởi tạo khung Next.js + Recharts + Supabase Auth & Mock API theo api_spec` · nhánh `feat/fe-skeleton` · hạn 08/12/2026
- **Người viết:** Hân (BA + FE) · **Ngày:** 06/12/2026 · **Reviewer:** Thành
- **Căn cứ (chỉ các nguồn này):** `QueryPilot-BE/docs/` trên `develop` (commit `402102a`): `api_spec.md`, `safety_and_hitl.md`, `user_journey.md` v1.2, `user_stories.md` (E1–E8), `business_glossary.md` (QC-09); các quyết định đã chốt ngày 06/12 (Q-01, Q-05, G-01 → G-04, O-01, O-03, body `execute`/`feedback`).
- **Tiêu chí nghiệm thu issue:** `npm run lint` + `npm run build` xanh; mọi trạng thái giao diện chạy được bằng mock; đổi sang API thật chỉ bằng `NEXT_PUBLIC_API_MODE=real`.

## 1. Công nghệ và quyết định đã chốt
- Next.js (App Router) + TypeScript chặt (không `any`) + **Tailwind CSS thuần, không UI kit** + Recharts + `@supabase/supabase-js`. Không thêm thư viện khác.
- Khởi tạo bằng `create-next-app` ở `D:\QueryPilot\fe-tmp` (TypeScript, ESLint, Tailwind, App Router, `src/`, alias `@/*`, npm) rồi chép vào repo. **Không chép** `README.md`, `.gitignore`, `AGENTS.md`, `CLAUDE.md`, `.git/`, `node_modules/`, `.next/`, `next-env.d.ts`. `.gitignore` của repo chỉ thêm dòng còn thiếu.
- **Bảo vệ route chỉ ở phía client** (trong layout), không dùng `@supabase/ssr` hay middleware ở P0. **Bảo vệ dữ liệu nằm ở BE**: mọi endpoint kiểm tra JWT, Analyst gọi API Admin nhận `403 ACCESS_DENIED`. Chặn ở FE chỉ để điều hướng và hiển thị đúng. *TODO Sprint 2: cân nhắc middleware/`@supabase/ssr` để chặn từ phía server.*
- Văn bản giao diện tiếng Việt; responsive (mobile: sidebar lịch sử thành ngăn kéo).

## 2. Cấu trúc thư mục
```
src/
  app/
    layout.tsx                 # root: font, AuthProvider
    page.tsx                   # chuyển hướng: có phiên → /chat, chưa → /login
    login/page.tsx
    (app)/layout.tsx           # guard đăng nhập + thanh điều hướng theo vai trò
    (app)/chat/page.tsx        # hội thoại mới
    (app)/chat/[conversationId]/page.tsx
    (app)/admin/layout.tsx     # guard role=admin, ngược lại hiện thông báo 403
    (app)/admin/logs/page.tsx
    (app)/admin/schema/page.tsx
    (app)/admin/settings/page.tsx
    (app)/dev/mocks/page.tsx   # chỉ hiện khi API mode = mock: danh sách mock + nút giả lập lỗi HTTP
  types/api.ts                 # kiểu theo api_spec
  lib/config.ts                # đọc biến môi trường, tính apiMode/authMode
  lib/format.ts                # tiền, tỷ lệ, MiB/byte, thời gian
  lib/columns.ts               # nhãn cột tiếng Việt + nhận diện cột tiền/tỷ lệ (tạm, KT-07)
  lib/api/types.ts             # interface ApiClient
  lib/api/http.ts              # fetch + Bearer + parse ErrorBody + xử lý 401/429
  lib/api/sse.ts               # đọc SSE bằng fetch (không EventSource)
  lib/api/real.ts              # ApiClient gọi BE thật
  lib/api/mock/{index,scenarios,admin-data,control}.ts
  lib/api/index.ts             # chọn mock/real theo config
  lib/auth/{supabase,mock-auth,auth-context}.ts(x)
  hooks/{useQueryTurn,useConversation}.ts
  components/ui/               # Button, Card, Badge, Spinner, Alert (Tailwind)
  components/chat/             # ChatInput, TurnView, StatusBubble, ClarificationCard, ApprovalCard,
                               # BlockedCard, FailedCard, ResultView, ResultChart, ResultTable, InfoBar,
                               # FeedbackButtons, ConversationSidebar
  components/admin/            # LogTable, LogSummaryCards, SchemaTable, SettingsForm
.github/workflows/ci.yml       # file mới; không sửa pr-governance.yml
.env.example
```

## 3. Biến môi trường và chế độ chạy
| Biến | Ý nghĩa | Mặc định khi thiếu |
|---|---|---|
| `NEXT_PUBLIC_API_MODE` | `mock` hoặc `real` | `mock` |
| `NEXT_PUBLIC_API_BASE_URL` | gốc BE, FE tự nối `/api/v1` | rỗng (chỉ cần ở `real`) |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase Auth | rỗng |

`authMode` tính trong `lib/config.ts`:
- Có đủ 2 biến Supabase → `supabase` (đăng nhập thật, lấy access token).
- Thiếu biến Supabase **và** `API_MODE=mock` → `mock`: 2 tài khoản `analyst@demo`, `admin@demo` (mật khẩu `demo`), token giả `mock-token`. Trang login hiện gợi ý tài khoản mock.
- Thiếu biến Supabase **và** `API_MODE=real` → `misconfigured`: trang login báo "Thiếu cấu hình đăng nhập", **không cho đăng nhập**. Tài khoản mock không bao giờ dùng được ở `real`.

`npm run build` phải xanh khi không có biến nào (CI). Repo chỉ có `.env.example` (tên biến, giá trị rỗng).

## 4. Phân quyền (US-01, US-02)
- `AuthProvider` giữ `session` + `me` (`GET /auth/me` → `{id,email,role}`). Vai trò lấy **từ `/auth/me`**, không từ client.
- `(app)/layout.tsx`: chưa có phiên → `/login?next=<đường dẫn>`. Analyst không thấy mục "Quản trị".
- `(app)/admin/layout.tsx`: `role !== "admin"` → hiển thị "Chức năng này chỉ dành cho Quản trị viên." + nút về trang hỏi đáp. API Admin trả 403 cũng hiển thị câu này.
- **401** (`lib/api/http.ts`): làm mới phiên 1 lần rồi gọi lại; thất bại → lưu câu đang gõ vào `sessionStorage` (`qp:draft`), đăng xuất, về `/login?next=…`; sau đăng nhập khôi phục câu đang gõ (US-01 AC3).

## 5. Lớp API
`ApiClient` (một interface cho mock và real) gồm: `getMe`, `plan({question, conversation_id?})`, `getQuery(id)`, `subscribe(id, onSnapshot, signal)`, `revise(id, {version, sql})`, `execute({query_id, version, approved})`, `cancel(id, {version})`, `listConversations`, `getConversation(id)`, `sendFeedback({query_id, rating})`, `getLogs(cursor?)`, `getAdminSchema`, `patchAdminSchema(body)`, `getAdminSettings`, `patchAdminSettings(body)`.
- Tên trường, method, path **đúng 100% `api_spec.md`**. `execute` luôn gửi đủ `query_id`, `version`, `approved`; `feedback` gửi `query_id`, `rating`.
- Lỗi HTTP chuẩn hóa thành `ApiError {status, code, message, retryAfter?}` từ `{"error":{code,message}}`.
- **SSE (real):** `fetch` với `Authorization: Bearer` và `Accept: text/event-stream`, đọc stream, lấy các event `snapshot`; dừng ở trạng thái kết thúc stream (`ready`, `awaiting_approval`, `clarification`, `cancelled`, `blocked`, `failed`, `completed`). Mất mạng → `getQuery` rồi nối lại nếu đang xử lý. Sau `execute`/`revise` kết nối lại.
- **Mock:** giữ state trong bộ nhớ, phát chuỗi snapshot cách nhau ~600 ms qua cùng `subscribe`; áp đúng ngưỡng byte; kiểm tra `version` (cũ → 409 `STALE_PLAN`) và `approved=false` ở `awaiting_approval` (→ 409 `APPROVAL_REQUIRED`). `mock/control.ts` cho trang `/dev/mocks` đặt "lỗi HTTP cho lần gọi kế tiếp" (401/403/404/409/422/429 có `Retry-After`/500).

### Kiểu dữ liệu chính (`types/api.ts`)
- `QueryStatus` = 10 giá trị: `analyzing | generating_sql | clarification | ready | awaiting_approval | executing | completed | cancelled | blocked | failed`.
- `Snapshot` là union phân biệt theo `status`: trường chung `query_id, conversation_id, question, status`; `clarification` + `clarification_question`; `ready`/`awaiting_approval` + `sql, version, estimated_bytes, requires_approval`; `completed` + `sql, version, estimated_bytes, result`; `blocked`/`failed` + `error`.
- `QueryResult {columns: string[]; rows: Record<string, CellValue>[]; chart_spec: ChartSpec | null; insight: string}`, `CellValue = string | number | boolean | null`, `ChartSpec {type: "bar"|"line"; x: string; y: string}`.
- `ErrorCode` = `UNAUTHENTICATED | ACCESS_DENIED | NOT_FOUND | STALE_PLAN | APPROVAL_REQUIRED | INVALID_REQUEST | COST_LIMIT | RATE_LIMITED | INTERNAL_ERROR`.
- `Conversation`, `ConversationSummary`, `LogItem` (14 trường theo api_spec, giá trị chưa có là `null`), `LogPage {items, next_cursor: string|null}`, `AdminSchemaItem`, `AdminSchemaPatch`, `AdminSettings`, `AdminSettingsPatch`, `Me`.

## 6. Trạng thái → giao diện (theo `user_journey.md` §2)
| status | Hiển thị | Hành động |
|---|---|---|
| `analyzing` | "Đang phân tích câu hỏi…" | — |
| `generating_sql` | "Đang tạo truy vấn và ước tính dung lượng quét…" | — |
| `clarification` | `clarification_question` + chip gợi ý (KT-01) | Ô nhập/chip → `plan` mới **cùng `conversation_id`** |
| `ready` | "Ước tính quét X MiB — dưới ngưỡng, đang chạy", Xem SQL thu gọn | FE tự gửi `execute {approved:false}` đúng 1 lần |
| `awaiting_approval` | Thẻ duyệt vàng: SQL, MiB + byte, ngưỡng 50 MiB · trần 200 MiB, gợi ý giảm dung lượng | Xác nhận chạy (`approved:true`, khóa nút khi đang gửi) · Sửa SQL (`revise`, khóa Xác nhận đến khi có preview mới) · Hủy |
| `executing` | "Đang chạy truy vấn trên kho dữ liệu…" | — |
| `completed` | Diễn giải → Biểu đồ (bar/line, tooltip; không vẽ khi `chart_spec=null`) → Bảng (rỗng: "Không có dữ liệu cho kỳ đã chọn") → thanh thông tin (MiB, thời gian FE đo) | Xem SQL, 👍/👎 |
| `blocked` | Thẻ đỏ: `error.message` + chip gợi ý theo `error.code` (KT-02, KT-03) | Chip → `plan` mới; **không có nút chạy** |
| `failed` | Thẻ xám "Hệ thống gặp lỗi khi xử lý" | Hỏi lại (gửi lại câu hỏi); **không có nút chạy** |
| `cancelled` | "Bạn đã hủy truy vấn này." nếu chính FE gửi `cancel`; ngược lại "Yêu cầu duyệt đã hết hạn hoặc đã bị hủy." (KT-05) | — |

Lỗi HTTP khi thao tác: 409 `STALE_PLAN` → tải lại snapshot, báo "Đã có phiên bản SQL mới, vui lòng xem lại"; 409 `APPROVAL_REQUIRED` → giữ thẻ duyệt; 422 → hiện `message`; 429 → "Bạn đang gửi quá nhanh, vui lòng thử lại sau X giây" (X từ `Retry-After`); 404 → "Không tìm thấy hội thoại"; 500 → thẻ lỗi + thử lại.

## 7. Trang Admin (US-18 → US-23)
- **Nhật ký:** bảng cột theo US-18 AC1, mới nhất trước; "Tải thêm" gửi nguyên `next_cursor`, ẩn khi `null`; 4 thẻ (tổng `processed_bytes`, số `awaiting`/có `approved_by`, số `blocked`, số `failed`) ghi rõ "tính trên dữ liệu đã tải" (G-03/G-04).
- **Schema:** sửa `business_name_vi`, `description_vi`, `sample_values`, `is_allowed`; PATCH chỉ gửi `id` + trường đổi; 403 → "Không thể bật cột nhạy cảm/giá vốn theo chính sách"; hiện `updated_by`/`updated_at`.
- **Cấu hình:** nhập MiB, đổi sang byte (×1.048.576) trước khi gửi; chặn khi `hitl > max` trước khi gửi; 422 hiện message; `low_stock_threshold` mặc định **3** (O-03).

## 8. Định dạng (`lib/format.ts`)
Mọi hàm định dạng nhận `number | string` (theo `api_spec`: row là object theo tên cột; Decimal và số nguyên ngoài miền an toàn của JavaScript trả dạng **chuỗi**). Chuỗi được chuyển số chỉ để hiển thị/vẽ; chuỗi không phải số hoặc `null` hiển thị nguyên văn/"—", không làm vỡ giao diện.
- Tiền: `$12,345.67` (`Intl` en-US, USD, 2 chữ số thập phân).
- Tỷ lệ: cột có hậu tố `_pct` (TODO KT-07); giá trị đã ở dạng 0–100 nên **không nhân 100**, hiển thị 1 chữ số thập phân + `%` (ví dụ `12.3%`).
- Dung lượng: `127,07 MiB (133.245.462 byte)` (vi-VN); bytes nhận cả số và chuỗi.

## 9. Bộ mock (theo file 09 mục 4)
Các mã `A, TS, ONE, EMPTY, CLAR, B, B-REV, C, PII, WRITE, FAIL, CANCEL, EXPIRE` + lỗi HTTP + dữ liệu Admin (≥ 120 log, 7 bảng schema, settings `52428800 / 209715200 / 3`). Mock chọn kịch bản theo câu hỏi trùng khớp (không phân biệt hoa thường) hoặc từ khóa; câu không khớp → kịch bản `A`. SQL mock chỉ dùng `querypilot-data01.thelook_ecommerce_dw.<bảng>` và tên cột có trong `data_model.md`. Cột QC-09 (`users.first_name/last_name/email/street_address/postal_code/latitude/longitude`, `events.ip_address`) và cột giá vốn có `is_allowed=false`, bật lên → 403.
> Ghi chú: `estimated_bytes` của `B` lấy theo file 09 (`133245462` ≈ 127,07 MiB); tài liệu BA ghi ≈ 145,5 MiB. Cả hai nằm trong khoảng 50–200 MiB nên hành vi giống nhau.

## 10. Khoảng trống chờ BE
| Mã | Nguồn | FE làm tạm | Cần Vũ chốt |
|---|---|---|---|
| KT-01 | `user_stories` US-05 AC1, `user_journey` §2 (chip gợi ý) vs `api_spec` (clarification chỉ có `clarification_question`) | Chip cố định theo loại thiếu (Tháng này · Quý này · Năm nay · Từ trước đến nay) | Snapshot `clarification` có trả danh sách gợi ý không, tên trường |
| KT-02 | `user_journey` §6.1, US-15 AC2, US-16 AC1 (gợi ý thu hẹp) vs `api_spec` (blocked chỉ có `error`) | Chip cố định theo `error.code` lấy từ `user_journey` §6.1 | Có trường gợi ý trong `blocked` không |
| KT-03 | US-15 AC2 (nêu dung lượng + trần) vs `api_spec` (blocked không có `estimated_bytes`) | Luôn hiện `error.message`; đọc `estimated_bytes` nếu có (tùy chọn), trần hiển thị mặc định 200 MiB | `blocked` COST_LIMIT có kèm `estimated_bytes`/trần không |
| KT-04 | `api_spec` mục "Duyệt…" (409 `APPROVAL_REQUIRED`) vs mục "Audit và lỗi" (409 chỉ liệt kê `STALE_PLAN`) | `ErrorCode` gồm cả hai | Bổ sung `APPROVAL_REQUIRED` vào danh sách mã lỗi |
| KT-05 | G-02 (hết hạn → `cancelled` kèm thông báo) vs `api_spec` (cancelled chỉ trường chung); BE #18 | Phân biệt bằng việc FE có tự gửi `cancel` hay không | Cách BE gửi lý do hết hạn (BE #18) |
| KT-06 | O-03 (`low_stock_threshold` = 3) vs `api_spec` (ghi 10) | Mock và giao diện dùng 3 | Đồng bộ `api_spec.md` |
| KT-07 | US-07 AC1, AC2, AC4 (tiêu đề tiếng Việt, cột tiền/tỷ lệ, ghi chú 1.000 dòng) vs `api_spec` (chỉ có `columns` là tên cột) | Bảng nhãn + nhận diện cột tiền theo tên cột (`lib/columns.ts`); cột tỷ lệ nhận theo hậu tố `_pct`, giá trị dạng 0–100 (căn cứ `business_glossary.md` M09, M10, M14, M27, M29 đều `* 100` và đáp án chuẩn `evaluation_plan.md` `ROUND(... * 100, 1) AS ..._pct`), hiển thị + `%`, không nhân 100; hiện ghi chú khi `rows.length ≥ 1000` | Có metadata kiểu/nhãn cột, cờ cắt dòng; xác nhận quy ước đặt tên cột `_pct` phía Agent |
| KT-08 | US-10 AC3 (thời gian phản hồi) vs `api_spec` (không có trường) | FE tự đo từ lúc gửi `plan` tới `completed` | Có trả thời gian xử lý không |
| KT-09 | US-24 AC1 (nút tô màu) vs `api_spec` (snapshot/turns không có `rating`) | Giữ trạng thái 👍/👎 trong bộ nhớ, mất khi tải lại | Có trả `rating` trong turns không (có thể để P1) |
| KT-10 | `api_spec` mục cancel (`200 snapshot cancelled khi ready hoặc awaiting_approval`), revise, execute (chỉ nêu 409 khi phiên bản lỗi thời) và feedback (`upsert theo user và query đã hoàn thành`): chưa nêu mã lỗi khi gọi sai trạng thái | Mock trả 409 `STALE_PLAN` khi revise/execute/cancel ở trạng thái khác `ready`/`awaiting_approval`; 422 `INVALID_REQUEST` khi gửi feedback cho lượt chưa `completed` | Mã lỗi (và HTTP status) cho revise/execute/cancel sai trạng thái và feedback cho lượt chưa hoàn thành |

Trong code đánh dấu `TODO(KT-xx)` tại đúng chỗ xử lý tạm.

## 11. Ngoài phạm vi FE #1
Nối API thật và Supabase thật (Sprint 2), middleware phía server, lọc log nâng cao (P1), duyệt ví dụ mẫu US-25 (P1), dbt metrics.
