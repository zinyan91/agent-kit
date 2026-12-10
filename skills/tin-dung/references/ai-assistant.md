# Trợ lý AI (Gemini) trong CustomerManager

Tài liệu mô tả Trợ lý AI trong app: đường gọi Gemini qua máy chủ, nơi giữ khóa, cách chọn model, các công cụ AI được gọi để đọc dữ liệu thật, kho tri thức và cách thêm phần báo cáo mới cho AI đọc. **Mã nguồn là chuẩn cuối cùng**; tài liệu viết theo mã ngày 2026-12-02 (sau commit `8e21d50`). Tra theo tên hàm/hằng thì chắc hơn số dòng.

## Mục lục

1. [Kiến trúc tổng thể](#1-kiến-trúc-tổng-thể)
2. [Proxy `gemini-proxy` và khóa trong `SystemSecrets`](#2-proxy-gemini-proxy-và-khóa-trong-systemsecrets)
3. [Trang cấu hình `/admin/ai`](#3-trang-cấu-hình-adminai)
4. [Client `geminiClient.ts`: model, dự phòng, hạn chờ, ghi thời gian](#4-client-geminiclientts-model-dự-phòng-hạn-chờ-ghi-thời-gian)
5. [Lời dặn hệ thống và ngữ cảnh (`systemContext`)](#5-lời-dặn-hệ-thống-và-ngữ-cảnh-systemcontext)
6. [Vòng gọi công cụ và các công cụ](#6-vòng-gọi-công-cụ-và-các-công-cụ)
7. [Kho tri thức `triThuc/`](#7-kho-tri-thức-trithuc)
8. [Giao diện chat `src/components/ai/`](#8-giao-diện-chat-srccomponentsai)
9. [Thêm một phần báo cáo mới cho AI đọc](#9-thêm-một-phần-báo-cáo-mới-cho-ai-đọc)
10. [Các điểm dễ sai](#10-các-điểm-dễ-sai)
11. [Sổ tra nhanh tệp/hàm](#11-sổ-tra-nhanh-tệphàm)

---

## 1. Kiến trúc tổng thể

Trong mã CustomerManager đang làm việc ngày 10/12/2026, Felix có thể dùng Gemini API hoặc Antigravity. `useAiProvider` đọc nguồn chat từ hành động `chat-provider` của `gemini-proxy`. Proxy xác thực tài khoản trước khi kiểm tra cấu hình Antigravity toàn hệ thống hoặc theo tài khoản. Khi sửa luồng này, đối chiếu `supabase/functions/gemini-proxy/index.ts`, `scripts/antigravity-bridge.mjs` và `scripts/antigravity-acp.mjs`. Các mục Gemini bên dưới mô tả nhánh gọi Google.

```
AiChatDialog ──► useAiAssistant ──► streamGeminiContent (geminiClient.ts)
                                        │  resolveGeminiProxyEndpoint (JWT người dùng)
                                        ▼
                       Supabase Edge Function gemini-proxy ──► generativelanguage.googleapis.com
                                        │  đọc khóa bằng service_role
                                        ▼
                               public."SystemSecrets" (Key = 'gemini_api_key')
```

- Trình duyệt **không bao giờ** giữ khóa Gemini. Mọi lời gọi (chat SSE và trích JSON từ tệp) đi tới `${VITE_SUPABASE_URL}/functions/v1/gemini-proxy?model=...&method=...` kèm `Authorization: Bearer <access_token>` và `apikey: <anon key>`.
- Chat dùng `streamGenerateContent` (SSE). Trích dữ liệu có cấu trúc từ tệp (`generateJsonFromAttachment` trong `geminiJson.ts`, dùng bởi `creditExtract.ts` và `docExtract.ts`) dùng `generateContent`.
- Dữ liệu thật (báo cáo, khách hàng, KPI) **không** nhồi sẵn vào lời dặn mà AI tự gọi công cụ (function calling) khi cần; công cụ chạy trong trình duyệt bằng phiên Supabase của người dùng nên RLS vẫn áp dụng như mọi màn hình khác.

Lịch sử: trước 2026-12-01 trình duyệt gọi thẳng Google với `?key=...` (khóa lộ trong bundle và tab Network). Commit `c6f89b5` chuyển sang proxy, gỡ `getGeminiApiKey`, `saveCustomGeminiApiKey`, `VITE_GEMINI_API_KEY` khỏi client và `.env.example`.

## 2. Proxy `gemini-proxy` và khóa trong `SystemSecrets`

Tệp: `supabase/functions/gemini-proxy/index.ts` (Deno), luật thuần ở `rules.ts`. Triển khai bằng `supabase functions deploy gemini-proxy`, **`verify_jwt` phải bật** (mặc định).

Một endpoint, hai nhánh, phân biệt bằng query string:

| Nhánh | Điều kiện | Xử lý |
| :--- | :--- | :--- |
| Proxy | có `model` hoặc `method` trên URL | Xác minh JWT (`admin.auth.getUser`) → `validateProxyTarget` (method thuộc `streamGenerateContent`/`generateContent`; tên model khớp `^[A-Za-z0-9._-]{1,80}$`, không phải `.`/`..`) → đọc khóa → `fetch` Google với header `x-goog-api-key`, stream nguyên `body` về client, gắn header `X-Gemini-Upstream: 1` |
| Quản trị | không có query | Xác minh JWT → đọc `UserRoles.Role` → `canConfigureAiKey` (chỉ `master_admin`) → `body.action`: `status` (trả `{ ok, activated }`, đọc khóa bỏ qua cache) hoặc `activate` (kiểm định dạng `validateGeminiKeyInput`, gọi thử `GET /v1beta/models?pageSize=1` với Google, đạt mới `upsert` vào `SystemSecrets`) |

Mã lỗi nhánh proxy (JSON `{ error: { code, message } }`):

| HTTP | `code` | Ý nghĩa | Client xử lý (`openStream`) |
| :--- | :--- | :--- | :--- |
| 401 | `AUTH_REQUIRED` | JWT thiếu/hết hạn | Lỗi chặn, không thử model khác |
| 400 | `INVALID_TARGET` | Tên model/method sai | Như lỗi 400 thường |
| 428 | `GEMINI_NOT_CONFIGURED` | Chưa có khóa | Lỗi chặn, báo `MSG_GEMINI_NOT_CONFIGURED` (Master Admin vào Quản trị → Trợ lý AI) |
| 500 | `PROXY_ERROR` | Lỗi trong function | Thử model kế tiếp |
| khác | — | Mã của Google chuyển nguyên | `describeGeminiFailure` dịch sang tiếng Việt |

404 mà **không** có `X-Gemini-Upstream: 1` và `code === 'NOT_FOUND'` nghĩa là function chưa deploy (client báo riêng, lỗi chặn); 404 từ Google nghĩa là model không còn.

Đọc khóa (`readGeminiKey`): `SystemSecrets` trước, rỗng thì lấy biến môi trường `GEMINI_API_KEY` của function. Khóa khác rỗng được cache trong isolate 60 giây (`KEY_CACHE_TTL_MS`, `isKeyFresh`); `activate` ghi đè cache ngay.

Bảng `SystemSecrets` (migration `86_system_secrets.sql`, rollback ở `supabase/rollbacks/86_system_secrets_rollback.sql`): cột `Key` (PK), `Value`, `UpdatedAt`, `UpdatedBy`. `REVOKE ALL ... FROM PUBLIC, anon, authenticated`, chỉ `GRANT` cho `service_role`, RLS bật và không có policy. Không client nào đọc được, kể cả Master Admin; trang quản trị chỉ biết "đã kích hoạt hay chưa". Test RLS: `systemSecretsRls.test.ts`.

## 3. Trang cấu hình `/admin/ai`

| Phần | Tệp |
| :--- | :--- |
| Route | `src/App.tsx` (`<Route path="ai" ...>` trong khối admin, lazy `AiConfigView`) |
| Mục menu | `src/lib/adminNav.ts`: `{ id: 'ai', label: 'Trợ lý AI', path: '/admin/ai', capability: 'ai.configure' }` |
| Quyền | `src/lib/permissions.ts`: `'ai.configure': ['master_admin']`; `AiConfigView` kiểm `can('ai.configure')`. Ranh giới thật là `canConfigureAiKey` trong function |
| Gọi máy chủ | `src/lib/api/aiConfigApi.ts`: `getAiActivationStatus()` / `activateAiKey(key)` qua `supabase.functions.invoke('gemini-proxy', { body })`; 404 → "Chưa triển khai Edge Function" |
| Trạng thái | `src/hooks/useAiKeyConfig.ts` |

Luồng kiểu kích hoạt Office: đã có khóa thì chỉ hiện **Đã kích hoạt** và nút **Đổi khóa**, không bao giờ hiện lại khóa cũ.

## 4. Client `geminiClient.ts`: model, dự phòng, hạn chờ, ghi thời gian

### 4.1 Danh sách model

| Hằng | Giá trị |
| :--- | :--- |
| `DEFAULT_AI_MODEL` | `gemini-3.6-flash` |
| `AVAILABLE_AI_MODELS` | 3.6 Flash, 3.8 Flash, 3.1 Flash Lite (ô chọn model trong `AiChatDialog`) |
| `FALLBACK_AI_MODELS` | `gemini-3.6-flash` → `gemini-3.1-flash-lite` → `gemini-3.8-flash` |

3.8 Flash bị xếp cuối vì đo ngày 09/11/2026 nó chưa trả lời sau 30 giây trong khi 3.6 Flash trả lời sau 1,2 giây (commit `074966a`). Model người dùng chọn tay luôn đứng đầu danh sách thử: `orderCandidateModels([model, ...FALLBACK_AI_MODELS])`, bỏ trùng.

### 4.2 Thứ tự thử và bộ nhớ model (sống trong phiên trang)

- `unavailableModels`: model trả **404** bị loại khỏi danh sách cho tới khi tải lại trang.
- `slowModelsUntil`: model **quá hạn chờ** (fetch bị `AbortError` trước khi có header) bị xếp xuống cuối trong `SLOW_MODEL_PENALTY_MS` = 10 phút (commit `96eb301`).
- Lỗi 429 (hết hạn mức), 5xx, 400... chỉ chuyển sang model kế tiếp trong lượt đó, **không** ghi nhớ, không phạt 10 phút.
- `resetModelMemory()` xóa cả hai bộ nhớ (dùng trong test).
- Lỗi chặn (`fatal`: chưa có khóa, phiên hết hạn, chưa deploy function) dừng ngay, không thử model khác.
- Khi mọi model hỏng: nếu có `systemContext` thì thử `buildDirectSystemDataResponse` (trả lời đếm/liệt kê từ dữ liệu đã tải, gọi `onFallback`); không có thì ném `AiUnavailableError` với lý do đáng báo nhất (ưu tiên lỗi không phải 404).

### 4.3 Hạn chờ, mức suy nghĩ

| Điểm | Giá trị |
| :--- | :--- |
| Hạn chờ tới header đầu | `HEADER_TIMEOUT_MS` 30 s; `HEADER_TIMEOUT_WITH_FILES_MS` 90 s khi suy nghĩ sâu, có tệp đính kèm hoặc `docContext` > 2000 ký tự. Hạn chờ chỉ áp tới lúc có phản hồi, không cắt luồng trả lời dài |
| `reasoningDepthFor` | `deep` khi câu hỏi chứa *phân tích, thẩm định, đánh giá, so sánh, có nên, đề xuất, tính toán, phương án, kịch bản, khả năng trả nợ, nhu cầu vốn*; còn lại `quick` |
| `thinkingConfigFor` | `gemini-3*`: `thinkingLevel` `high`/`low`; `gemini-2.5*`: `thinkingBudget` `-1`/`0` |
| `generationConfig` | `temperature: 0.4`, `maxOutputTokens` 8192 (deep) / 4096 |
| 400 khi có `thinkingConfig` | Gửi lại đúng model đó không kèm thinking, ghi chú "gửi lại vì bị từ chối cấu hình suy nghĩ" |

### 4.4 Ghi thời gian

`streamGeminiContent` gọi `extras.onAttempt({ model, ms, outcome: 'ok'|'timeout'|'error', note })` cho từng lần thử. `useAiAssistant` gom lại và in một dòng `console.info` bằng `describeAiTiming` (`src/lib/ai/aiTiming.ts`), dạng `[AI] chuẩn bị … · Gemini trả chữ đầu sau … · tổng … · N tệp đính kèm · có/không gọi công cụ · model: A quá hạn chờ sau 30.0 giây → B trả lời sau 1.2 giây`. Dùng dòng này để biết chậm ở bước chuẩn bị, ở model nào, hay ở khâu viết câu trả lời.

## 5. Lời dặn hệ thống và ngữ cảnh (`systemContext`)

`streamGeminiContent(messages, docContext, model, systemContext, extras)` ghép `system_instruction` theo thứ tự:

1. `SYSTEM_INSTRUCTION` (hằng lớn trong `geminiClient.ts`): cách nghĩ của chuyên gia tín dụng, mục 5–12 là nền tảng nghiệp vụ (BCTC, sao kê, thẩm định TT39, ngành...), **mục 13** mô tả Trung tâm báo cáo ("Gồm 6 phần dữ liệu vận hành": Theo dõi đến hạn, Danh mục đang vay & huy động, Danh mục & tổng hợp, Báo cáo nợ, Thu nợ giải ngân, KQKD) và khi nào gọi `docTrungTamBaoCao`; **mục 14** nói khi nào gọi `traCuuKhachHang` và `docTeamKpiVaTienDo`. Test `geminiRequest.test.ts` khóa vài cụm chữ (có "suy luận từng bước", "không bịa số"; không còn "CHỈ TRẢ LỜI VỀ VĂN THƯ", "BẮT BUỘC TUÂN THỦ TUYỆT ĐỐI").
2. `TRANG NGƯỜI DÙNG ĐANG MỞ: <path>` nếu có `extras.currentPath`; với `/tools/reports` hoặc `/hub/reports` có thêm chú thích liệt kê các tab.
3. `dungChiDanTriThuc(kho)` (bản đồ chủ đề) nếu đã nạp kho tri thức (§7).
4. `formatSystemContextPrompt(systemContext)` nếu có.
5. `NGỮ CẢNH VĂN BẢN ĐANG XEM XÉT:` + `docContext` (văn bản Văn thư đang bàn, nội dung đã truy xuất).

`src/lib/ai/systemContext.ts`:

- `fetchSystemContextData({ includeDocs, includeCustomers, includeFinancials, liveFinancialProfile })` tải song song; nguồn nào lỗi thì bỏ nguồn đó. `useAiAssistant` chỉ bật `includeDocs` khi `mentionsDispatch` hoặc đang bàn một văn bản, `includeCustomers` khi `mentionsCustomers`, BCTC khi `mentionsFinancials` (trên trang báo cáo thì phải nhắc rõ BCTC/B01/B02/doanh nghiệp).
- `formatSystemContextPrompt` in 3 mục: Văn thư, Khách hàng (tối đa 50 tên/CIF/CCCD/SĐT, kèm dặn dùng `traCuuKhachHang` để xem chi tiết), BCTC doanh nghiệp. Mục nào không tải (`docsLoaded === false`, `customersLoaded === false`, `financialProfile === undefined`) thì **không in**, để AI không hiểu nhầm "hệ thống trống".
- `mentionsReports`, `mentionsAccountData`: dùng để tắt bộ nhớ câu trả lời dùng chung (§8).

Truyền ngữ cảnh người dùng: `AiChatDialog` → `useAiAssistant(userId, { currentPath, allowedModules, userRole, liveFinancialProfile })` → `extras` của `streamGeminiContent`.

## 6. Vòng gọi công cụ và các công cụ

### 6.1 Vòng lặp (`toolLoop.ts`)

`runToolLoop(openTurn, contents, tools, onToolUse)`: mỗi lượt đọc SSE, gom `parts`; có `functionCall` thì chạy song song các công cụ, nối `{ role: 'model', parts }` và `{ role: 'user', parts: [functionResponse...] }` rồi gọi lượt mới. `SO_LUOT_CONG_CU_TOI_DA = 4`: từ lượt thứ 5 gửi không kèm `tools`, buộc AI trả lời. Công cụ ném lỗi → `functionResponse.response.loi`; thành công → `response.ketQua`. Lượt sau dùng đúng model đã chọn (`chosenModel`), không chạy lại dự phòng.

### 6.2 Khai báo công cụ theo quyền

Trong `streamGeminiContent`:

```ts
const allowDataTools = extras.tools !== false && extras.allowedModules !== undefined;
const canReadReports   = allowDataTools && canOpenScreen(allowedModules, 'reports');   // module credit HOẶC tools
const canReadCustomers = allowDataTools && canOpenScreen(allowedModules, 'customers'); // module credit
const canReadKpi       = allowDataTools && canOpenPath(allowedModules, '/team-kpi') && Boolean(userId && userRole);
```

Không đủ quyền thì công cụ **không được khai báo** cho Gemini; trong handler vẫn kiểm lại cờ và trả `{ khongCoQuyen: '...' }`. `allowedModules` lấy từ `useOptionalModules()`: không có provider → `undefined` (tắt mọi công cụ dữ liệu); provider chưa `ready` → `[]`.

### 6.3 Bảng công cụ

| Tên gọi (Gemini) | Tệp | Tham số | Đọc gì |
| :--- | :--- | :--- | :--- |
| `traCuuHeThong` | `tools/traCuuHeThong.ts` | `chuDe` (mã chủ đề hoặc từ khóa; trống = danh sách) | Kho tri thức (§7). Chỉ khai báo khi `hoiVeCachDungHeThong(câu hỏi)` khớp hoặc đang ở trang báo cáo, vì mỗi lần gọi công cụ là thêm một lượt gửi lại cả lời dặn và tệp |
| `docTrungTamBaoCao` | `tools/docBaoCaoHeThong.ts` | `phanMuc`, `tuKhoa` | Số liệu Trung tâm báo cáo (§6.4) |
| `traCuuKhachHang` | `tools/traCuuKhachHang.ts` | `tuKhoa` (tên/CIF/CCCD/SĐT), `trangThai` (`active` mặc định / `archived` / `ALL`), `trangSo` (50 KH/trang) | `fetchCustomersStrictAPI({ includeArchived: true }, getActiveOwnerScope())`. Khớp đúng 1 CIF/CCCD, hoặc có từ khóa và ra ≤ 3 KH → đọc hồ sơ 360° (`fetchDefault360`: HĐTD, KUNN, gốc đã trả, kỳ quá hạn, TSBĐ, HĐTC, thẻ, sổ tiết kiệm & vay cầm cố) và định dạng bằng `dinhDangHoSo360`; còn lại trả bảng danh sách (`dinhDangDanhSachKhachHang`) |
| `docTeamKpiVaTienDo` | `tools/docKpiVaTienDo.ts` | `thang` (`YYYY-MM`, mặc định tháng hiện tại), `cheDo` (`month`/`ytd`) | Team của tài khoản (hoặc team đang hoạt động đầu tiên), `teamPermissions` quyết xem cả team hay chỉ cá nhân; `fetchKpiDashboard` + `buildKpiDashboard` và `fetchProgress` (tối đa 20 hồ sơ tiến độ). Chưa có test mock riêng |

### 6.4 `docTrungTamBaoCao`

`PhanMucBaoCao = 'tat-ca' | 'kqkd' | 'den-han' | 'danh-muc' | 'bao-cao-no' | 'thu-no-giai-ngan'`. `chonPhanMucBaoCao` nhận giá trị lạ hoặc trống → `tat-ca`.

| `phanMuc` | Nguồn (mặc định trong `BaoCaoToolDeps`) | Định dạng |
| :--- | :--- | :--- |
| `den-han` | `loadAlertSnapshot(today)` | `dinhDangDenHanChoAi`: kỳ due, KUNN, HĐTD, định giá TSBĐ sắp hết hạn; tối đa 15 dòng/mục |
| `danh-muc` | cùng snapshot trên (nạp **một lần** cho cả hai phần) | `dinhDangDanhMucChoAi` qua `buildLoanPortfolioTables`; 15 dòng, có `tuKhoa` thì 30; bảng `matrix` không liệt kê nếu không có từ khóa |
| `bao-cao-no` | `fetchDebtReportsAPI` | `dinhDangBaoCaoNoChoAi` (`docBaoCaoNo.ts`) |
| `thu-no-giai-ngan` | `fetchDisbursementReportsAPI` + `fetchLoanOfficersAPI` | `dinhDangThuNoGiaiNganChoAi` (`docThuNoGiaiNgan.ts`) |
| `kqkd` | `fetchKqkdSheetAPI` | `dinhDangKqkdChoAi`: chỉ dòng `visibleRows`, cột diff/GAP tính bằng `cellValue` |
| `tat-ca` | tất cả | thứ tự in: đến hạn, danh mục, báo cáo nợ, thu nợ giải ngân, KQKD |

Kết quả: `{ trang: '/tools/reports', phanMuc, noiDung }`. **Lỗi từng phần không làm hỏng cả công cụ**: mỗi nguồn được bọc `.then(ok).catch(error)`, phần lỗi in một dòng `Lỗi nạp <tên phần>: <thông điệp>` và các phần khác vẫn trả. Snapshot lỗi khi đọc `tat-ca` chỉ in một dòng (dưới "Theo dõi đến hạn"). Danh mục cán bộ lỗi thì vẫn trả Thu nợ giải ngân, chỉ hiện mã thay tên.

Hai formatter cùng khuôn: sắp kỳ tăng dần, tối đa 30 dòng mỗi bảng, có `tuKhoa` thì chỉ tra theo mã KH hoặc tên bỏ dấu qua các kỳ.

- `dinhDangBaoCaoNoChoAi`: xu hướng các kỳ (dư nợ, nhóm 2, nhóm 3–5, tỷ lệ nợ xấu, TLDP), phân bố nhóm kỳ mới nhất, KH nhóm 2–5 (`listGroupedDebt`: hiện hữu / mới vào nhóm, xếp theo CIC hay tự phân loại), chuyển nhóm so với kỳ trước (`compareDebtReports`). Nhóm so sánh là `effectiveGroup` (nhóm tham chiếu CIC).
- `dinhDangThuNoGiaiNganChoAi`: điền mã cán bộ thiếu bằng `fillMissingOfficers` như giao diện; bảng theo kỳ, theo cán bộ kỳ mới nhất (`summarizeByOfficer`), danh sách giải ngân, tất toán (`isSettled`), thu nợ một phần. Từ khóa khớp cả tên cán bộ.

## 7. Kho tri thức `triThuc/`

Mục đích: nguồn duy nhất cho AI về **cách hệ thống này được làm** (trang nào, nút nào, tính thế nào). Câu hỏi nghiệp vụ chung thì AI trả lời bằng hiểu biết chuyên môn.

- Nội dung: `src/lib/ai/triThuc/noi-dung/*.md`, nạp lười bằng `import.meta.glob(..., { query: '?raw' })` trong `khoTriThuc.ts` (`taiKhoTriThuc`, cache promise, lỗi thì xóa cache).
- Phân tích: `phanTichTriThuc.ts` → `docChuDe` (bỏ BOM, đổi CRLF thành LF trước khi tách frontmatter), `traChuDe` (khớp id, rồi chấm điểm theo cụm từ trong `tieuDe` + `tuKhoa`, có dấu thì so có dấu, trả tối đa 2), `dungBanDo` (bản đồ chủ đề theo `nhom` đưa vào lời dặn).

Frontmatter (bắt buộc `id`, `tieuDe`, `moTa`, `nhom`; danh sách viết `[a, b, c]`):

```
---
id: trung-tam-bao-cao
tieuDe: Trung tâm báo cáo (/reports)
moTa: ...
nhom: Báo cáo và Theo dõi
tuKhoa: [trung tâm báo cáo, kqkd, nợ nhóm, giải ngân, ...]
trang: [/tools/reports, /admin/officers]
nguon: [src/components/views/ReportCenterView.tsx, src/lib/debtReport/transitions.ts, ...]
---
```

Hiện có 16 tệp (bao-cao-tai-chinh, bieu-phi-dich-vu, blog-nghiep-vu, giai-ngan, hop-dong-the-chap, hop-dong-tin-dung, huy-dong-cam-co, khach-hang, kho-luu-tru, lai-lich-tra-no, nhom-no, team-kpi, the-tin-dung, tro-ly-ai, trung-tam-bao-cao, tsbd-ltv).

### Test gác `src/lib/ai/__tests__/triThucGac.test.ts`

| Ca | Luật |
| :--- | :--- |
| Cỡ tệp | Mỗi tệp ≤ `GIOI_HAN_TEP` = **3584 byte**, đo bằng `readFileSync` trên **tệp trong thư mục làm việc**. Máy Windows có `core.autocrlf=true` nên tệp có CRLF, mỗi dòng thêm 1 byte. Phải giữ dưới giới hạn **cả khi CRLF**: hiện `lai-lich-tra-no.md` 3583 byte, `trung-tam-bao-cao.md` 3546 byte, nhiều tệp khác > 3500 |
| BOM | Không có BOM (`EF BB`) |
| Tên tệp | `<id>.md`, số tệp khớp số chủ đề nạp được |
| Bản đồ | `dungBanDo(kho)` ≤ `GIOI_HAN_BAN_DO` = 3072 byte: thêm chủ đề thì giữ tiêu đề ngắn |
| `nguon` | Mọi đường dẫn còn tồn tại (đổi tên tệp nguồn là test đỏ) |
| `trang` | Mọi đường dẫn có trong `ROUTE_OF` hoặc `ADMIN_NAV` |
| Bí mật | Không chứa chuỗi giống khóa Google `AIza...`, JWT, `sk-`, token GitHub, private key, URL kèm mật khẩu, gán `secret/token/password/api_key` |
| Phủ trang | Mọi trang phải có tri thức, trừ danh sách `CHUA_VIET`. **`CHUA_VIET` chỉ được giảm**: viết xong trang nào thì xóa trang đó khỏi danh sách (test báo đỏ nếu trang đã có tri thức mà vẫn nằm trong danh sách, hoặc trang mới không có tri thức mà không nằm trong danh sách) |

## 8. Giao diện chat `src/components/ai/`

Các thẻ `AiKqkdImportCard`, `AiDisbursementImportCard` và `AiLoanTrackingImportCard` đưa bản xem trước vào chat. Giữ bước người dùng xác nhận trước khi lưu. Luồng nhập báo cáo dùng parser theo loại tệp và thông báo cho màn báo cáo tải lại sau khi lưu. KQKD và Thu nợ – Giải ngân có nút xuất Excel/PDF trong Felix.

| Tệp | Vai trò |
| :--- | :--- |
| `AiChatDialog.tsx` | Khung chat và `FloatingAiAssistantButton`; dùng trong `AppLayout`, `CorporateFinancialView`, `DispatchManagementView`, `StorageManagementView`. Lấy `currentPath`, `useOptionalModules()`, `role`; ô chọn model từ `AVAILABLE_AI_MODELS` |
| `AiConversation.tsx`, `AiComposer.tsx` | Danh sách tin, ô nhập và đính kèm tệp |
| `AiMarkdownMessage.tsx` | Markdown tối giản (bảng, khối mã, sao chép); `joinMultilineMath` + `splitMathSegments` (`src/lib/ai/plainMath.ts`) tách công thức |
| `MathFormula.tsx` + `mathFormula.css` | KaTeX tải lười lần đầu gặp công thức (gói `katex` riêng, không vào gói trang). Công thức trong dòng thêm `\displaystyle` để phân số không thu nhỏ (~70%). KaTeX lỗi hoặc chưa tải → hiện bản chữ thường `latexExpressionToPlain`. `dangerouslySetInnerHTML` chỉ nhận HTML do KaTeX dựng (`trust` mặc định tắt) |
| `AiDocProposalCard.tsx`, `AiCreditProposalCard.tsx` | Thẻ đề xuất ghi văn bản / hồ sơ tín dụng từ tệp (`docExtract`, `creditExtract` qua `generateContent`) |

Hook `src/hooks/useAiAssistant.ts`: giữ `model` (mặc định `DEFAULT_AI_MODEL`), lịch sử chat trong `localStorage` theo tài khoản (`cm_ai_threads_v2:<userId>`, `chatStorage.ts`), chuẩn bị ngữ cảnh song song, stream và ghi thời gian. Bộ nhớ câu trả lời dùng chung `AiAnswerCache` (migration 63, `answerCache.ts`, hạn 30 ngày, phải dẫn chiếu văn bản đã đọc) chỉ dùng cho câu mở đầu cuộc chat, không tệp, không nhắc khách hàng/BCTC/dữ liệu tài khoản/báo cáo, không ở trang báo cáo; và chỉ lưu khi không lỗi, không dự phòng, **không gọi công cụ**.

## 9. Thêm một phần báo cáo mới cho AI đọc

Ví dụ thực tế: `bao-cao-no` (commit `e12c301`) và `thu-no-giai-ngan` (commit `84e7edc`).

1. **Formatter thuần** `src/lib/ai/tools/docXxx.ts`: `dinhDangXxxChoAi(reports, tuKhoa = '', ...)` trả Markdown; trống thì nói rõ "chưa có kỳ nào được nạp"; giới hạn số dòng (các formatter hiện dùng 15–30) và gợi ý truyền `tuKhoa`; dùng lại hàm tổng hợp trong `src/lib/<miền>/` như giao diện, không tính lại công thức riêng; tìm kiếm bỏ dấu.
2. **`docBaoCaoHeThong.ts`**: thêm giá trị vào `PhanMucBaoCao`, vào phép so trong `chonPhanMucBaoCao`, vào mô tả tham số `phanMuc` và `description` của `KHAI_BAO_CONG_CU_BAO_CAO`.
3. **Deps**: thêm `fetchXxx?: () => Promise<...>` vào `BaoCaoToolDeps`, mặc định gọi API thật; thêm cờ `canXxx = phanMuc === 'tat-ca' || phanMuc === 'xxx'`, nạp trong `Promise.all` bọc bằng `wrap(...)`, in `Lỗi nạp <tên>: ...` khi lỗi.
4. **Test** trong `docBaoCaoHeThong.test.ts`: formatter (trống, tổng hợp, tra từ khóa không dấu) và "phanMuc xxx chỉ nạp xxx" (mock các fetch khác bằng `vi.fn` để chắc chúng không bị gọi).
5. **Tri thức**: cập nhật `noi-dung/trung-tam-bao-cao.md` (thêm `tuKhoa`, `nguon`; giữ ≤ 3584 byte với CRLF, rút gọn chỗ khác nếu cần). Trang mới thì thêm vào `trang` và xóa khỏi `CHUA_VIET` nếu có.
6. **Lời dặn trong `geminiClient.ts`**: sửa mục 13 của `SYSTEM_INSTRUCTION` ("Gồm N phần dữ liệu vận hành": tăng N, kể tên phần mới, thêm từ khóa kích hoạt gọi `docTrungTamBaoCao`). Sửa cả chuỗi `TRANG NGƯỜI DÙNG ĐANG MỞ` cho trang báo cáo và `moTa` của `trung-tam-bao-cao.md` để cùng kể đủ các tab (xem §10).
7. Nếu phần mới mang dữ liệu theo tài khoản/kỳ: bổ sung từ khóa vào `mentionsReports` hoặc `mentionsAccountData` (`systemContext.ts`) để câu trả lời không vào bộ nhớ dùng chung; cân nhắc `DAU_HIEU_HOI_HE_THONG` trong `traCuuHeThong.ts`.
8. Ghi `docs/progress/YYYY-MM.md`.

## 10. Các điểm dễ sai

- **Mock `ModulesContext` phải xuất cả `useOptionalModules`.** `AiChatDialog` (nằm trong `AppLayout`) gọi `useOptionalModules()`. Mock chỉ có `useModules` làm hỏng 46 ca `routing.test.tsx` và 1 ca `customerContextBarErrorIsolation.test.tsx` (47 ca) cho tới khi sửa ngày 2026-12-02 (commit `99a3c60`). Mẫu đúng: `{ useModules: () => value, useOptionalModules: () => value, ModulesProvider: ({ children }) => children }`.
- **Cỡ tệp tri thức đo trên đĩa, có CRLF.** Bản trong git (LF) dưới giới hạn vẫn có thể đỏ trên Windows. Tháng 11/2026 `triThucGac` đỏ nhiều tuần vì lý do này. Sửa xong một tệp, đếm byte bằng `wc -c` trên chính máy Windows.
- **Không bao giờ đưa khóa vào bundle.** Không thêm biến `VITE_GEMINI_*`, không gọi `generativelanguage.googleapis.com` từ `src/`, không ghi khóa vào `localStorage`. Kiểm sau build: quét `dist/` không có `generativelanguage.googleapis.com`. Khóa cũ từng lộ cần thu hồi trên Google AI Studio.
- **Không cho client đọc `SystemSecrets`.** Không thêm policy, không `GRANT` cho `authenticated`; trang quản trị chỉ cần `activated: boolean`.
- **Ma trận quyền ở hai nơi.** `ai.configure` trong `permissions.ts` chỉ bật/tắt giao diện; ranh giới thật là `canConfigureAiKey` trong function. Đổi thì đổi cả hai.
- **Quyền công cụ dữ liệu theo module, không theo vai trò.** Thêm công cụ mới thì vừa không khai báo khi thiếu quyền, vừa kiểm lại trong handler. Dữ liệu vẫn đi qua RLS của người dùng; không dùng RPC `SECURITY DEFINER` để "đọc hộ" AI.
- **Phạt 10 phút chỉ cho quá hạn chờ.** 429 không được ghi nhớ; nếu muốn né model hết hạn mức thì phải thêm logic, đừng tưởng đã có.
- **Thêm công cụ làm chậm.** Mỗi lượt gọi công cụ gửi lại toàn bộ lời dặn và tệp; đó là lý do công cụ tri thức chỉ khai báo khi câu hỏi có dấu hiệu hỏi về hệ thống.
- **Không nhầm Trung tâm báo cáo với BCTC doanh nghiệp.** BCTC mẫu `sample_corporate_01` từng bị bơm vào khi hỏi KQKD đơn vị; giờ trên trang báo cáo chỉ nạp BCTC khi câu hỏi nhắc rõ BCTC/B01/B02/doanh nghiệp.
- **Ba chỗ kể tab phải khớp nhau:** mục 13 của `SYSTEM_INSTRUCTION`, chú thích trang báo cáo trong `streamGeminiContent` và `moTa` của `trung-tam-bao-cao.md`. Đã đồng bộ 6 tab ngày 02/12/2026; thêm tab thì sửa cả ba. Sửa `moTa` nhớ kiểm lại giới hạn 3584 byte tính theo CRLF.

## 11. Sổ tra nhanh tệp/hàm

| Tệp | Hàm / hằng chính |
| :--- | :--- |
| `supabase/functions/gemini-proxy/index.ts` | `Deno.serve`, `readGeminiKey` (cache 60 s, dự phòng env `GEMINI_API_KEY`), `verifyKeyWithGoogle`; nhánh proxy và nhánh `status`/`activate` |
| `supabase/functions/gemini-proxy/rules.ts` | `GEMINI_KEY_SECRET_NAME`, `validateProxyTarget`, `buildUpstreamGeminiUrl`, `validateGeminiKeyInput`, `canConfigureAiKey`, `isKeyFresh` |
| `supabase/migrations/86_system_secrets.sql` | Bảng `SystemSecrets`, revoke `anon`/`authenticated` |
| `supabase/migrations/63_ai_bo_nho_tra_loi.sql` | Bảng `AiAnswerCache` |
| `src/lib/ai/geminiProxyClient.ts` | `buildGeminiProxyUrl`, `resolveGeminiProxyEndpoint`, `parseProxyErrorPayload` |
| `src/lib/ai/geminiClient.ts` | `DEFAULT_AI_MODEL`, `AVAILABLE_AI_MODELS`, `FALLBACK_AI_MODELS`, `SYSTEM_INSTRUCTION`, `streamGeminiContent`, `orderCandidateModels`, `SLOW_MODEL_PENALTY_MS`, `resetModelMemory`, `reasoningDepthFor`, `thinkingConfigFor`, `describeGeminiFailure`, `AiUnavailableError`, `buildContents` |
| `src/lib/ai/geminiJson.ts` | `generateJsonFromAttachment` (`generateContent`) |
| `src/lib/ai/toolLoop.ts` | `runToolLoop`, `SO_LUOT_CONG_CU_TOI_DA` |
| `src/lib/ai/tools/docBaoCaoHeThong.ts` | `TEN_CONG_CU_BAO_CAO`, `KHAI_BAO_CONG_CU_BAO_CAO`, `PhanMucBaoCao`, `chonPhanMucBaoCao`, `taoCongCuDocBaoCao`, `BaoCaoToolDeps`, `dinhDangKqkdChoAi`, `dinhDangDenHanChoAi`, `dinhDangDanhMucChoAi` |
| `src/lib/ai/tools/docBaoCaoNo.ts` | `dinhDangBaoCaoNoChoAi` |
| `src/lib/ai/tools/docThuNoGiaiNgan.ts` | `dinhDangThuNoGiaiNganChoAi` |
| `src/lib/ai/tools/traCuuKhachHang.ts` | `taoCongCuKhachHang`, `dinhDangDanhSachKhachHang`, `dinhDangHoSo360` |
| `src/lib/ai/tools/docKpiVaTienDo.ts` | `taoCongCuKpiVaTienDo` |
| `src/lib/ai/tools/traCuuHeThong.ts` | `taoCongCuTriThuc`, `hoiVeCachDungHeThong`, `dungChiDanTriThuc` |
| `src/lib/ai/triThuc/khoTriThuc.ts` | `taiKhoTriThuc` |
| `src/lib/ai/triThuc/phanTichTriThuc.ts` | `docChuDe`, `traChuDe`, `dungBanDo`, `GIOI_HAN_TEP`, `GIOI_HAN_BAN_DO` |
| `src/lib/ai/systemContext.ts` | `fetchSystemContextData`, `formatSystemContextPrompt`, `buildDirectSystemDataResponse`, `mentionsDispatch`, `mentionsCustomers`, `mentionsReports`, `mentionsAccountData` |
| `src/lib/ai/aiTiming.ts` | `describeAiTiming` |
| `src/lib/ai/answerCache.ts` | `questionKey`, `isCacheValid`, `saveCachedAnswer` |
| `src/lib/ai/plainMath.ts` | `splitMathSegments`, `joinMultilineMath`, `latexExpressionToPlain` |
| `src/lib/modules.ts` | `canOpenScreen` (`reports` = `credit` hoặc `tools`), `canOpenPath` |
| `src/context/ModulesContext.tsx` | `useOptionalModules`, `useModules` |
| `src/hooks/useAiAssistant.ts` | Luồng gửi câu hỏi, cache dùng chung, ghi thời gian |
| `src/components/ai/AiChatDialog.tsx` | Khung chat, chọn model |
| `src/components/ai/MathFormula.tsx` | Vẽ KaTeX tải lười |
| `src/lib/api/aiConfigApi.ts`, `src/hooks/useAiKeyConfig.ts`, `src/components/views/AiConfigView.tsx` | Trang `/admin/ai` |
| `src/lib/ai/__tests__/` | `triThucGac`, `docBaoCaoHeThong`, `geminiRequest`, `geminiTools`, `geminiProxyClient`, `toolLoop`, `traCuuKhachHang`, `systemContext`, `aiTiming` |
