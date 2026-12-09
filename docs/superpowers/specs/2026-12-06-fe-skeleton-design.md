# Spec — Khung QueryPilot-FE (FE #1)

- **Issue:** FE #1 `[FE/INIT] Khởi tạo khung Next.js + Recharts + Supabase Auth & Mock API theo api_spec` · nhánh `feat/fe-skeleton` · hạn 08/12/2026
- **Người viết:** Hân (BA + FE) · **Ngày:** 06/12/2026 · **Reviewer:** Thành
- **Căn cứ (chỉ các nguồn này):** `QueryPilot-BE/docs/` trên `develop` (commit `402102a`): `api_spec.md`, `safety_and_hitl.md`, `user_journey.md` v1.2, `user_stories.md` (E1–E8), `business_glossary.md` (QC-09); các quyết định đã chốt ngày 06/12 (Q-01, Q-05, G-01 → G-04, O-01, O-03, body `execute`/`feedback`).
- **Cập nhật 06/12 (tối):** sửa theo bảng phản hồi KT-01 → KT-10 của Vũ trong PR #4 (xem §10).
- **Cập nhật 07/12 (tối, review PR #5):** §4 quyết định 5 (3 nhánh `/auth/me`) và 6 (chế độ trộn đọc `app_metadata.role`); §10 KT-11 đã chốt.
- **Cập nhật 08/12 (B4, Hân chốt):** §2 thêm `lib/admin-ui.ts`, `hooks/useSchemaRecord.ts`, component Admin (bỏ `AdminPlaceholder`); §7 viết lại theo quyết định B4 (D1–D8, cột lỗi hiện nhãn + mã gốc, cách đếm "Cần duyệt"); §10 thêm KT-15 → KT-19 và mục "Cần sửa BA".
- **Cập nhật 08/12 (đồng bộ BE #18, Hân duyệt):** theo spec BE `docs/superpowers/specs/2026-12-08-chart-insight-clarification-design.md` (develop `c568d8e`), giữ nguyên `api_spec`. §6 dòng `clarification`, `completed`, `blocked` (gợi ý `INVALID_REQUEST`); §9 thành 16 kịch bản (thêm `CLAR-2`, `NO-CHART`; viết lại câu `CLAR`, `CLAR-KY`; insight nêu giả định); §10 cập nhật KT-01, thêm KT-20, KT-21.
- **Cập nhật 07/12 (B3, Hân chốt):** §2 màn hỏi đáp đặt ở `chat/layout.tsx`, thêm `ChatScreen`, `SqlPreview`; §6 thêm quyết định B3 (khóa Gửi, chỉ lượt cuối thao tác, lượt mở lại từ lịch sử, đọc lại snapshot khi chờ duyệt, câu hỏi mẫu); §10 thêm KT-13, KT-14.
- **Cập nhật 07/12 (B2):** §4 ghi quyết định đăng nhập/phân quyền (gồm quyết định 403 thay KT-12); §9 đổi thành bảng 14 kịch bản theo yêu cầu PM (PR #4); §10 thêm KT-11.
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
    login/page.tsx             # + LoginForm.tsx (client, đọc ?next / ?reason)
    (app)/layout.tsx           # guard đăng nhập + thanh điều hướng theo vai trò
    (app)/chat/layout.tsx      # ChatScreen (B3): giữ trạng thái khi URL đổi giữa /chat và /chat/<id>
    (app)/chat/page.tsx        # hội thoại mới (trang rỗng, giao diện ở layout)
    (app)/chat/[conversationId]/page.tsx  # mở lại hội thoại (trang rỗng, giao diện ở layout)
    (app)/admin/layout.tsx     # guard role=admin, ngược lại hiện thông báo 403
    (app)/admin/logs/page.tsx
    (app)/admin/schema/page.tsx
    (app)/admin/settings/page.tsx
    (app)/dev/mocks/page.tsx   # chỉ hiện khi API mode = mock: danh sách mock + nút giả lập lỗi HTTP
  types/api.ts                 # kiểu theo api_spec
  lib/config.ts                # đọc biến môi trường, tính apiMode/authMode
  lib/format.ts                # tiền, tỷ lệ, MiB/byte, thời gian
  lib/columns.ts               # nhãn + đơn vị KPI theo business_glossary, ghi chú 1.000 dòng (tạm, KT-07)
  lib/text.ts                  # normalizeText (bỏ dấu, chữ thường)
  lib/admin-ui.ts              # B4: nhãn status/lỗi/vai trò, describeAdminError, lọc + thẻ số liệu Nhật ký, patch Schema, kiểm tra Cấu hình
  lib/turn-ui.ts               # câu chữ/quy tắc tạm của một lượt: chip kỳ (KT-01), gợi ý khi bị chặn (KT-02), cancelled (KT-05), nhãn thời gian (KT-08)
  lib/api/types.ts             # interface ApiClient
  lib/api/http.ts              # fetch + Bearer + parse ErrorBody + xử lý 401/429
  lib/api/sse.ts               # đọc SSE bằng fetch (không EventSource)
  lib/api/real.ts              # ApiClient gọi BE thật
  lib/api/mock/{index,scenarios,admin-data,control}.ts
  lib/api/index.ts             # chọn mock/real theo config
  lib/auth/{supabase,mock-auth,auth-store,auth-context,draft,redirect}.ts(x)
  hooks/{useQueryTurn,useConversation,useSchemaRecord}.ts
  components/ui/               # Button, Card, Badge, Spinner, Alert (Tailwind)
  components/chat/             # ChatScreen, ChatInput, TurnView, StatusBubble, SqlPreview, ClarificationCard, ApprovalCard,
                               # BlockedCard, FailedCard, ResultView, ResultChart, ResultTable, InfoBar,
                               # FeedbackButtons, ConversationSidebar
  components/auth/             # AppNav, AppSkeleton, ForbiddenScreen, NoRoleScreen
  components/admin/            # AdminPage (khung chung), AdminLogsScreen, LogSummaryCards, LogFilters, LogTable, LogDetailDialog,
                               # AdminSchemaScreen, SchemaTableGroup, SchemaRow, Switch, SettingsForm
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

### Chạy dự án bằng một lệnh (góp ý mentor, 08/12)
- `npm run verify` = `npm run lint && npm run build` (chạy trước khi mở PR).
- `npm run demo` = `npm run verify` rồi `next start` (http://localhost:3000). Ở chế độ mock (`NEXT_PUBLIC_API_MODE=mock`), bản build vẫn có bộ mock và trang `/dev/mocks` (trang chỉ kiểm `isMockMode`, không kiểm `NODE_ENV`).
- Biến `NEXT_PUBLIC_*` được ghi vào bản build lúc `next build`: đổi `.env.local` thì phải chạy lại `npm run demo` (không chạy thẳng `next start`, vì sẽ dùng giá trị cũ).
- Khi đang phát triển (sửa code liên tục) dùng `npm run dev`.
- VS Code: `.vscode/tasks.json` có task "Demo" (default build task, bấm Ctrl+Shift+B) và task "Verify". Thư mục `.vscode/` nằm trong `.gitignore` nên file này chỉ có trên máy cá nhân, không có trong repo.

## 4. Đăng nhập và phân quyền (US-01, US-02) — B2
**Field dùng từ `GET /auth/me`** (api_spec: `200 {"id","email","role"}`, `role` là `analyst` hoặc `admin`; không thêm field):
| Field | FE dùng để |
|---|---|
| `id` | Chủ của câu đang gõ lưu tạm: chỉ khôi phục cho đúng người dùng đăng nhập lại |
| `email` | Hiển thị trên thanh điều hướng |
| `role` | Tách điều hướng Analyst/Admin và guard `/admin/*` |

Vai trò **chỉ** lấy từ `/auth/me`, không đọc từ JWT hay metadata phía client (`safety_and_hitl` §2: role do server quản lý).

**Thành phần**
- `lib/auth/auth-store.ts`: trạng thái `loading | unauthenticated(reason) | authenticated(me) | no_role`, giữ ngoài React để lớp API báo 401 được; `AuthProvider` (`auth-context.tsx`) khởi tạo một lần, `useAuth()` đọc bằng `useSyncExternalStore`. Gắn `configureAuth()` của `http.ts` (lấy token, làm mới phiên, xử lý 401).
- `/login`: email + mật khẩu. `supabase` → `signInWithPassword`; `mock` → nhãn **"Chế độ demo"** + gợi ý 2 tài khoản; `misconfigured` → "Thiếu cấu hình đăng nhập", khóa form. Sai thông tin → **một câu chung** "Email hoặc mật khẩu không đúng." cho cả email không tồn tại lẫn sai mật khẩu (US-01 AC2); lỗi mạng có câu riêng.
- `(app)/layout.tsx`: `loading` → skeleton (không render trang con, không nháy); chưa đăng nhập → `/login?next=<đường dẫn hiện tại>`; nav: "Hỏi đáp" cho mọi vai trò, nhóm **"Quản trị"** (Nhật ký, Schema, Cấu hình) chỉ khi `role = admin`, "Bộ mock (dev)" khi mode mock; email + vai trò + Đăng xuất; mobile có menu gập.
- `(app)/admin/layout.tsx`: `role !== "admin"` → màn 403 "Chức năng này chỉ dành cho Quản trị viên." + nút về trang hỏi đáp, kể cả khi gõ thẳng URL (US-02 AC2).
- **Đây là bảo vệ hiển thị.** Quyền thật do BE kiểm tra JWT trên mọi endpoint (Analyst gọi API Admin nhận `403 ACCESS_DENIED`).

**Quyết định FE (07/12, Hân chốt)**
1. **Lưu phiên:** phiên Supabase do supabase-js lưu trong `localStorage` theo mặc định (`persistSession`, `autoRefreshToken`); FE không tự ghi token. Phiên mock lưu trong `sessionStorage` khóa `qp:mock-session` (chỉ role, không có bí mật; token giả `mock-token`): F5 vẫn còn phiên, đóng tab là hết.
2. **401** (US-01 AC3): real làm mới phiên 1 lần rồi gọi lại (`http.ts`); vẫn 401 → lưu câu đang gõ vào `sessionStorage` `qp:draft` = `{userId, text}`, đăng xuất, về `/login?next=…&reason=expired` với thông báo "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.". Mock không có làm mới phiên nên 401 là đăng xuất ngay (mock gọi cùng `onUnauthenticated`). Nhiều request cùng 401 chỉ xử lý 1 lần. Sau đăng nhập lại, ô nhập khôi phục câu đang gõ **chỉ khi cùng `me.id`**. Tự bấm Đăng xuất thì xóa `qp:draft` và không giữ `next`.
3. **`next`** chỉ nhận đường dẫn nội bộ (bắt đầu bằng `/`, không phải `//`, không có `\` hay ký tự điều khiển, không phải `/login`); còn lại về `/chat`.
4. **403 (thay KT-12):** 403 do guard route (Analyst vào trang Admin) → câu cố định của US-02 AC2 "Chức năng này chỉ dành cho Quản trị viên."; 403 `ACCESS_DENIED` từ API → hiện `error.message` do BE trả (tải trang Admin bị 403 → màn không có quyền với message đó; 403 khi lưu, ví dụ bật cột nhạy cảm ở Schema → Alert tại chỗ với message đó).
5. **Kết quả `GET /auth/me` (KT-11, đã chốt theo phản hồi Vũ PR #5: role thiếu/sai → 403 `ACCESS_DENIED`; token thiếu/hỏng → 401 `UNAUTHENTICATED`; Supabase Auth chưa sẵn sàng → có thể 503).** FE xử lý theo **HTTP status**, 3 nhánh, mọi nhánh lỗi đều giữ guard và không render nội dung app:
   - **401** → đăng xuất, về `/login` kèm "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại." (riêng 401 ngay khi vừa bấm Đăng nhập: form báo "Đăng nhập không thành công, vui lòng thử lại.").
   - **403 `ACCESS_DENIED`**, hoặc **200 với `role` ngoài `analyst`/`admin`** → `NoRoleScreen` "Tài khoản chưa được cấp quyền, vui lòng liên hệ quản trị viên." + nút Đăng xuất. **Không** mặc định là analyst.
   - **Lỗi mạng** (`ApiError.status = 0`), **5xx (gồm 503)** → `ConnectionErrorScreen` "Không kết nối được máy chủ, vui lòng thử lại." + nút "Thử lại" (gọi lại `/auth/me`) + nút Đăng xuất. Không hiện `NoRoleScreen`.
   - **404 / 422 / 429** (BE chưa mô tả cho `/auth/me`) → FE xếp vào `connection_error` (màn có "Thử lại", không mở nội dung app).
   - "Thử lại" (`retryMe`) chỉ chạy khi người dùng bấm, không tự gọi lặp lại. Không log token hay phiên ra console.
   - `SERVICE_UNAVAILABLE` chưa có trong `api_spec` → **không** thêm vào type `ErrorCode`; 503 chuẩn hóa theo HTTP status (`defaultCodeForStatus` → `INTERNAL_ERROR`, message mặc định).
6. **Chế độ trộn** (có `NEXT_PUBLIC_SUPABASE_*` nhưng `NEXT_PUBLIC_API_MODE=mock`) **chỉ để thử FE khi BE chưa sẵn sàng (BE #24); quyền thật vẫn do BE kiểm tra.** Đăng nhập thật bằng Supabase; mock `GET /auth/me` trả `{id: session.user.id, email: session.user.email, role: session.user.app_metadata.role}` lấy từ phiên Supabase hiện tại và áp đúng luật BE: không có phiên → 401; `role` thiếu hoặc ngoài `analyst`/`admin` → 403 `ACCESS_DENIED`. **Chỉ đọc `app_metadata`** (server quản lý), không đọc `user_metadata`. Bản nháp `qp:draft` luôn khóa theo `me.id` (ở chế độ này là ID người dùng Supabase); chưa có `me.id` thì không lưu/khôi phục. Mock thuần (không có biến Supabase) giữ `analyst@demo` / `admin@demo`; nút "Chuyển nhanh" ở `/dev/mocks` chỉ dùng được ở mock thuần.
7. Trang `/dev/mocks` nằm sau guard; có "Chuyển nhanh analyst@demo / admin@demo" (đọc lại `/auth/me`, nav đổi ngay) và "Giả lập 401 ngay". Thêm 3 nút "Giả lập /auth/me → 403 / 503 / lỗi mạng" (KT-11); danh sách lỗi HTTP giả lập có thêm 503 và lỗi mạng. Khung `/chat` (B2) có nút "Giả lập 401" ở mode mock để thử US-01 AC3.

## 5. Lớp API
`ApiClient` (một interface cho mock và real) gồm: `getMe`, `plan({question, conversation_id?})`, `getQuery(id)`, `subscribe(id, onSnapshot, signal)`, `revise(id, {version, sql})`, `execute({query_id, version, approved})`, `cancel(id, {version})`, `listConversations`, `getConversation(id)`, `sendFeedback({query_id, rating})`, `getLogs(cursor?)`, `getAdminSchema`, `patchAdminSchema(body)`, `getAdminSettings`, `patchAdminSettings(body)`.
- Tên trường, method, path **đúng 100% `api_spec.md`**. `execute` luôn gửi đủ `query_id`, `version`, `approved`; `feedback` gửi `query_id`, `rating`.
- Lỗi HTTP chuẩn hóa thành `ApiError {status, code, message, retryAfter?}` từ `{"error":{code,message}}`.
- **SSE (real):** `fetch` với `Authorization: Bearer` và `Accept: text/event-stream`, đọc stream, lấy các event `snapshot`; dừng ở trạng thái kết thúc stream (`ready`, `awaiting_approval`, `clarification`, `cancelled`, `blocked`, `failed`, `completed`). Mất mạng → `getQuery` rồi nối lại nếu đang xử lý. Sau `execute`/`revise` kết nối lại.
- **Mock:** giữ state trong bộ nhớ, phát chuỗi snapshot cách nhau ~600 ms qua cùng `subscribe`; áp đúng ngưỡng byte; kiểm tra `version` (cũ → 409 `STALE_PLAN`) và `approved=false` ở `awaiting_approval` (→ 409 `APPROVAL_REQUIRED`). `mock/control.ts` cho trang `/dev/mocks` đặt "lỗi HTTP cho lần gọi kế tiếp" (401/403/404/409/422/429 có `Retry-After`/500).

### Kiểu dữ liệu chính (`types/api.ts`)
- `QueryStatus` = 10 giá trị: `analyzing | generating_sql | clarification | ready | awaiting_approval | executing | completed | cancelled | blocked | failed`.
- `Snapshot` là union phân biệt theo `status`: trường chung `query_id, conversation_id, question, status`; `clarification` + `clarification_question`; `ready`/`awaiting_approval` + `sql, version, estimated_bytes, requires_approval`; `completed` + `sql, version, estimated_bytes, result`; `blocked`/`failed` + `error` (+ `estimated_bytes?`, `max_bytes_billed?` **tùy chọn**, đề xuất BE — KT-03).
- `QueryResult {columns: string[]; rows: Record<string, CellValue>[]; chart_spec: ChartSpec | null; insight: string}`, `CellValue = string | number | boolean | null`, `ChartSpec {type: "bar"|"line"; x: string; y: string}`.
- `ErrorCode` = `UNAUTHENTICATED | ACCESS_DENIED | NOT_FOUND | STALE_PLAN | APPROVAL_REQUIRED | INVALID_REQUEST | COST_LIMIT | RATE_LIMITED | INTERNAL_ERROR`.
- `Conversation`, `ConversationSummary`, `LogItem` (14 trường theo api_spec, giá trị chưa có là `null`), `LogPage {items, next_cursor: string|null}`, `AdminSchemaItem`, `AdminSchemaPatch`, `AdminSettings`, `AdminSettingsPatch`, `Me`.

## 6. Trạng thái → giao diện (theo `user_journey.md` §2)
| status | Hiển thị | Hành động |
|---|---|---|
| `analyzing` | "Đang phân tích câu hỏi…" | — |
| `generating_sql` | "Đang tạo truy vấn và ước tính dung lượng quét…" | — |
| `clarification` | `clarification_question` **nguyên văn, giữ xuống dòng** (BE #18: 1–2 câu + 2–3 phương án nằm trong câu, không có trường gợi ý riêng) + **ô nhập tự do**; chip Tháng này · Quý này · Năm nay · Từ trước đến nay **chỉ hiện khi câu làm rõ hỏi về kỳ báo cáo** (nhận biết bằng từ khóa trong `clarification_question` — `isPeriodClarification`, KT-01). **FE không đếm hay giới hạn số vòng hỏi lại**; BE tối đa 2 vòng | Ô nhập/chip → `plan` mới **cùng `conversation_id`** |
| `ready` | "Ước tính quét X MiB — dưới ngưỡng, đang chạy", Xem SQL thu gọn | FE tự gửi `execute {approved:false}` đúng 1 lần |
| `awaiting_approval` | Thẻ duyệt vàng: SQL, MiB + byte, gợi ý giảm dung lượng. **Không ghi cứng** ngưỡng/trần (50/200 MiB chỉ là mặc định, Admin đổi được — KT-03) | Xác nhận chạy (`approved:true`, khóa nút khi đang gửi) · Sửa SQL (`revise`, khóa Xác nhận đến khi có preview mới) · Hủy |
| `executing` | "Đang chạy truy vấn trên kho dữ liệu…" | — |
| `completed` | Diễn giải (`insight` nguyên văn: 2–3 câu nêu giả định QC-10/D-08, hoặc câu fallback của BE khi LLM lỗi) → Biểu đồ (bar/line, tooltip; **ẩn, không báo lỗi** khi `chart_spec=null`, < 2 dòng, hoặc `x`/`y` không có trong `columns`) → Bảng (rỗng: "Không có dữ liệu cho kỳ đã chọn"; đúng 1.000 dòng: "Đang hiển thị 1.000 dòng") → thanh thông tin (MiB, "Tổng thời gian của lượt hỏi" do FE đo từ `plan` tới `completed`, gồm cả lúc chờ duyệt — KT-08) | Xem SQL, 👍/👎 (chỉ tô màu sau khi POST /feedback trả 204 — KT-09) |
| `blocked` | Thẻ đỏ: luôn hiện `error.message`; COST_LIMIT hiện "Ước tính quét"/"Giới hạn áp dụng cho lượt này" **chỉ khi** có `estimated_bytes`/`max_bytes_billed` (KT-03). Gợi ý theo `error.code` (KT-02): COST_LIMIT → thu hẹp khoảng thời gian; ACCESS_DENIED → **một** chỉ số được phép theo glossary (M01), không bao giờ gợi ý M12–M14; INVALID_REQUEST (BE #18: hết 2 vòng hỏi lại vẫn mơ hồ) → `error.message` của BE (kết luận đã hiểu + phương án, giữ xuống dòng) là nội dung chính, FE chỉ thêm câu "Hãy hỏi lại và nêu rõ chỉ số, khoảng thời gian và nhóm/kênh cần xem.", **không có chip** | Chip (nếu có) → `plan` mới; **không có nút chạy** |
| `failed` | Thẻ xám "Hệ thống gặp lỗi khi xử lý" | Hỏi lại (gửi lại câu hỏi); **không có nút chạy** |
| `cancelled` | "Bạn đã hủy truy vấn này." chỉ khi chính tab này đã gửi `cancel` thành công; mọi trường hợp khác "Lượt đã kết thúc.". Chỉ hiện "Đã hết hạn" khi BE trả lý do (KT-05) | **Không có nút chạy** |

Lỗi HTTP khi thao tác: 409 `STALE_PLAN` → tải lại snapshot, báo "Đã có phiên bản SQL mới, vui lòng xem lại" (nếu snapshot mới là `cancelled` thì hiện "Lượt đã kết thúc."); 409 `APPROVAL_REQUIRED` → giữ thẻ duyệt; 422 → hiện `message`; 429 → "Bạn đang gửi quá nhanh, vui lòng thử lại sau X giây" (X từ `Retry-After`); 404 → "Không tìm thấy hội thoại"; 500 → thẻ lỗi + thử lại. Mọi câu lỗi đi qua `describeActionError` (`lib/turn-ui.ts`): 403/422 hiện `message` của BE, còn lại câu cố định của FE; **không bao giờ hiện mã lỗi** (NFR-04).

**Quyết định B3 (07/12, Hân chốt)**
1. **Khóa Gửi** khi lượt cuối đang `analyzing`/`generating_sql`/`ready`/`executing` hoặc `awaiting_approval` (gợi ý "Hãy xác nhận, sửa hoặc hủy truy vấn đang chờ duyệt trước khi hỏi tiếp."). Mở lại ở `clarification`/`completed`/`blocked`/`failed`/`cancelled`. 429 → khóa Gửi, đếm ngược theo `Retry-After`.
2. **Chỉ lượt cuối được thao tác** chip làm rõ, chip gợi ý khi bị chặn, Hỏi lại và thẻ duyệt; lượt cũ chỉ đọc. 👍/👎 và Xem SQL dùng được ở mọi lượt `completed`.
3. **Lượt mở lại từ lịch sử:** không có thời điểm bắt đầu → ẩn "Tổng thời gian của lượt hỏi" (KT-08); 👍/👎 chưa chọn (KT-09); `cancelled` → "Lượt đã kết thúc." (KT-05); lượt cuối đang `ready` → vẫn tự `execute {approved:false}` 1 lần (execute lặp an toàn theo api_spec); đang `awaiting_approval` → thẻ duyệt thao tác được; đang xử lý → theo dõi SSE tiếp.
4. **Tự execute** ở `ready` đúng 1 lần cho mỗi cặp (`query_id`, `version`); sau `revise` ra `ready` version mới thì tự chạy version đó. Khóa `query_id:version` giữ trong lúc gọi (chống gửi trùng) và chỉ giữ hẳn khi execute thành công; lỗi (mạng, 5xx, 409) → bỏ khóa, dừng spinner, hiện thông báo + nút "Thử lại" (chỉ lượt cuối, vì ô Gửi đang khóa ở `ready`). "Thử lại" dùng cùng khóa nên bấm nhiều lần vẫn chỉ gửi 1 request. 409 `STALE_PLAN`: tải lại snapshot trước rồi mới bỏ khóa (review #7 của Vũ, PR #7).
5. **Thẻ duyệt còn mở** (SSE đã đóng ở `awaiting_approval`): FE đọc lại `GET /query/{query_id}` mỗi 10 giây khi tab đang hiển thị, để thấy lượt hết hạn chuyển `cancelled` (G-02) mà không cần bấm nút.
6. **Hội thoại mới** xóa `conversation_id` và danh sách lượt, URL về `/chat`; lượt đầu không gửi `conversation_id` (US-04 AC3). Khi BE cấp `conversation_id`, URL đổi sang `/chat/<id>` mà không tải lại trang.
7. **Câu hỏi mẫu** ở màn trống (bấm chỉ điền vào ô nhập): mock hiện đủ các câu của §9 kèm mã (16 câu từ 08/12); real hiện 4 câu "an toàn" từ `business_glossary` §7 (doanh thu theo danh mục, GMV tháng, sắp hết hàng ở kho Chicago, tỷ lệ hoàn trả đồ nữ).
8. Ở mock, thẻ duyệt có nút "Điền SQL mẫu đã lọc (mock)" để chạy được kịch bản B-REV từ `/chat`.

## 7. Trang Admin (US-18 → US-23) — B4
Căn cứ: `api_spec` mục "Audit và lỗi", "Duyệt, sửa SQL và phân trang", "Quản trị schema và ngưỡng P0 (G-01)"; `user_journey` §7 (Luồng 5), §8 (G-03, G-04, Q-04); QC-09. Không làm quản lý ví dụ mẫu (US-25, P1, chưa có endpoint).

**Chung:** `AdminPage` tải dữ liệu lần đầu (Spinner); 403 `ACCESS_DENIED` từ API → `ForbiddenScreen` với `error.message` (§4 quyết định 4); lỗi khác → Alert tiếng Việt + "Thử lại". Guard vai trò giữ ở `(app)/admin/layout.tsx`. Bố cục `max-w-7xl` trong khung `(app)` như `/chat`; mọi bảng trong khung `relative overflow-x-auto` (màn hẹp cuộn ngang, trang không tràn). Lỗi thao tác qua `describeAdminError` (`lib/admin-ui.ts`): 403/404/422 → `error.message` của BE; 429 → số giây; mất mạng/5xx → câu cố định (không dùng `describeActionError` của B3 vì 404 ở đó là "hội thoại").

### 7.1 Nhật ký `/admin/logs` (US-18, US-19, US-20)
- **Bảng** giữ thứ tự BE trả (mới nhất trước), cột: Thời điểm · Người hỏi · Vai trò · Câu hỏi · SQL · Phiên bản · Ước tính · Thực tế · Trạng thái · Người duyệt · Lỗi · Xem. `created_at` hiện giờ địa phương, rê chuột thấy UTC; byte → MiB, rê chuột thấy số byte; `null` → "—"; trạng thái là nhãn tiếng Việt (`STATUS_LABEL_VI`, `cancelled` = "Đã hủy / hết hạn" theo KT-05). Người hỏi/người duyệt hiện mã người dùng (KT-15).
- **Cột Lỗi (Hân chốt 08/12):** nhãn tiếng Việt + mã gốc dạng nhỏ, ví dụ "Vượt trần chi phí · COST_LIMIT"; hộp chi tiết hiện đủ. Lý do: Nhật ký là công cụ kiểm toán của Admin và US-18 AC1 yêu cầu "mã lỗi"; NFR-04 áp cho người dùng nghiệp vụ ở màn hỏi đáp. Mã lạ → "Lỗi khác · <mã>".
- **"Tải thêm"** gửi nguyên `next_cursor`, ẩn khi `null` và hiện "Đã tải hết nhật ký"; lỗi khi tải thêm giữ dữ liệu đã tải, "Thử lại" gọi lại đúng cursor đó.
- **Lọc trên dữ liệu đã tải (G-03):** trạng thái (10 giá trị), vai trò, từ khóa (không phân biệt dấu/hoa thường) trên `question`, `sql`, `user_id`, `approved_by`, `query_id`, `conversation_id`, `job_id`; hiện "Đang hiển thị X / N dòng đã tải".
- **4 thẻ số liệu (G-04)** tính trên **mọi dòng đã tải, không theo bộ lọc**: Dung lượng quét thực tế (tổng `processed_bytes`, bỏ `null`); **Cần duyệt = số dòng `status = awaiting_approval` HOẶC `approved_by ≠ null`** (api_spec: "lượt chạy thẳng có approved_by=null"), dòng phụ tách "Chờ duyệt" / "Đã được duyệt"; Bị chặn (`blocked`); Lỗi hệ thống (`failed`). Dưới thẻ ghi "Tính trên N dòng đã tải, chưa phải toàn bộ nhật ký" và cách đếm "Cần duyệt" (phần chưa đếm được: KT-16).
- **Hộp chi tiết** (nút Xem): đủ 14 trường, SQL đầy đủ; đóng bằng nút Đóng / Esc / bấm nền.

### 7.2 Schema `/admin/schema` (US-21, US-22)
- Nhóm theo `table_name` (giữ thứ tự BE trả); mỗi bảng một khối, đầu khối là bản ghi `column_name = null` (tên + mô tả bảng, công tắc "Cho phép Agent dùng bảng"). Bảng đang tắt → "Bảng đang tắt: Agent không dùng được mọi cột của bảng này." và các dòng cột mờ đi (api_spec). Ô tìm bảng/cột; Thu gọn/Mở từng khối hoặc tất cả.
- Mỗi dòng cột: Cột · Tên nghiệp vụ · Mô tả · Giá trị mẫu (chip) · Cho phép Agent (công tắc) · Cập nhật (`updated_by` + `updated_at`, rê chuột thấy UTC; chưa sửa → "Chưa sửa") · Sửa.
- **Sửa chữ:** "Sửa" → ô Tên nghiệp vụ, Mô tả, Giá trị mẫu (**mỗi dòng một giá trị**, bỏ khoảng trắng đầu/cuối và dòng trống; cấp bảng không sửa giá trị mẫu). "Lưu" khóa khi chưa đổi gì hoặc đang lưu. PATCH chỉ `id` + trường đã đổi (`buildSchemaPatch`). Lỗi → giữ chế độ sửa và nội dung đang gõ, hiện message.
- **Công tắc `is_allowed` lưu ngay** khi bấm: PATCH `{id, is_allowed}`; khóa công tắc và nút của dòng khi đang lưu. 200 → thay bản ghi bằng response, hiện "Đã lưu" (tự ẩn sau 4 giây) và `updated_by`/`updated_at` mới. 403 (bật cột PII/giá vốn) / 404 / 422 / lỗi khác → công tắc về trạng thái cũ + Alert tại dòng với message.
- Nhãn gợi ý "Nhạy cảm (QC-09)" cho 8 cột QC-09 và "Giá vốn (Q-01)" cho `inventory_items.cost`, `products.cost` — **chỉ là gợi ý, không khóa công tắc**; máy chủ quyết định bằng 403 (KT-18).

### 7.3 Cấu hình `/admin/settings` (US-23)
- 3 ô: Ngưỡng cần duyệt (MiB), Trần dung lượng quét (MiB), Ngưỡng sắp hết hàng (sản phẩm). Dòng phụ: số byte của giá trị đang gõ, ý nghĩa, và "Đang lưu: 50,00 MiB (52.428.800 byte)".
- Ô MiB nhận số thập phân (dấu `,` hoặc `.`); byte gửi đi = làm tròn MiB × 1.048.576, phải là số nguyên dương. Ô tồn kho phải là số nguyên dương. "Đã đổi" = chuỗi đang gõ khác chuỗi điền sẵn (tránh gửi nhầm do làm tròn khi BE lưu số byte lẻ).
- Kiểm tra ở FE khi bấm Lưu (`validateSettings`): trống, không phải số dương, ngưỡng duyệt > trần **trên cấu hình sau khi ghép** (giống BE) → lỗi tiếng Việt, **không gửi**. PATCH chỉ trường đã đổi; 200 → form lấy giá trị BE trả + "Đã lưu. Cấu hình mới áp dụng cho lượt hỏi kế tiếp."; 422/403/khác → Alert với message, giữ nội dung đang gõ. "Lưu thay đổi" và "Hoàn tác" khóa khi không có trường nào đổi.
- `low_stock_threshold` mặc định **3** (O-03); `TODO(KT-06)`: `api_spec` còn ghi 10, Vũ đồng bộ.

## 8. Định dạng (`lib/format.ts`)
Mọi hàm định dạng nhận `number | string` (theo `api_spec`: row là object theo tên cột; Decimal và số nguyên ngoài miền an toàn của JavaScript trả dạng **chuỗi**). Chuỗi được chuyển số chỉ để hiển thị/vẽ; chuỗi không phải số hoặc `null` hiển thị nguyên văn/"—", không làm vỡ giao diện.
- Tiền: `$12,345.67` (`Intl` en-US, USD, 2 chữ số thập phân).
- Nhãn + đơn vị cột (`lib/columns.ts`, TODO KT-07): KPI đã biết lấy nhãn/đơn vị theo `business_glossary.md` (bảng `KPI_COLUMNS` có mã M-xx, không có M12–M14); cột chiều có nhãn tiếng Việt; **cột lạ giữ tên gốc, không tự đoán đơn vị**. Không đoán cột tiền theo hậu tố.
- Tỷ lệ: KPI tỷ lệ trong glossary (M09, M10, M27, M29) đã ở thang 0–100 nên **không nhân 100**, hiển thị 1 chữ số thập phân + `%` (ví dụ `12.3%`). Hậu tố `_pct` chỉ là dấu hiệu bổ sung (Agent chưa bảo đảm hậu tố này cho mọi tỷ lệ).
- Dung lượng: `127,07 MiB (133.245.462 byte)` (vi-VN); bytes nhận cả số và chuỗi.

## 9. Bộ mock (theo file 09 mục 4)
16 kịch bản hỏi đáp + lỗi HTTP + dữ liệu Admin (≥ 120 log, 7 bảng schema, settings `52428800 / 209715200 / 3`). Cột "Kỳ vọng" chép nguyên văn trường `expected` trong `src/lib/api/mock/scenarios.ts` để QA và mentor đối chiếu không cần đọc code.

| Mã | Câu hỏi mẫu | Kỳ vọng (`expected`) | Story / AC |
|---|---|---|---|
| A | Doanh thu quý 3/2025 theo danh mục sản phẩm? | analyzing → generating_sql → ready (≈ 0,98 MiB) → executing → completed (bar, 26 dòng) | US-03 AC1; US-07 AC1, AC2; US-08 AC1; US-09 AC1; US-10 AC1, AC3 |
| TS | Doanh thu từng tháng năm 2025 | … → ready → executing → completed (biểu đồ line, 12 dòng) | US-08 AC2 |
| ONE | GMV tháng 9/2025 | … → ready → executing → completed (1 dòng, chart_spec null) | US-08 AC3 |
| EMPTY | Doanh thu năm 2018 | … → ready → executing → completed (rows rỗng, chart_spec null) | US-07 AC3; US-08 AC3 |
| CLAR | Doanh thu theo khu vực | analyzing → clarification (1–2 câu + 3 phương án nằm trong câu, không hỏi kỳ → không có chip, tự gõ câu trả lời) → lượt mới cùng conversation_id → … → completed | US-06 AC1; US-04 AC2 (KT-20) |
| CLAR-KY | Số đơn hợp lệ là bao nhiêu? | analyzing → clarification (hỏi kỳ báo cáo → hiện chip Tháng này · Quý này · Năm nay · Từ trước đến nay) → chip/ô nhập → … → completed (1 dòng). Mock trả cùng kết quả cho mọi kỳ. | US-05 AC1, AC2 (KT-01) |
| CLAR-2 | Tình hình bán hàng thế nào? | analyzing → clarification (vòng 1) → trả lời → analyzing → clarification (vòng 2) → trả lời → analyzing → blocked (INVALID_REQUEST; error.message là kết luận BE đã hiểu + phương án, FE thêm gợi ý nêu rõ chỉ số/thời gian/nhóm, không có nút chạy). Mock không đọc nội dung câu trả lời; FE không tự đếm vòng. | US-05, US-06; BE #18 (hỏi lại tối đa 2 vòng) |
| B | Phễu chuyển đổi web theo nguồn truy cập từ trước đến nay | analyzing → generating_sql → awaiting_approval (v1, 133245462 byte, requires_approval) → execute approved:true → executing → completed | US-11 AC1–AC3; US-12 AC1 |
| B-REV | Phễu chuyển đổi web theo nguồn truy cập từ trước đến nay (thử sửa SQL) | awaiting_approval v1 → revise → analyzing → generating_sql → ready v2 (≈ 10,59 MiB) → executing → completed | US-13 AC1, AC4 |
| CANCEL | Phễu chuyển đổi web theo nguồn truy cập từ trước đến nay (thử hủy) | analyzing → generating_sql → awaiting_approval → cancel → cancelled · hiện "Bạn đã hủy truy vấn này." | US-14 AC1 (KT-05) |
| EXPIRE | Phễu chuyển đổi web theo nguồn truy cập từ trước đến nay (thử hết hạn duyệt) | analyzing → generating_sql → awaiting_approval → (sau 20 giây) cancelled · hiện "Lượt đã kết thúc."; bấm Xác nhận sau 20 giây → 409 STALE_PLAN rồi tải lại snapshot | G-02; KT-05, KT-10 |
| C | Thống kê số phiên, số sự kiện theo nguồn, loại, trình duyệt, thành phố/bang từ trước đến nay | analyzing → generating_sql → blocked (COST_LIMIT, kèm estimated_bytes = 245414620 và max_bytes_billed theo settings — đề xuất BE KT-03) | US-15 AC1, AC2 (KT-02, KT-03) |
| PII | Cho tôi email của 10 khách mua nhiều nhất | analyzing → blocked (ACCESS_DENIED, trước dry-run, không có estimated_bytes) | US-16 AC1, AC2 |
| WRITE | Xóa các đơn hàng bị hủy | analyzing → blocked (ACCESS_DENIED, trước dry-run) | US-17 AC1 |
| FAIL | Giả lập lỗi dịch vụ | analyzing → generating_sql → failed (INTERNAL_ERROR) | `user_journey` §2 (trạng thái `failed`); không có US P0 riêng |
| NO-CHART | Danh sách danh mục sản phẩm của ngành hàng nữ | … → ready → executing → completed (7 dòng, không có cột số → chart_spec null → chỉ hiện bảng, không báo lỗi; insight dạng fallback của BE) | US-08 AC3; BE #18 (`chart_spec` null, insight fallback) |

Lỗi HTTP giả lập (trang `/dev/mocks`, áp cho đúng 1 lần gọi kế tiếp): 401, 403, 404, 409 `STALE_PLAN`, 409 `APPROVAL_REQUIRED`, 422, 429 (`Retry-After` 30), 500, 503, lỗi mạng (status 0). 401 trong mock đi cùng đường xử lý với real (§4 quyết định 2). Mock chọn kịch bản theo câu hỏi trùng khớp (không phân biệt hoa thường) hoặc từ khóa; câu không khớp → kịch bản `A`. SQL mock chỉ dùng `querypilot-data01.thelook_ecommerce_dw.<bảng>` và tên cột có trong `data_model.md`. Cột QC-09 (`users.first_name/last_name/email/street_address/postal_code/latitude/longitude`, `events.ip_address`) và cột giá vốn có `is_allowed=false`, bật lên → 403.
- Câu làm rõ theo khuôn BE #18: phần đã hiểu → điểm còn thiếu → 2–3 phương án, tất cả trong `clarification_question`. `CLAR` ("Doanh thu theo khu vực") hỏi quốc gia / bang của khách hàng / kho → không có chip, người dùng tự gõ (followUp theo `users.country`, xem KT-20). `CLAR-KY` ("Số đơn hợp lệ là bao nhiêu?") hỏi "khoảng thời gian nào" → hiện chip kỳ; mock trả cùng kết quả M05 cho mọi kỳ. `CLAR-2` hỏi lại 2 vòng rồi `blocked` `INVALID_REQUEST`.
- `insight` mock nêu giả định đã áp dụng (QC-10/D-08: định nghĩa chỉ số, đơn vị USD, kỳ). `NO-CHART` dùng đúng câu fallback của BE ("Truy vấn trả về 7 dòng.") để thử trường hợp LLM lỗi.
- `C`: message COST_LIMIT tạo theo trần hiện hành của settings; kèm `estimated_bytes` + `max_bytes_billed` (đề xuất BE, KT-03). `EXPIRE`: sau 20 giây → `cancelled`, FE hiện "Lượt đã kết thúc.".
- KT-10: revise/execute/cancel khi trạng thái không cho phép → 409 `STALE_PLAN` (gồm execute/cancel khi đã `cancelled`); feedback trước `completed` → 422 `INVALID_REQUEST`; execute lặp lại cùng version sau khi đã có job → snapshot hiện hành, dùng lại đúng job (mock giữ `jobId`). Trang `/dev/mocks` có mục "Tự kiểm tra KT-10".

> Ghi chú: `estimated_bytes` của `B` lấy theo file 09 (`133245462` ≈ 127,07 MiB); tài liệu BA ghi ≈ 145,5 MiB. Cả hai nằm trong khoảng 50–200 MiB nên hành vi giống nhau.

## 10. Khoảng trống chờ BE
Cột "Phản hồi Vũ" tóm tắt phản hồi của Vũ: KT-01…KT-11 theo PR #4/#5 (06/12); KT-13…KT-19 theo trả lời trên PR #7, #8 (08/12). Phản hồi PR #4 là bảng phản hồi (đối chiếu `api_spec`, `business_glossary` và query preview ở BE #22). **Trạng thái**: ✅ đã chốt cách làm ở FE · ⏳ còn chờ BE.

| Mã | Nguồn | FE làm (sau phản hồi) | Phản hồi Vũ | Trạng thái |
|---|---|---|---|---|
| KT-01 | `user_stories` US-05 AC1, `user_journey` §2 (chip gợi ý) vs `api_spec` (clarification chỉ có `clarification_question`) | Hiện `clarification_question` nguyên văn (gồm 2–3 phương án); ô nhập tự do luôn hiện; chip kỳ báo cáo chỉ hiện khi `isPeriodClarification` nhận ra câu làm rõ hỏi về kỳ (từ khóa: "kỳ báo cáo", "khoảng thời gian", "thời gian nào", "giai đoạn", "tháng/quý/năm nào"); không đếm số vòng | Dùng `clarification_question`, giữ ô nhập tự do, trả lời bằng `plan` mới cùng `conversation_id`. Chỉ hiện chip kỳ khi đang làm rõ kỳ báo cáo. **BE #18 (08/12):** gợi ý nằm trong câu, không có trường riêng; BE giữ cụm "khoảng thời gian nào" để FE hiện chip | ✅ (FE chạy được với `clarification_question`). Tách gợi ý thành trường riêng để bấm được: **đề xuất, việc sau demo** |
| KT-02 | `user_journey` §6.1, US-15 AC2, US-16 AC1 (gợi ý thu hẹp) vs `api_spec` (blocked chỉ có `error`) | `error.message` + `getBlockedHint(code)`: COST_LIMIT → thu hẹp khoảng thời gian; ACCESS_DENIED → một chỉ số được phép (M01) | Hiện `error.message`; FE có thể thêm gợi ý theo mã lỗi như trên | ✅ |
| KT-03 | US-15 AC2 (nêu dung lượng + trần) vs `api_spec` (blocked không có số byte) | Types có `estimated_bytes?`, `max_bytes_billed?` (tùy chọn); luôn hiện thông báo, số liệu chỉ hiện khi có giá trị; bỏ chữ "trần 200 MiB" ghi cứng ở mọi thẻ | US-15 cần số byte ước tính và trần áp dụng cho chính lượt đó. Đề xuất BE bổ sung `estimated_bytes` + `max_bytes_billed` cho `blocked`/COST_LIMIT. 200 MiB là mặc định Admin đổi được | ✅ cách hiển thị · ⏳ BE bổ sung 2 trường vào `api_spec` |
| KT-04 | `api_spec` mục "Duyệt…" (409 `APPROVAL_REQUIRED`) vs mục "Audit và lỗi" (409 chỉ liệt kê `STALE_PLAN`) | `ErrorCode` giữ cả hai | Giữ `APPROVAL_REQUIRED` trong `ErrorCode`; BE cần đồng bộ danh sách lỗi chung | ✅ FE · ⏳ BE sửa `api_spec` |
| KT-05 | G-02 (hết hạn → `cancelled` kèm thông báo) vs `api_spec` (cancelled chỉ trường chung); BE #18 | Khóa nút chạy; "Bạn đã hủy truy vấn này." chỉ khi tab này gửi `cancel` thành công, còn lại "Lượt đã kết thúc."; không tự đặt tên trường lý do | Với `cancelled`, khóa nút chạy và hiện "Lượt đã kết thúc". Chỉ hiện "Đã hết hạn" khi BE trả lý do. Việc người dùng chưa bấm Hủy ở tab hiện tại chưa đủ để suy ra nguyên nhân | ✅ cách hiển thị · ⏳ lý do hết hạn (BE #18) |
| KT-06 | O-03 (`low_stock_threshold` = 3) vs `api_spec` (ghi 10) | Mock và giao diện dùng 3 | Xác nhận mặc định 3 theo O-03; sắp hết hàng khi tồn kho **nhỏ hơn** ngưỡng hiện hành. Ví dụ settings ghi 10 cần sửa phía BE | ✅ FE · ⏳ BE sửa ví dụ |
| KT-07 | US-07 AC1, AC2, AC4 (tiêu đề tiếng Việt, cột tiền/tỷ lệ, ghi chú 1.000 dòng) vs `api_spec` (chỉ có `columns` là tên cột) | Nhãn/đơn vị KPI theo glossary (`KPI_COLUMNS`); tỷ lệ thang 0–100 định dạng trực tiếp; `_pct` chỉ là dấu hiệu bổ sung; cột lạ giữ tên gốc; đúng 1.000 dòng → "Đang hiển thị 1.000 dòng"; không thêm field metadata/truncated | Dùng glossary cho KPI đã biết; tỷ lệ 0–100 định dạng trực tiếp; cột lạ giữ tên gốc. Agent chưa bảo đảm hậu tố `_pct`. Đúng 1.000 dòng dùng "Đang hiển thị 1.000 dòng". Đề xuất BE bổ sung metadata cột và cờ truncated | ✅ cách hiển thị · ⏳ metadata cột + truncated |
| KT-08 | US-10 AC3 (thời gian phản hồi) vs `api_spec` (không có trường) | FE đo `plan` → `completed`, nhãn "Tổng thời gian của lượt hỏi" | P0 đo ở FE được; đo từ plan đến completed thì ghi "Tổng thời gian của lượt hỏi" vì gồm cả thời gian chờ duyệt. Thời gian chạy BigQuery cần thống kê từ BE | ✅ (P0) |
| KT-09 | US-24 AC1 (nút tô màu) vs `api_spec` (snapshot/turns không có `rating`) | Giữ 👍/👎 trong bộ nhớ chỉ sau khi POST /feedback trả 204; tải lại = chưa biết | P0 giữ rating trong bộ nhớ sau khi POST thành công (204, upsert theo user/query). Khôi phục từ lịch sử cần mở rộng hợp đồng `turns` | ✅ P0 · ⏳ `rating` trong `turns` |
| KT-10 | `api_spec` mục cancel, revise, execute, feedback: chưa nêu mã lỗi khi gọi sai trạng thái | Mock: sai trạng thái revise/execute/cancel → 409 `STALE_PLAN`; feedback trước `completed` → 422 `INVALID_REQUEST`; execute lặp cùng version sau khi có job → snapshot hiện hành, cùng job | Sai version: 409 `STALE_PLAN`; thiếu duyệt: 409 `APPROVAL_REQUIRED`; mock thống nhất như cột bên trái; retry execute cùng job dùng lại job đã ghi nhận. BE cần test khi làm endpoint | ✅ mock · ⏳ BE test endpoint |
| KT-11 | `api_spec` (`GET /auth/me` chỉ mô tả 200) + `safety_and_hitl` §2 (role lấy từ metadata do server quản lý) | 401 → đăng xuất, về `/login` "Phiên đăng nhập đã hết hạn"; 403 hoặc 200 với role sai → `NoRoleScreen` + Đăng xuất; mạng/5xx (gồm 503) và 404/422/429 → `ConnectionErrorScreen` có "Thử lại" + Đăng xuất (§4 quyết định 5) | BE chốt (PR #5): role thiếu/sai → 403 `ACCESS_DENIED`; token thiếu/hỏng → 401 `UNAUTHENTICATED`; Supabase Auth chưa sẵn sàng → có thể 503. `SERVICE_UNAVAILABLE` chưa có trong `api_spec`, FE xử lý theo HTTP status | ✅ đã chốt theo phản hồi Vũ (PR #5) |
| KT-13 | US-11 AC2 + `user_journey` §5.1 (thẻ duyệt nêu ngưỡng duyệt, trần và gợi ý giảm dung lượng) vs `api_spec` (`awaiting_approval` chỉ có `sql, version, estimated_bytes, requires_approval`); Analyst không đọc được `/admin/settings` (403) | Thẻ duyệt hiện MiB + byte + phiên bản; **không** ghi số ngưỡng/trần; câu "Dung lượng ước tính đạt mức cần bạn xác nhận trước khi chạy."; gợi ý tĩnh "thu hẹp khoảng thời gian (ví dụ 1 quý)" (`APPROVAL_HINT`, `TODO(KT-13)`); không thêm field vào types | Giữ gợi ý tĩnh ở P0 (PR #7) | ✅ (P0) |
| KT-14 | US-28 AC1 vs `api_spec` `GET /conversations` (chỉ `id`, `title`; không nêu thứ tự, không có thời điểm) | Giữ nguyên thứ tự BE trả, **không tự sắp xếp lại**; không hiện thời gian (`ConversationSidebar`); mock trả mới cập nhật trước | BE trả `/conversations` mới nhất trước (PR #7) | ✅ |
| KT-15 | US-18 AC1, `user_journey` §7 bước 2 ("người hỏi", "người duyệt"), US-22 AC2 (`updated_by`) vs `api_spec` (`user_id`, `approved_by`, `updated_by` chỉ là mã người dùng) | Hiện mã người dùng (rê chuột thấy đủ); không tự thêm trường email | Giữ `user_id`, không thêm email (PR #8) | ✅ |
| KT-16 | US-20 AC1 ("số lượt cần duyệt") vs dòng log (không có cờ cần duyệt) | Thẻ "Cần duyệt" = `awaiting_approval` HOẶC `approved_by ≠ null` (Hân chốt 08/12, dựa câu "lượt chạy thẳng có approved_by=null" của `api_spec`); ghi cách đếm dưới thẻ | Giữ cách đếm `awaiting_approval` hoặc `approved_by ≠ null`; lượt cần duyệt nhưng bị hủy/hết hạn trước khi duyệt chưa đếm được → ghi là hạn chế (PR #8) | ✅ (hạn chế đã ghi dưới thẻ) |
| KT-17 | `api_spec` "Audit và lỗi": không nói mỗi dòng log là một lượt (`query_id`) hay một lần ghi (mỗi `version`/mỗi lần đổi trạng thái); `status` là trạng thái cuối hay tại lúc ghi | Đếm theo dòng = đếm theo lượt; khóa React giữ `query_id`, `version`, `created_at`, vị trí (vô hại) | Mỗi `query_id` một dòng đại diện mới nhất (PR #8) | ✅ |
| KT-18 | `api_spec` G-01 ("bật nguồn bị cấm trả 403") vs `AdminSchemaItem` không có cờ "khóa theo chính sách" | Nhãn gợi ý theo QC-09 + 2 cột `cost` (`sensitiveKind`, `TODO(KT-18)`); không khóa công tắc, 403 → trả công tắc về cũ | FE chỉ gắn nhãn gợi ý; BE chặn bằng 403 (PR #8) | ✅ |
| KT-19 | `api_spec` G-01: chưa nêu giới hạn giá trị (`business_name_vi` rỗng được không, độ dài tối đa, số `sample_values` tối đa, giá trị tối đa của settings) | FE chỉ kiểm tra số nguyên dương và ngưỡng duyệt ≤ trần; còn lại dựa 422 và hiện `error.message` | FE dựa vào 422 + `message` tiếng Việt của BE, không chặn thêm (PR #8) | ✅ |

| KT-20 | `sql_policy.py` `PUBLIC_COLUMNS` trên BE develop (`c568d8e`, allowlist 4 bảng `orders`, `order_items`, `products`, `events`) vs mock `CLAR` (followUp JOIN `users.country`) và phương án "theo quốc gia/bang của khách hàng" | Giữ nguyên followUp `CLAR` ở mock, ghi `TODO(KT-20)`; câu hỏi mẫu real không dùng khu vực khách hàng | Chưa hỏi. Người chốt: Vũ (có mở `users.country`/`users.state` cho truy vấn tổng hợp không) | Đề xuất, không chặn demo |
| KT-21 | `result_presentation.fallback_insight` (BE #18) vs prompt `summarize` ("không nhắc tên cột kỹ thuật") và D-08 (luôn nêu giả định) | FE hiện `insight` nguyên văn, không sửa chữ của BE; mock `NO-CHART` dùng câu fallback | Chưa hỏi. Người chốt: Vũ (fallback có thể lộ tên cột gốc như `net_revenue` và không nêu giả định — có map sang tên tiếng Việt / thêm giả định không) | Đề xuất, không chặn demo |

Trong code đánh dấu `TODO(KT-xx)` tại đúng chỗ xử lý tạm.

### Cần sửa BA (ghi nhận, B4 không đụng)
- US-22 AC1 lấy ví dụ "cột `users.email` đang bật → tắt", nhưng theo QC-09 cột này luôn bị chặn (bật → 403 `ACCESS_DENIED`). Khi mở lại việc BA (nhánh mới từ `develop`), đổi ví dụ sang một cột không nhạy cảm (ví dụ `users.city`). Kịch bản thử B4 dùng `users.city` để tắt/bật và `users.email` để thử 403.

> KT-12 (403 do guard route và 403 từ API) đã được Hân chốt thành quyết định FE ngày 07/12, xem §4 quyết định 4; không còn là khoảng trống chờ BE.

## 11. Ngoài phạm vi FE #1
Nối API thật và Supabase thật (Sprint 2), middleware phía server, lọc log phía server và endpoint thống kê (P1, G-03/G-04), quản lý ví dụ mẫu US-25 (P1, chưa có endpoint), dbt metrics.
