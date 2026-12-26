# Trợ lý Felix trong CustomerManager

Chat và trích xuất tệp dùng Antigravity trên máy A. Edge Function `gemini-proxy` giữ URL và định dạng yêu cầu để các màn đang dùng chung bộ đọc tiếp tục hoạt động.

## 1. Kiến trúc tổng thể

`AiChatDialog` gọi `streamGeminiContent` để đọc SSE. Các luồng trích xuất gọi `generateJsonFromAttachment` để đọc JSON. Cả hai gửi phiên Supabase hiện tại tới `gemini-proxy`. Edge Function xác thực JWT, kiểm tra quyền Antigravity rồi chuyển tiếp tới cầu nối trên máy A. Các công cụ tra cứu chạy bằng phiên của người dùng và áp dụng quyền CRM.

### Tra cứu PDF

`src/lib/ai/pdfIndex.ts` và `pdfLayout.ts` ghép chữ theo tọa độ. Khi tìm một cụm từ, `pdfSelection.ts` giữ trang khớp, hai trang liền kề nếu có và các trang chưa đọc chắc chắn. Câu hỏi tổng hợp cần đủ tài liệu. Khi chỉ nhận một phần PDF, dùng số trang gốc đi kèm để dẫn nguồn.

Với PDF từ ba trang trở lên có trang thiếu chữ, `pdfAttachments.ts` có thể gọi `pdfOcr.ts` để tìm theo cụm từ. Trình duyệt chờ tối đa 15 giây mỗi tệp. OCR có thể tiếp tục chạy nền đến 60 giây kể từ lúc bắt đầu. Đối chiếu số tiền, kỳ, đơn vị và ô trống trên trang gốc. Không dùng điểm tin cậy OCR để xác nhận giá trị tài chính.

## 2. Quyền gọi Antigravity

Edge Function `gemini-proxy` (`supabase/functions/gemini-proxy/{index,rules}.ts`) xác thực JWT, kiểm tài khoản không bị ban (`isUserBanned`) và đã có vai trò hợp lệ trong `UserRoles` (`checkGeminiCaller`), rồi kiểm quyền Antigravity (`canUseAntigravity`). `ANTIGRAVITY_ALL_USERS=true` cho phép toàn bộ tài khoản đã đăng nhập có vai trò hợp lệ. Nếu cấu hình theo tài khoản riêng, Edge Function chỉ chuyển yêu cầu của `ANTIGRAVITY_OWNER_USER_ID`. Tài khoản ngoài phạm vi nhận HTTP 403. Yêu cầu hợp lệ được chuyển tiếp tới `ANTIGRAVITY_BRIDGE_URL` kèm `Bearer ANTIGRAVITY_BRIDGE_TOKEN` (cả hai cấu hình trong Supabase Edge Function Secrets; **không còn** đọc `gemini_api_key` từ `SystemSecrets`). Cầu nối trên máy A chọn mô hình từ `ANTIGRAVITY_MODEL`.

## 3. Trang cấu hình `/admin/ai`

Master Admin xem phạm vi cấp quyền Antigravity qua hành động `action: 'chat-provider'` (trả `{ ok: true, provider: 'antigravity' | 'disabled', shared }`). Giao diện hiện trạng thái đang tải hoặc lỗi máy chủ, không còn ô nhập hay lưu khóa Gemini API vào `SystemSecrets`.

## 4. Hạn chờ và thời gian phản hồi

Đường chat giữ các hạn chờ trước header và giữa các sự kiện SSE trong `geminiClient.ts`. `describeAiTiming` ghi thời gian chuẩn bị, thời gian tới phần văn bản đầu tiên, tổng thời gian và các lần thử. Cầu nối dùng mô hình đã cấu hình trên máy A cho các lần thử.

## 5. Lời dặn hệ thống và ngữ cảnh (`systemContext`)

`streamGeminiContent(messages, docContext, model, systemContext, extras)` ghép `system_instruction` theo thứ tự:

1. `SYSTEM_INSTRUCTION` (hằng lớn trong `geminiClient.ts`): nền tảng nghiệp vụ tín dụng, BCTC, sao kê, thẩm định TT39, ngành nghề; **mục 13** mô tả Trung tâm báo cáo đơn vị (`https://reports.felixhome.tech/hub/reports`, chỉ Admin và SRBO) gồm **8 tab** (Báo cáo nhanh kinh doanh, Báo cáo huy động, Thu nhập và chi phí, Báo cáo nợ, Danh mục đang vay, Thu nợ giải ngân, Theo dõi khoản vay và lãi suất, Theo dõi đến hạn) và cách chọn giữa `phanTichBaoCao` với `docTrungTamBaoCao`; **mục 14** hướng dẫn gọi `traCuuKhachHang`, `docKpiNhanSu` và `docTeamKpiVaTienDo`.
2. `TRANG NGƯỜI DÙNG ĐANG MỞ: <path>` nếu có `extras.currentPath`; với trang báo cáo (`/tools/reports`, `/hub/reports`, `/ai-studio`) có thêm chú thích liệt kê các phần báo cáo.
3. Kho tri thức (§7): khi `extras.freshAnswers` bật (mặc định `true` từ `AiChatDialog.tsx`), dùng `dungTriThucTrucTiep(kho, chonTriThucTrucTiep(kho, lastQuestion, cleanPath))` để bơm thẳng tri thức phù hợp và liệt kê các màn hình trong phạm vi phiên hiện tại; khi tắt, dùng `dungChiDanTriThuc(kho)`. Trên AI Studio (`/ai-studio`) chỉ nạp hướng dẫn hệ thống khi câu hỏi hỏi về cách sử dụng.
4. `formatUserMemoriesPrompt(extras.userMemories)` (bộ nhớ dài hạn của người dùng) và `formatSystemContextPrompt(systemContext)` nếu có.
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

Trong `streamGeminiContent` (`src/lib/ai/geminiClient.ts`):

- Mọi công cụ dữ liệu đều yêu cầu `extras.tools !== false` và có `extras.allowedModules` (lấy từ `useOptionalModules()` kèm `disabledFeatures`). Không đủ quyền thì công cụ **không được khai báo** cho mô hình và trong handler vẫn kiểm lại cờ.
- Nhóm báo cáo phòng (`canUseReports` = `can(userRole, 'department.dashboard')`, chỉ Admin và SRBO) chốt quyền mở `docTrungTamBaoCao`, `phanTichBaoCao`, `docTeamKpiVaTienDo`, `docKpiNhanSu` và `traCuuThiTruong` (trên AI Studio).
- Các nhóm tra cứu và đề xuất ghi khác kiểm quyền theo từng màn hình qua `canOpenScreen(allowedModules, screenId, disabledFeatures)` và `canOpenPath(...)`.

### 6.3 Bảng công cụ (đối chiếu `src/lib/ai/geminiClient.ts`)

| Tên gọi | Tệp | Điều kiện bật | Đọc / làm gì |
| :--- | :--- | :--- | :--- |
| `traCuuThiTruong` | `tools/publicMarket.ts` | Admin/SRBO có quyền `reports`, đang ở `/ai-studio` | So sánh lãi suất tiền gửi công khai và tin thị trường |
| `xuatTepFelix` | `tools/xuatTepFelix.ts` | Có `exportBridge` và `userId`; nguồn lọc theo quyền `rates`/`reports`/`cof`/`progress`/`kpi` | Tạo tệp tải ngay trong chat (`xlsx`, `png`, `pdf`, `in`, `docx`) cho báo cáo, bảng lãi suất (có `kemVof`), COF, KPI, bảng phân tích hoặc màn đang mở |
| `docDanhMucCrm` | `tools/docDanhMucCrm.ts` | Từng phân hệ theo `canOpenScreen`; `customer-transfer` chỉ Admin | Đọc danh mục HĐTD, KUNN, TSBĐ, HĐTC, sổ tiết kiệm, blog, thẻ tín dụng, kho hàng (kèm `tongGiaTriTon`), bảng kê, hóa đơn bán lẻ, câu hỏi ôn tập, lịch sử chuyển giao |
| `traCuuKhoLuuTruCrm` | `tools/docKhoCrm.ts` | `freshAnswers` bật và có quyền `storage` | Liệt kê kho Google Drive được cấp quyền và tệp/thư mục cấp gốc |
| `traCuuHeThong` | `tools/traCuuHeThong.ts` | Khi kho tri thức được nạp (`freshAnswers`, hỏi về hệ thống hoặc trang báo cáo) | Tra cứu kho tri thức hệ thống (§7) |
| `docTrungTamBaoCao` | `tools/docBaoCaoHeThong.ts` | Admin/SRBO (`department.dashboard`) và quyền `reports` | Số liệu chi tiết Trung tâm báo cáo (§6.4) |
| `phanTichBaoCao` | `tools/phanTichBaoCao.ts` | Như `docTrungTamBaoCao` | So sánh diễn biến, chênh lệch và xu hướng nhiều kỳ (`tong-hop`, `kqkd`, `thu-chi`, `no-nhom`, `thu-no-giai-ngan`, `khoan-vay`) |
| `traCuuKhachHang` | `tools/traCuuKhachHang.ts` | Quyền `customers` | Danh sách KH theo phạm vi tài khoản (`OwnerScope`) và hồ sơ 360° (HĐTD, KUNN, gốc đã trả, kỳ quá hạn, TSBĐ, HĐTC, thẻ, sổ tiết kiệm & cầm cố) |
| `docTeamKpiVaTienDo` | `tools/docKpiVaTienDo.ts` | Admin/SRBO, quyền `/team-kpi`, có `userId` và `userRole` | Báo cáo Team & KPI và Báo cáo tiến độ hồ sơ theo quyền team |
| `docKpiNhanSu` | `tools/docKpiNhanSu.ts` | Như `docTeamKpiVaTienDo` | Số liệu và điểm KPI đối soát từng nhân sự theo tháng (`kpi_reconciliation_months`) |
| `traCuuLaiSuatVaCof` | `tools/traCuuLaiSuatVaCof.ts` | Quyền `rate-quote` hoặc `cof` | Tra lãi suất chào cho vay ngắn hạn, trung dài hạn, huy động và bảng COF |
| `traCuuQuyDinhNghiepVu` | `tools/traCuuQuyDinhNghiepVu.ts` | Có ít nhất một quyền `service-fees`, `card-policies`, `mdsdv`, `blog` | Biểu phí & Charge Code QĐ 2932 (kèm tính phí SMS), chính sách thẻ, MĐSDV/FBE và Blog nghiệp vụ |
| `traCuuVanThu` | `tools/traCuuVanThuVaSauVay.ts` | Quyền `dispatches` | Tìm kiếm, liệt kê danh mục văn bản sổ Văn thư |
| `docKiemSoatSauVay` | `tools/traCuuVanThuVaSauVay.ts` | Quyền `post-loan` | Đọc bản ghi kiểm soát sau vay |
| `quanLyBoNho` | `tools/boNhoNguoiDung.ts` | Đã đăng nhập (`userId`) | Lưu, xem, xóa ghi nhớ dài hạn theo người dùng |
| `deXuatCapNhatDuLieu` | `tools/deXuatCapNhatDuLieu.ts` | Có `onProposeAction` và quyền ít nhất một phân hệ ghi | Tạo thẻ đề xuất chờ người dùng bấm xác nhận lưu (khách hàng, TSĐB, tiến độ hồ sơ, kiểm soát sau vay, blog nghiệp vụ, hàng tồn kho) |

### 6.4 `docTrungTamBaoCao`

`PhanMucBaoCao = 'tat-ca' | 'thu-chi' | 'kqkd' | 'den-han' | 'danh-muc' | 'bao-cao-no' | 'thu-no-giai-ngan'`. `chonPhanMucBaoCao` nhận giá trị lạ hoặc trống → `tat-ca`.

| `phanMuc` | Nguồn (mặc định trong `BaoCaoToolDeps`) | Định dạng |
| :--- | :--- | :--- |
| `thu-chi` | `fetchKqkdSheetAPI` | `incomeText` (`businessResult/incomeExpense.ts`): thu nhập, chi phí, lợi nhuận trước thuế và DPRR theo tháng/lũy kế năm |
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

Hiện có **24 tệp** tri thức trong `src/lib/ai/triThuc/noi-dung/*.md` và danh sách `CHUA_VIET = []` (100% đường dẫn trong `ROUTE_OF` và `ADMIN_NAV` đã được phủ tri thức).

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
| `AiChatDialog.tsx` | Khung chat và `FloatingAiAssistantButton`; dùng trong `AppLayout`, `CorporateFinancialView`, `DispatchManagementView`, `StorageManagementView`. Lấy `currentPath`, `useOptionalModules()`, `role`; hiện Trợ lý Felix |
| `AiConversation.tsx`, `AiComposer.tsx` | Danh sách tin, ô nhập và đính kèm tệp |
| `AiMarkdownMessage.tsx` | Markdown tối giản (bảng, khối mã, sao chép); `joinMultilineMath` + `splitMathSegments` (`src/lib/ai/plainMath.ts`) tách công thức |
| `MathFormula.tsx` + `mathFormula.css` | KaTeX tải lười lần đầu gặp công thức (gói `katex` riêng, không vào gói trang). Công thức trong dòng thêm `\displaystyle` để phân số không thu nhỏ (~70%). KaTeX lỗi hoặc chưa tải → hiện bản chữ thường `latexExpressionToPlain`. `dangerouslySetInnerHTML` chỉ nhận HTML do KaTeX dựng (`trust` mặc định tắt) |
| `AiDocProposalCard.tsx`, `AiCreditProposalCard.tsx`, `AiContractCard.tsx`, `AiActionProposalCard.tsx`, `AiRateProgramCard.tsx`, `AiInventoryImportCard.tsx`, `AiKpiImportCard.tsx`, `AiExportFiles.tsx` | Các thẻ đề xuất ghi văn bản, hồ sơ khách hàng/TSBĐ/HĐTD, lãi suất, nhập tồn kho/KPI và danh sách tệp xuất ngay trong chat |

Hook `src/hooks/useAiAssistant.ts`: giữ `model` (mặc định `DEFAULT_AI_MODEL`), lịch sử chat trong `localStorage` theo tài khoản (`cm_ai_threads_v2:<userId>`, `chatStorage.ts`), chuẩn bị ngữ cảnh song song, stream và ghi thời gian. `AiChatDialog.tsx` truyền `freshAnswers: true` cho `useAiAssistant`, nên các phiên chat trực tiếp luôn trả lời tươi mới từ ngữ cảnh và công cụ hiện hành, không dùng bộ nhớ câu trả lời dùng chung `AiAnswerCache` (migration 63, `answerCache.ts`, chỉ dùng khi `freshAnswers` tắt) và không rơi về câu trả lời cục bộ `buildDirectSystemDataResponse`.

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
- **Không cho client đọc `SystemSecrets`.** Bảng này vẫn khóa kín khỏi `anon`/`authenticated`; `gemini-proxy` hiện chuyển tiếp sang cầu nối Antigravity bằng Edge Function Secrets (`ANTIGRAVITY_BRIDGE_URL`, `ANTIGRAVITY_BRIDGE_TOKEN`, `ANTIGRAVITY_OWNER_USER_ID`, `ANTIGRAVITY_ALL_USERS`), không đọc khóa từ `SystemSecrets`.
- **Ma trận quyền ở hai nơi.** `ai.configure` trong `permissions.ts` chỉ bật/tắt giao diện trang `/admin/ai`; ranh giới thật khi gọi `gemini-proxy` là kiểm JWT, `isUserBanned`, `checkGeminiCaller` (vai trò `UserRoles`) và `canUseAntigravity` trong `supabase/functions/gemini-proxy/rules.ts`.
- **Quyền công cụ dữ liệu theo module và phạm vi phòng.** Thêm công cụ mới thì vừa không khai báo khi thiếu quyền, vừa kiểm lại trong handler. Dữ liệu vẫn đi qua RLS của người dùng; không dùng RPC `SECURITY DEFINER` để "đọc hộ" AI.
- **Thêm công cụ làm chậm.** Mỗi lượt gọi công cụ gửi lại toàn bộ lời dặn và tệp; giữ mô tả gọn và chỉ khai báo công cụ đúng phạm vi.
- **Không nhầm Trung tâm báo cáo với BCTC doanh nghiệp.** BCTC mẫu `sample_corporate_01` từng bị bơm vào khi hỏi KQKD đơn vị; giờ trên trang báo cáo chỉ nạp BCTC khi câu hỏi nhắc rõ BCTC/B01/B02/doanh nghiệp.
- **Ba chỗ kể tab phải khớp nhau:** mục 13 của `SYSTEM_INSTRUCTION`, chú thích trang báo cáo trong `streamGeminiContent` và `moTa` của `trung-tam-bao-cao.md` (hiện 8 tab ở `reportTabs.ts`). Sửa `moTa` nhớ kiểm lại giới hạn 3584 byte tính theo tệp trên đĩa.

## 11. Sổ tra nhanh tệp/hàm

| Tệp | Hàm / hằng chính |
| :--- | :--- |
| `supabase/functions/gemini-proxy/index.ts` | Xác thực JWT, kiểm tra `banned_until`, `UserRoles`, phạm vi Antigravity và chuyển tiếp tới `ANTIGRAVITY_BRIDGE_URL` |
| `supabase/functions/gemini-proxy/rules.ts` | `GEMINI_PROXY_METHODS`, `ROLES`, `isRole`, `isUserBanned`, `checkGeminiCaller`, `validateProxyTarget`, `canUseAntigravity` |
| `supabase/migrations/86_system_secrets.sql` | Bảng `SystemSecrets`, revoke `anon`/`authenticated` |
| `supabase/migrations/63_ai_bo_nho_tra_loi.sql` | Bảng `AiAnswerCache` (siết trigger đóng dấu ở `20261224093000`) |
| `src/lib/ai/geminiProxyClient.ts` | `buildGeminiProxyUrl`, `resolveGeminiProxyEndpoint`, `parseProxyErrorPayload` |
| `src/lib/ai/geminiClient.ts` | `DEFAULT_AI_MODEL`, `AVAILABLE_AI_MODELS`, `FALLBACK_AI_MODELS`, `SYSTEM_INSTRUCTION`, `streamGeminiContent`, `orderCandidateModels`, `SLOW_MODEL_PENALTY_MS`, `resetModelMemory`, `reasoningDepthFor`, `thinkingConfigFor`, `describeGeminiFailure`, `AiUnavailableError`, `buildContents` |
| `src/lib/ai/geminiJson.ts` | `generateJsonFromAttachment` (`generateContent`) |
| `src/lib/ai/toolLoop.ts` | `runToolLoop`, `SO_LUOT_CONG_CU_TOI_DA` |
| `src/lib/ai/tools/docBaoCaoHeThong.ts` | `TEN_CONG_CU_BAO_CAO`, `KHAI_BAO_CONG_CU_BAO_CAO`, `PhanMucBaoCao`, `chonPhanMucBaoCao`, `taoCongCuDocBaoCao` |
| `src/lib/ai/tools/phanTichBaoCao.ts` | `trendDeclaration` (`phanTichBaoCao`), `trendTools` |
| `src/lib/ai/tools/docBaoCaoNo.ts`, `docThuNoGiaiNgan.ts` | `dinhDangBaoCaoNoChoAi`, `dinhDangThuNoGiaiNganChoAi` |
| `src/lib/ai/tools/traCuuKhachHang.ts` | `taoCongCuKhachHang`, `dinhDangDanhSachKhachHang`, `dinhDangHoSo360` |
| `src/lib/ai/tools/docKpiVaTienDo.ts`, `docKpiNhanSu.ts` | `taoCongCuKpiVaTienDo`, `staffKpiDeclaration` (`docKpiNhanSu`), `staffKpiTools` |
| `src/lib/ai/tools/docDanhMucCrm.ts`, `docKhoCrm.ts` | `taoCongCuDanhMucCrm` (`docDanhMucCrm`), `taoCongCuDocKhoCrm` (`traCuuKhoLuuTruCrm`) |
| `src/lib/ai/tools/traCuuLaiSuatVaCof.ts`, `traCuuQuyDinhNghiepVu.ts` | `taoCongCuLaiSuatVaCof`, `taoCongCuQuyDinh` |
| `src/lib/ai/tools/traCuuVanThuVaSauVay.ts` | `taoCongCuVanThu` (`traCuuVanThu`), `taoCongCuSauVay` (`docKiemSoatSauVay`) |
| `src/lib/ai/tools/boNhoNguoiDung.ts`, `deXuatCapNhatDuLieu.ts` | `taoCongCuBoNho` (`quanLyBoNho`), `taoCongCuCapNhatDuLieu` (`deXuatCapNhatDuLieu`) |
| `src/lib/ai/tools/xuatTepFelix.ts`, `publicMarket.ts` | `exportTools` (`xuatTepFelix`), `publicMarketDeclaration` (`traCuuThiTruong`) |
| `src/lib/ai/tools/traCuuHeThong.ts` | `taoCongCuTriThuc`, `hoiVeCachDungHeThong`, `dungChiDanTriThuc`, `dungTriThucTrucTiep`, `chonTriThucTrucTiep` |
| `src/lib/ai/triThuc/khoTriThuc.ts` | `taiKhoTriThuc` |
| `src/lib/ai/triThuc/phanTichTriThuc.ts` | `docChuDe`, `traChuDe`, `dungBanDo`, `GIOI_HAN_TEP`, `GIOI_HAN_BAN_DO` |
| `src/lib/ai/systemContext.ts` | `fetchSystemContextData`, `formatSystemContextPrompt`, `buildDirectSystemDataResponse`, `mentionsDispatch`, `mentionsCustomers`, `mentionsReports`, `mentionsAccountData` |
| `src/lib/ai/aiTiming.ts` | `describeAiTiming` |
| `src/lib/ai/answerCache.ts` | `questionKey`, `isCacheValid`, `saveCachedAnswer` |
| `src/lib/ai/plainMath.ts` | `splitMathSegments`, `joinMultilineMath`, `latexExpressionToPlain` |
| `src/lib/modules.ts` | `canOpenScreen` (`reports` = `credit` hoặc `tools`), `canOpenPath` |
| `src/context/ModulesContext.tsx` | `useOptionalModules`, `useModules` |
| `src/hooks/useAiAssistant.ts` | Luồng gửi câu hỏi, cache dùng chung, ghi thời gian |
| `src/components/ai/AiChatDialog.tsx` | Khung chat |
| `src/components/ai/MathFormula.tsx` | Vẽ KaTeX tải lười |
| `src/lib/api/aiConfigApi.ts`, `src/hooks/useAiKeyConfig.ts`, `src/components/views/AiConfigView.tsx` | Trang `/admin/ai` |
| `src/lib/ai/__tests__/` | `triThucGac`, `docBaoCaoHeThong`, `geminiRequest`, `geminiTools`, `geminiProxyClient`, `toolLoop`, `traCuuKhachHang`, `systemContext`, `aiTiming` |
