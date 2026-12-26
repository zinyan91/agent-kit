# Trung tâm báo cáo

Màn `ReportCenterView` (`src/components/views/ReportCenterView.tsx`) gom các tab báo cáo tại `/hub/reports`. Admin và SRBO mở màn từ mục Trung tâm báo cáo riêng trên sidebar. RBO mở trong nhóm Tổng quan.

## Mục lục

- [1. Các tab và nguồn dữ liệu](#1-các-tab-và-nguồn-dữ-liệu)
- [2. Quyền và bảng CSDL](#2-quyền-và-bảng-csdl)
- [3. Theo dõi đến hạn và Danh mục đang vay](#3-theo-dõi-đến-hạn-và-danh-mục-đang-vay)
- [4. Báo cáo nợ (nợ nhóm)](#4-báo-cáo-nợ-nợ-nhóm)
- [5. Thu nợ giải ngân](#5-thu-nợ-giải-ngân)
- [6. Danh mục cán bộ quản lý](#6-danh-mục-cán-bộ-quản-lý)
- [7. Kết quả kinh doanh (KQKD)](#7-kết-quả-kinh-doanh-kqkd)
- [8. Bảng chung `DebtTable`, xuất Excel/PDF](#8-bảng-chung-debttable-xuất-excelpdf)
- [9. Trợ lý AI đọc báo cáo](#9-trợ-lý-ai-đọc-báo-cáo)
- [10. Bẫy hay gặp](#10-bẫy-hay-gặp)

---

## 1. Các tab và nguồn dữ liệu

`reportTabs` (`src/lib/reportTabs.ts`) và `ReportCenterView.tsx` gom đủ **8 tab** (tab `summary` cũ chuyển hướng về `debt`; việc chọn nhiều báo cáo để xuất một workbook nằm ở hộp thoại `ReportExportDialog` trên thanh tiêu đề):

| Tab (id) | Nhãn | Nguồn | Logic thuần / Workspace |
| :--- | :--- | :--- | :--- |
| `kqkd` | Báo cáo nhanh kinh doanh | Bảng nhập tay và tệp chốt ngày, lưu một bản chung | `src/lib/businessResult/*` |
| `huy-dong` | Báo cáo huy động | Dữ liệu báo cáo huy động theo ngày chốt | `DepositReportWorkspace` |
| `thu-chi` | Thu nhập và chi phí | Số liệu thu nhập, chi phí, DPRR theo tháng và lũy kế năm | `IncomeWorkspace`, `src/lib/businessResult/incomeExpense.ts` |
| `debt` | Báo cáo nợ | File Excel nợ nhóm người dùng nạp, mỗi kỳ một bản | `src/lib/debtReport/*` |
| `portfolio` | Danh mục đang vay | Dữ liệu hệ thống đối chiếu kỳ báo cáo mới nhất | `src/lib/reports/loanPortfolioTables.ts`, `loanPortfolioWorkbook.ts` |
| `disbursement` | Thu nợ giải ngân | File Excel/CSV thu nợ giải ngân nạp theo kỳ | `src/lib/disbursementReport/*` |
| `loan-tracking` | Theo dõi khoản vay và lãi suất | File Excel nạp qua Felix theo ngày nạp giờ Việt Nam (chỉ Admin và SRBO) | `src/lib/loanTracking/parseWorkbook.ts` |
| `alerts` | Theo dõi đến hạn | Dữ liệu khách hàng/khoản vay trong hệ thống | `src/lib/reports/alertData.ts`, `alertExport.ts` |

Tab KQKD được giữ sau lần mở đầu tiên để bảo toàn phần đang sửa khi chuyển tab.

Tab theo dõi khoản vay dùng mã đơn vị và số tài khoản để kiểm tra trùng trong từng file. Đối chiếu CIF với `MANV_QLTK` ở báo cáo Thu nợ giải ngân kỳ mới nhất. Một CIF có nhiều mã thì để trống. Khách hàng có cột `Customers.OfficerCode` để lưu mã CBQL. Tra tên từ `LoanOfficers`. Cột `UDF_QLTK` là CIF quản lý, lưu độc lập ở `Customers.ManagerCif` và tra tên qua `LoanOfficers` kể cả khi cán bộ chưa có tài khoản. Quyền hồ sơ vẫn dựa trên `Customers.OwnerId`. Liên kết KUNN đã duyệt theo Ghi chú và CIF lưu trong `LoanTrackingKunnLinks` theo kỳ, đơn vị và tài khoản. Khi đọc, đối chiếu lại CIF của dòng báo cáo và khách hàng của KUNN. Chỉ Admin và SRBO đọc bảng liên kết. Số KUNN được hiển thị, tìm kiếm và xuất Excel.

Felix xem trước số khoản vay rồi chờ người dùng lưu. Nếu đã có báo cáo cùng ngày nạp, Felix yêu cầu xác nhận trước khi thay thế. Mục Kỳ đã nạp hiện ngày từ `UploadedAt` và giữ khóa kỳ để đọc liên kết KUNN. Bảng và Excel hiện dư nợ quy đổi và tên cán bộ, dùng mã nếu chưa tra được tên.

Bảng khoản vay và file Excel tô ngày đáo hạn, ngày điều chỉnh lãi và ngày đến hạn kỳ sau theo số ngày còn lại tới mốc 30, 15, 5 và 0. File xuất theo bộ lọc hiện hành và kèm một sheet tổng hợp theo cán bộ.

Admin và SRBO mở Tổng quan phòng tại `/dashboard`. Phần KQKD trên Tổng quan phòng chỉ hiện bảng chi tiết, giữ các cột đã chọn. Biểu đồ tuần và tháng nằm ở tab Báo cáo nhanh kinh doanh. Tab này đưa các nút thao tác lên tiêu đề, chỉ xuất Excel riêng và cuộn dọc cùng trang. Báo cáo nợ theo kỳ lấy qua `department_debt_reports()`, dư nợ theo phương thức vay lấy từ Thu nợ giải ngân. Cảnh báo HMTD, KUNN và TSBĐ đọc hồ sơ cả phòng. Cảnh báo điều chỉnh lãi dựa vào `NEXTRATEDATE` trong báo cáo khoản vay mới nhất, có ghi ngày chốt.

## 2. Quyền và bảng CSDL

| Migration | Bảng | Xem | Ghi |
| :--- | :--- | :--- | :--- |
| 82 `bao_cao_kqkd` | `"BusinessResultSheets"` (một dòng `Id='kqkd'`, khối JSON, `Version` khóa lạc quan), `"BusinessResultEditors"` | `has_module('tools')` | `can_edit_business_result()`: Admin, SRBO hoặc có tên trong `BusinessResultEditors`. Admin cấp và gỡ quyền sửa |
| 87 `bao_cao_no_nhom` | `"DebtGroupReports"` (PK `Period`, `Rows` jsonb, dấu người nạp) | `can_use_report_center()` | Nạp: ai xem được; sửa/xóa: người nạp (`UploadedBy`) hoặc Admin/SRBO (`can_read_department_reports()`, chốt ở `20261223194500`, `UploadedBy` không đổi khi UPDATE) |
| 88 `bao_cao_thu_no_giai_ngan` | `"DisbursementReports"` (cùng khuôn với 87) | `can_use_report_center()` | Như 87 |
| 89 `can_bo_quan_ly` & `20261216081611` | `"LoanOfficers"` (`Code` PK, `Name`, `Position`, `UserId`) | `can_use_report_center()` | Admin (`is_admin()`) và SRBO (`app_team.srbo_reports()` qua policy `srbo_officers_insert`/`update`/`delete` từ migration `20261216081611_report_staff_directory.sql`) |

- `can_use_report_center()` = đã đăng nhập và có module `credit` hoặc `tools`. Định nghĩa ở 87, 89 tạo lại (`CREATE OR REPLACE`) để chạy độc lập.
- Migration `20261207090000_department_dashboard_and_loan_tracking` dùng `is_admin()` cho Admin và `can_read_department_reports()` cho Admin/SRBO. Chính sách của `LoanTrackingReports` và RPC tổng quan kiểm quyền tại CSDL.
- Người nạp và thời điểm ghi do trigger đặt ở máy chủ, không tin giá trị client gửi.
- Từ 30/10/2026 bảng mới trong `public` không tự có GRANT: migration phải `GRANT ... TO authenticated, service_role` và `REVOKE ALL ... FROM anon`.
- Đọc lại dữ liệu jsonb qua `assertDebtReportRows` / `assertDisbursementRows` / `assertKqkdSheet` (`validate.ts`): sai khuôn thì ném lỗi có tên kỳ, không vẽ bừa.
- Test RLS: `src/lib/__tests__/*Rls.test.ts` trên PGlite.

## 3. Theo dõi đến hạn và Danh mục đang vay

**Theo dõi đến hạn** — `ALERT_REPORTS` có bốn loại:

| id | Nội dung |
| :--- | :--- |
| `due` | Kỳ trả nợ đến hạn |
| `kunn` | KUNN đến hạn |
| `credit` | HĐTD đến hạn |
| `collateral` | Định giá lại TSBĐ |

`selectAlertRows` bỏ khách hàng đã lưu trữ và KUNN đã tất toán; bộ lọc gồm "chỉ nhóm 1" (theo `kunnDebtGroup`), mốc đến hạn và ô tìm.

**Danh mục đang vay** — `loanPortfolioTables.ts` dựng bốn bảng: `secured` (có TSBĐ), `matrix`, `pledge` (cầm cố sổ), `deposit`. Ba cột đầu đóng băng (`PORTFOLIO_FROZEN_COLUMNS = 3`) cả trên màn hình lẫn file Excel.

## 4. Báo cáo nợ (nợ nhóm)

### Đọc file — `parseWorkbook.ts`

- Tìm hàng tiêu đề có cột `MA KH`; tên cột so sau khi bỏ dấu, viết hoa (`normalizeHeader`).
- Cột: `MA KH`, `TEN KH`, `NHOM NO TU PHAN LOAI`, `NHOM NO THAM CHIEU CIC`, `TONG DU NO NOI BANG`, `TONG TLDP CU THE PHAI TRICH THANG NAY`, `TONG TLDP DA TRICH THANG TRUOC`, `HOAN BO SUNG`, `TEN TCTD CO NHOM NO CAO HON`, `KY TU PHAN LOAI NO`.
- Bắt buộc: mã KH, tên, nhóm CIC, tổng dư nợ. Thiếu thì báo rõ tên file và tên cột.
- Kỳ = ngày xuất hiện nhiều nhất ở cột kỳ; trống thì đoán từ tên sheet dạng `20YYMMd`; vẫn không ra thì báo lỗi. Kỳ lưu là ngày cuối tháng (ISO).

### So sánh hai kỳ — `transitions.ts`

- `effectiveGroup` = nhóm CIC, không có thì nhóm tự phân loại.
- `aggregateByCustomer`: gộp theo mã KH, lấy nhóm cao nhất, cộng tiền. Bỏ khách có nhóm rỗng và dư nợ ≤ 0 (tất toán trong kỳ).
- `compareDebtReports(prev, next)` sinh các loại chuyển:
  - `new` / `closed`: chỉ có ở kỳ sau / kỳ trước.
  - `worse` / `better`: nhóm CIC tăng / giảm.
  - `cic`: nhóm tự phân loại ở kỳ sau thấp hơn nhóm hiệu lực (bị CIC kéo lên).
- `WORSE_KINDS = [worse, cic]`, `CHANGED_KINDS = [worse, better, cic]`, các thẻ trên màn hình theo `CARD_KINDS = [worse, better, new, closed]`.

### Nợ nhóm 2–5 — `groupedDebt.ts`

- `listGroupedDebt(current, previous)`: khách có nhóm hiệu lực 2–5, đánh dấu `existing` / `new` so với kỳ trước và `byCic` khi nhóm do CIC kéo lên.
- Lọc (`GROUPED_DEBT_FILTER_LABELS`): Tất cả / Nợ xấu (3–5) / Hiện hữu / Mới vào nhóm / Theo CIC.
- `summarizeGroupedDebt` + `buildGroupedSummaryTable` ra bảng tổng hợp theo nhóm (số KH, hiện hữu/mới, dư nợ, TLDP; không có cột tỷ lệ).

### Tỷ lệ nợ nhóm 1–5 — `groupShares.ts`

- `debtGroupShares(rows)`: gộp KH bằng `aggregateByCustomer` (nhóm cao nhất), KH còn dư nợ mà trống nhóm tính nhóm 1, KH tất toán bị bỏ. Luôn đủ 5 nhóm; mẫu số là tổng dư nợ các nhóm (= tổng dư nợ kỳ). Tỷ lệ không làm tròn ép tổng, hiển thị 2 số lẻ nên tổng có thể lệch 0,01%.
- Màn hình: `DebtGroupSharesStrip` (6 thẻ KPI) nằm trên thanh chuyển phần, thấy ở cả ba phần. `buildGroupSharesTable` là một phần của bản xuất Excel/PDF; công cụ AI `docBaoCaoNo.ts` dùng cùng hàm.

### Tô màu ô — `debtCellTone` (`tables.ts`)

| Tone | Khi nào |
| :--- | :--- |
| `higherGroup` | Nhóm CIC > nhóm tự phân loại, hoặc có tên TCTD nhóm cao hơn |
| `provision` | Cột trích lập, giá trị khác 0 |
| `addition` | Hoàn/bổ sung > 0 (phải trích thêm) |
| `release` | Hoàn/bổ sung < 0 (được hoàn) |

Màu chữ đặt trên `<span>` bên trong ô, vì `.table-fintech td` cố định màu của ô.

## 5. Thu nợ giải ngân

### Đọc file — `disbursementReport/parseWorkbook.ts`

- Nhận theo tên cột, không theo vị trí: `Mã khách hàng`, `Tên khách hàng`, `DUDAU`, `CREDIT`, `DEBIT`, `DUCUOI`, `Ngày mở`, `Ngày đáo hạn`, `Hạn mức`, `TDCN_TDDN`, `MANV_QLTK`. Thiếu `Mã khách hàng` và `DUCUOI` thì báo "không phải báo cáo thu nợ giải ngân".
- Nhận CSV và Excel qua bộ đọc dùng chung, giữ số 0 đầu của CIF. Với tên LN003 có ngày chốt hợp lệ, lưu đúng ngày đó. Nếu thiếu ngày chốt, lấy ngày cuối tháng của tháng phổ biến nhất trong `Ngày mở` của các khoản có CREDIT > 0. Nếu cả hai cách đều không cho kỳ hợp lệ thì báo lỗi.

### Công thức — `summary.ts`

- `DUCUOI = DUDAU + CREDIT − DEBIT`. CREDIT là giải ngân, DEBIT là thu nợ.
- `isSettled`: đầu kỳ > 0 và cuối kỳ ≤ 0.
- `disbursementTotals`: cộng bốn số tiền; đếm khách hàng **khác nhau**, số khoản giải ngân, số khoản tất toán.
- `fillMissingOfficers`: khoản thiếu mã cán bộ được gán theo khách hàng khi các khoản khác của khách đó trong kỳ chỉ có **đúng một** cán bộ. Có hai cán bộ trở lên thì để trống. Không hiện chú thích "(theo KH)" — người dùng đã bỏ.
- `filterDisbursementRows(rows, { filter, query, officer, names })`:
  - `filter`: all / disbursed / collected / settled.
  - `query`: tìm không dấu trên mã, tên khách và tên cán bộ.
  - `officer`: mã cán bộ; `NO_OFFICER = '(Chưa gán)'` lọc khoản không có cán bộ.
- `summarizeByOfficer`: một dòng mỗi cán bộ, mục `(Chưa gán)` xếp cuối.
- `buildOfficerTable(list, total, names)`: có cột "Tên cán bộ"; dòng TỔNG CỘNG lấy từ `disbursementTotals` cả kỳ, nên khách vay ở hai cán bộ chỉ đếm một lần.
- `buildDisbursementTable`: cột cán bộ hiện tên, mã chưa có trong danh mục thì hiện mã; không cộng cột hạn mức.

### Màn hình — `useDisbursementReport` + `DisbursementReportWorkspace`

- Hai tab con: Danh sách và Tổng hợp. Ô chọn `OfficerSelect` ("Cán bộ quản lý") dùng chung cho cả hai, đổi ở tab này thì tab kia theo.
- Các thẻ đổi theo cán bộ đang chọn. Giải ngân và Thu nợ hiển thị số tiền. Thẻ Tất toán hiển thị số khoản và mở danh sách khoản tất toán theo cán bộ đó.
- Bấm một dòng ở bảng theo cán bộ thì mở Danh sách đã lọc theo cán bộ đó (`DebtTableView` `onRowClick`, `rowLabel` "Xem khoản vay của …").
- Ghi chú khi xuất file có tên cán bộ đang lọc.

## 6. Danh mục cán bộ quản lý

- File nguồn chỉ có mã (`MANV_QLTK`), tên nằm ở bảng `"LoanOfficers"` (migration 89, nạp sẵn 10 cán bộ bằng `ON CONFLICT DO NOTHING` nên chạy lại không ghi đè tên đã sửa).
- Mã chỉ gồm chữ và số (`^[0-9A-Za-z]+$`), tên không rỗng. Client kiểm cùng quy tắc ở `officers.ts` (`normalizeOfficerInput`, `officerInputError`).
- API `src/lib/api/loanOfficerApi.ts`: `fetchLoanOfficersAPI` (map mã → tên), `listLoanOfficersAPI`, `addLoanOfficerAPI` (lỗi 23505 → "Mã … đã có"), `renameLoanOfficerAPI`, `deleteLoanOfficerAPI`.
- Danh mục cán bộ là tab Cán bộ quản lý trong mục Người dùng và Cán bộ quản lý, tại `/admin/users?tab=officers`. Tab dùng `AdminLoanOfficersView` và `useLoanOfficerAdmin`.
- `officerName(code, names)`: có tên thì trả tên, không thì trả mã.

## 7. Kết quả kinh doanh (KQKD)

- Một bảng chung cho cả đơn vị, lưu dạng JSON; ghi kèm `Version`, lệch phiên bản thì báo người khác vừa sửa.
- Cột (`sheet.ts`) có ba loại:
  - `value`: số nhập tay theo kỳ.
  - `diff`: cột bị trừ − cột trừ.
  - `gap`: kế hoạch trừ thực hiện. Lọc theo năm của cột GAP hoặc kế hoạch và sắp ngày chốt theo thời gian. Dòng số dư dùng đúng kỳ cuối, thiếu số thì để trống. Dòng cộng dồn tính tổng các kỳ có số trong năm. Kế hoạch bằng 0 vẫn tính GAP và để trống tỷ lệ hoàn thành.
  - Khi có báo cáo thu chi mã 2002, bảng và Felix dùng LNTT lũy kế theo kỳ. Dòng phụ LNTT tháng không hiện trên bảng hay bản xuất. Không lấy số tháng trước bù ngày chưa có báo cáo.
- `roundTiny` dọn sai số dấu phẩy động trước khi hiển thị.
- Ẩn dòng: `hiddenRowIds` — dòng con ẩn theo dòng cha. Mặc định ẩn `thuPhi`, `thuNhapLai`, `thuNhapDv` (`DEFAULT_HIDDEN_ROW_IDS`).
- Xóa cột còn cột khác tham chiếu: `columnDependents` liệt kê để hỏi trước.
- Xuất Excel: `businessResult/exportXlsx.ts`.
- Thu nhập từ lãi theo kỳ bằng Thu từ cho vay cộng Thu từ huy động. Nếu cả hai dòng chưa có số, tổng để trống. Ô kế hoạch của dòng tổng vẫn được nhập riêng. Chênh lệch, GAP và Excel dùng số thực hiện tính từ hai dòng con.
- Nhập CSV/Excel theo ngày chốt qua `businessResult/importFiles.ts` và `importPeriods.ts`. Dư nợ lấy SODUQUYDOI. Huy động cộng số dư quy đổi của toàn bộ dòng dữ liệu. CASA bình quân đến ngày chốt cộng cùng cột số dư quy đổi của các dòng ngoài FIXDEP và FIXDEPJ. Dòng CASA cuối ngày cũ chỉ giữ trong dữ liệu lịch sử. SLKH cộng CIF mở sau mốc có số gần nhất. Thẻ đếm mã thẻ duy nhất thuộc danh mục mã sản phẩm thẻ tín dụng. Mã loại thẻ NP_VCCS và MCD_STAND trong PLASTIC CODE thuộc thẻ ghi nợ. Tab Danh sách thẻ từ file trong Thẻ tín dụng đọc dữ liệu tại trình duyệt, dùng danh mục để tra tên sản phẩm và chính sách, giữ nguyên mã trạng thái nguồn.

## 8. Bảng chung `DebtTable`, xuất Excel/PDF

- `customerNames.ts` tra tên danh mục theo CIF đã chuẩn hóa, ưu tiên khách đang hoạt động và giữ tên từ báo cáo nếu không tra được. Áp dụng khi lưu và khi dựng bảng hoặc bản xuất ở các báo cáo có tra danh mục. Chỉ bỏ số 0 đầu khi tạo khóa tra cứu.
- `ReportTableViewport` và `useReportTableHeight` tính chiều cao từ khoảng trống thực tế và chừa chỗ cho phân trang. Khi đổi trang, kỳ hoặc bộ lọc, đưa cuộn dọc về đầu bảng.

- Báo cáo nợ và Thu nợ giải ngân dùng chung mô hình `DebtTable` (`debtReport/tables.ts`) và component `DebtTableView`.
- Loại cột: index / code / text / group / money / date / count / percent. Định dạng qua `formatDebtCell`; độ rộng cột Excel theo loại (`COL_WIDTH`).
- `totalLabelSpan` tính số cột chữ gộp cho ô "TỔNG CỘNG" để cột tiền thẳng hàng với cột Thành tiền.
- `exportFiles.ts`: `buildDebtReportWorkbook` (mỗi phần một sheet, tên sheet theo kỳ như `Bao cao no 11-2026`) và `buildDebtReportPrintHtml` (bản in A4, TỔNG CỘNG là hàng cuối của bảng, màu ô theo tone).

## 9. Trợ lý AI đọc báo cáo

Bảng chi tiết và Excel chỉ hiện ngày chốt mới nhất mỗi tháng. Hai cột +/- tuần và +/- tháng mặc định lấy ngày chốt mới nhất trừ ngày chốt cuối của tuần làm việc trước hoặc tháng trước. Mốc chọn thủ công chỉ áp dụng cho kỳ đang xem khi lưu. Khi có ngày chốt mới, cột tuần và tháng tự chọn lại hai mốc. Cột so với 31/12 giữ mốc cuối năm và cập nhật ngày chốt. Nếu thiếu mốc hoặc thiếu số liệu, ô hiện dấu gạch ngang. Felix lưu từng ngày và chỉ thay các chỉ tiêu được nhập lại cùng ngày. Biểu đồ tuần chỉ so các mốc có số liệu từ thứ Hai đến hết thứ Sáu của tuần hiện tại, đến ngày hôm nay. Biểu đồ tháng hiển thị tối đa ba tháng tính đến tháng có ngày chốt mới nhất, từ cũ đến mới. Mỗi tháng so với tháng liền trước, bỏ qua nếu thiếu số liệu ở một trong hai mốc. Felix đọc cùng các chênh lệch qua businessResult/comparison.ts.

Felix nhận một hoặc nhiều tệp báo cáo qua `splitChatReportFiles.ts` (`AiChatDialog.tsx`), tự phân loại nhóm KQKD/Huy động (`businessResult/chatImport.ts`), Thu nợ giải ngân (LN003), Theo dõi khoản vay và đối soát KPI (`DSNS`). Khi gửi một tệp vừa có chỉ tiêu KQKD vừa khớp dữ liệu khoản vay hoặc thu nợ giải ngân, luồng lưu nhanh gọi `publishCombinedReports.ts` để tổng hợp và phản hồi trực tiếp trong chat; với tệp Huy động/KQKD trả lời tóm tắt qua `businessResult/depositReply.ts`.

`src/lib/ai/tools/docBaoCaoHeThong.ts` nhận 7 giá trị `phanMuc`: `tat-ca`, `thu-chi`, `kqkd`, `den-han`, `danh-muc`, `bao-cao-no`, `thu-no-giai-ngan` (chỉ mở cho tài khoản có quyền `department.dashboard` và `reports`). Riêng thu nợ giải ngân có `docThuNoGiaiNgan.ts`: gọi `fillMissingOfficers` và tra tên cán bộ; đọc danh mục cán bộ lỗi thì dùng `{}` (hiện mã), không làm hỏng cả câu trả lời. Để so sánh tăng giảm và xu hướng nhiều kỳ trên mọi màn hình, Felix dùng công cụ `phanTichBaoCao` (`src/lib/ai/tools/phanTichBaoCao.ts`).

Tài liệu tri thức cho AI (`trung-tam-bao-cao.md`) giới hạn 3584 byte, tính cả khi lưu với CRLF.

## 10. Bẫy hay gặp

- Áp migration trên Supabase **trước** khi deploy mã.
- Dòng TỔNG CỘNG theo cán bộ đừng cộng số khách của từng dòng: một khách có thể ở hai cán bộ. Lấy từ tổng cả kỳ.
- Tìm theo tên trong test dễ trúng nhiều phần tử (thẻ và tiêu đề cột cùng chữ "Dư nợ đầu kỳ"): giới hạn trong vùng `role="group"` của thẻ.
- Mock `useModules` trong test phải xuất cả `useOptionalModules`.
- Dữ liệu mẫu trong test RLS dùng ngày cố định, không dùng `now()` tương đối.
- File khách hàng là dữ liệu thật: không chép vào repo, xóa bản sao tạm sau khi dùng.
