# Team & KPI

Cơ cấu team (Leader/thành viên), kỳ KPI, chỉ tiêu, nhập số thực hiện từ Excel, chốt kỳ và
báo cáo KPI trong CustomerManager. Tài liệu này mô tả đúng code hiện tại: phần lớn quy tắc
nằm trong hàm SQL `SECURITY DEFINER` ở schema `app_team`, client chỉ kiểm sơ bộ.

**Migration:** `supabase/migrations/20261020103219_team_membership_read_scope.sql`,
`20261020110208_team_membership_statement_time.sql`, `20261020111441_team_kpi_period_targets.sql`,
`20261020112341_team_kpi_observation_import.sql`, `20261020113521_team_kpi_period_close.sql`,
`20261020115051_team_read_request_scope.sql`, `20261020134007_loan_progress_team_assignment.sql`,
`20261020134855_loan_progress_editor_customer_guard.sql`, `20261020135338_loan_progress_assignee.sql`,
`20261207090000_department_dashboard_and_loan_tracking.sql`, `20261216081611_report_staff_directory.sql`,
`20261217063632_kpi_reconciliation_history.sql`, `20261223194500_p0_security_and_srbo_rls_fixes.sql`.

**Tệp mã chính:** `src/lib/kpiImport.ts`, `src/lib/kpiReport.ts`, `src/lib/kpiDashboard.ts`,
`src/lib/kpiTargets.ts`, `src/lib/kpiExcel.ts`, `src/lib/kpiReconciliation.ts`, `src/lib/rboKpiReference.ts`,
`src/lib/staffDirectory.ts`, `src/lib/teamPermissions.ts`,
`src/lib/api/{teamApi,kpiTargetsApi,kpiObservationApi,kpiDashboardApi,kpiReconciliationApi}.ts`, `src/components/team/`.

---

## Mục lục

1. [Màn hình và quyền](#1-màn-hình-và-quyền)
2. [Team và membership](#2-team-và-membership)
3. [Quyền đọc theo team](#3-quyền-đọc-theo-team)
4. [Kỳ KPI và bảy chỉ tiêu](#4-kỳ-kpi-và-bảy-chỉ-tiêu)
5. [Chỉ tiêu: ngân sách team và phân bổ thành viên](#5-chỉ-tiêu-ngân-sách-team-và-phân-bổ-thành-viên)
6. [Nhập số thực hiện: xem trước → công bố](#6-nhập-số-thực-hiện-xem-trước--công-bố)
7. [Chốt kỳ, mở lại, snapshot](#7-chốt-kỳ-mở-lại-snapshot)
8. [Báo cáo KPI: cách tính số hiển thị](#8-báo-cáo-kpi-cách-tính-số-hiển-thị)
9. [Dự báo KPI và KPI theo đợt (3175)](#9-dự-báo-kpi-và-kpi-theo-đợt-3175)
10. [Những chỗ dễ sai](#10-những-chỗ-dễ-sai)
11. [Sổ tra cứu hàm và tệp](#11-sổ-tra-cứu-hàm-và-tệp)

---

## 1. Màn hình và quyền

| Route | View | Ai dùng | Nội dung |
| :--- | :--- | :--- | :--- |
| `/admin/teams` | `AdminTeamsView` | Master Admin (`team.manage`) | Chọn team, bảng thành viên (`TeamMembersTable`), form tạo team và gán thành viên/Leader (`TeamManagementForms`) |
| `/admin/kpi` | `AdminKpiDataView` | Admin và SRBO (`report.editAll`) | `KpiTargetsWorkspace` với `manage` và `viewTeam`: tạo kỳ, giao/phân bổ chỉ tiêu, kết quả, nhập Excel, chốt/mở kỳ |
| `/team-kpi` | `TeamKpiView` → `TeamKpiDashboard` | Admin và SRBO | Báo cáo KPI tháng/lũy kế năm và Báo cáo tiến độ của team |
| `/kpi-forecast` | `KpiForecastView` (hai tab: `KpiForecastPanel`, `KpiCampaignPanel`) | Module `credit` | Máy tính điểm/thưởng nhập tay, tab "Dự báo KPI RBO, CSO" và tab "KPI theo đợt" (`?tab=dot`); không đọc dữ liệu team |
| `/kpi-dot` | Chuyển hướng sang `/kpi-forecast?tab=dot` | Module `credit` | Giữ để đường dẫn cũ không gãy |

- Trên reports.felixhome.tech, chỉ Admin mở nhóm Quản trị và quản lý team tại `/admin/teams` (`team.manage`).
  Admin và SRBO mở Dữ liệu KPI, Nhân sự, Team & KPI và Báo cáo tiến độ (`/loan-progress`).
  Quyền quản lý KPI của SRBO theo migration `20261216081611_report_staff_directory.sql` không cấp quyền quản lý thành viên team.
- CRM giữ Dự báo KPI tại `/kpi-forecast` thành mục riêng trên thanh bên
  (`workspaceNavigation.ts`) và chỉ mở khi có module `credit` (`modules.ts`).
- Vai trò team **không** đổi vai trò hệ thống. Master Admin được gán làm thành viên vẫn là Master Admin.

`teamPermissions(role, userId, members)` (client): `manage` = master_admin; `viewMembers` = master_admin,
user_admin hoặc đang là Leader của team đang chọn. `TeamKpiView` truyền `viewTeam = viewMembers`:
có thì báo cáo cả team (`userId = null`), không thì chỉ số của chính mình.

---

## 2. Team và membership

### Bảng

| Bảng | Cột chính | Ghi chú |
| :--- | :--- | :--- |
| `Teams` | `Id`, `Name` (1–100 ký tự), `IsActive`, `CreatedBy` | Không có quyền DELETE. Ngừng hoạt động = `IsActive=false` (chưa có UI). |
| `TeamMemberships` | `TeamId`, `UserId`, `TeamRole` (`leader`/`member`), `EffectiveFrom`, `EffectiveTo`, `ChangeReason` | Khoảng `[EffectiveFrom, EffectiveTo)`; `EffectiveTo` NULL = đang hiệu lực |
| `TeamAuditLog` | `Entity`, `Operation`, `OldValue`, `NewValue`, `ChangedBy` | Trigger `app_team.audit_change` ghi mọi INSERT/UPDATE của `Teams` và `TeamMemberships` |

FK tới `auth.users` là `ON DELETE RESTRICT`: người có lịch sử team/KPI không xóa cứng được. Muốn cho
nghỉ thì khóa đăng nhập (ban), không xóa tài khoản.

### Trigger `app_team.guard_membership` (chặn cả khi INSERT/UPDATE thẳng bảng)

- Không sửa `Id`, `TeamId`, `UserId`, `TeamRole`, `EffectiveFrom`. Chỉ được đặt `EffectiveTo`
  (kèm `ChangeReason`) — đổi vai trò hay team là kết thúc dòng cũ và tạo dòng mới.
- Dòng đã có `EffectiveTo` thì không mở lại, không đổi mốc kết thúc.
- Một người không có hai khoảng chồng lấn (dù khác team) → **một người một team tại một thời điểm**.
- Một team không có hai Leader chồng lấn thời gian.
- Lấy `pg_advisory_xact_lock(hashtextextended('customer-manager:team-membership',0))`; mọi hàm ghi team/KPI
  dùng chung khóa này nên chạy tuần tự.

### `public.assign_team_member(p_team, p_user, p_role, p_reason)`

Hàm duy nhất client dùng để gán (`assignTeamMember` trong `teamApi.ts`). Thời điểm thay đổi là
`statement_timestamp()` (migration `20261020110208` đổi từ `clock_timestamp()` để mọi dòng trong cùng
câu lệnh có cùng mốc). Trình tự:

1. Chỉ Master Admin; lý do 1–1000 ký tự; vai trò hợp lệ; team phải tồn tại và `IsActive`.
2. Người đó đã ở đúng team, đúng vai trò → trả về Id membership hiện tại, không ghi gì.
3. Người đó đang là Leader của một team **còn hoạt động** và bị chuyển team hoặc hạ xuống member →
   lỗi "Hãy bổ nhiệm Leader thay thế trước khi chuyển Leader hiện tại."
4. Nếu gán làm `leader`: Leader cũ của team đích bị kết thúc và tạo lại dòng `member` ở cùng team, cùng mốc.
5. Kết thúc membership hiện tại của người được gán (nếu có), chèn dòng mới.

Hệ quả: thay Leader = gán người mới làm Leader (người cũ tự thành member). Muốn chuyển Leader cũ sang
team khác thì làm sau bước đó.

`public.team_member_directory(p_team)` trả thành viên **đang hiệu lực** kèm `FullName` từ `UserRoles`,
chỉ cho người `can_lead_team` (Leader hoặc admin). Member thường không đọc được danh bạ team.

---

## 3. Quyền đọc theo team

Hàm trong `app_team` (đều kiểm `account_active()` = chưa bị ban tính theo `statement_timestamp()`, và
`has_module('credit')`):

| Hàm | Đúng khi |
| :--- | :--- |
| `can_view_team(t)` | `can_read_department_reports()` (Admin hoặc SRBO) hoặc đang là thành viên (bất kỳ vai trò) của team `t` đang hoạt động |
| `can_lead_team(t)` | `can_read_department_reports()` (Admin hoặc SRBO) hoặc đang là Leader của team `t` đang hoạt động |
| `can_manage_teams()` | Chỉ Master Admin (`is_admin()` sau migration `20261207090000`) |
| `can_read_customer(c)` | Request có header `x-team-read: 1` **và** người gọi đang là Leader của team mà chủ khách hàng (`Customers.OwnerId`) đang là thành viên |

Từ migration `20261207090000`, `is_admin()` chỉ còn nhận `master_admin`. Migration `20261223194500_p0_security_and_srbo_rls_fixes.sql` chuyển `can_view_team`, `can_lead_team` và policy đọc/ghi `LoanProgressEntries` sang `public.can_read_department_reports()` (`master_admin` hoặc `user_admin`). Kết hợp với migration `20261216081611_report_staff_directory.sql` (`app_team.srbo_reports()`), SRBO đọc được mọi team, danh bạ, chỉ tiêu, số thực hiện, bảng đối soát KPI, audit và thực hiện các thao tác kỳ/chỉ tiêu/nhập số KPI phòng; tuy nhiên SRBO vẫn không gán được thành viên/Leader và không thực hiện các thao tác cần `can_manage_teams()`.

Policy `team_read` (chỉ SELECT) được thêm vào 13 bảng hồ sơ: `Customers`, `CreditContracts`,
`LoanContracts`, `Collaterals`, `MortgageContracts`, `CardContracts`, `PostLoanControlRecords` và các
bảng con (`RepaymentSchedules`, `CollateralAppraisals`, …). Header `x-team-read` (migration
`20261020115051`) giữ cho Dashboard cá nhân không bị cộng thêm khách của cả team: chỉ request gắn
`.setHeader('x-team-read','1')` trong `src/lib/api/teamCustomerApi.ts` mới mở phạm vi team. Hiện
`teamCustomerApi` chỉ được `useTeamCustomers` → `TeamCustomerPanel`/`TeamCustomerDossier` dùng, và
không view nào gắn hai component này.

Báo cáo tiến độ (`LoanProgressEntries.TeamId`): đọc khi `can_view_team(TeamId)`; ghi khi
`can_write_progress_team(TeamId)` = team hoạt động và `can_lead_team` (Leader, Admin hoặc SRBO). Member chỉ đọc.
Dòng cũ `TeamId IS NULL` chỉ chủ dòng, Admin hoặc SRBO đọc và sửa (`can_read_department_reports()`).

---

## 4. Kỳ KPI và bảy chỉ tiêu

`KpiPeriods`: một dòng cho mỗi (`TeamId`, `Month`); `Month` là ngày đầu tháng; `Status` `open`/`closed`.
Tạo bằng `public.create_kpi_period(p_team, p_month)` (Master Admin, team hoạt động), có ghi `KpiAuditLog`.

`KpiDefinitions` (seed cố định trong migration `20261020111441`):

| `Code` | Tên | `Unit` | `Aggregation` | Ghi chú |
| :--- | :--- | :--- | :--- | :--- |
| `net_loan` | Tăng ròng cho vay | VND | flow | Có thể âm |
| `net_term_deposit` | Tăng ròng huy động có kỳ hạn | VND | flow | Có thể âm |
| `net_casa` | Tăng ròng CASA | VND | flow | Có thể âm |
| `new_customers` | Khách hàng mới | count | flow | Số nguyên ≥ 0 |
| `service_fees` | Phí dịch vụ | VND | flow | Phải khớp bảy thành phần |
| `loan_balance` | Quy mô dư nợ quản lý | VND | stock | ≥ 0, lấy số cuối kỳ |
| `credit_cards` | Thẻ tín dụng | count | flow | Số nguyên ≥ 0 |

`flow` = phát sinh trong tháng, lũy kế bằng cách cộng các tháng. `stock` = số dư tại mốc, lũy kế lấy
tháng cuối. Trong Excel cột `Basis` phải là `month` cho flow và `snapshot` cho stock.

Bảy thành phần phí (`KPI_FEE_FIELDS` trong `src/types/kpi.ts`, cũng là cột của `KpiObservations`):
`FeeNiceNumber` (số đẹp), `FeeNonLife` (phi nhân thọ), `FeeLife` (nhân thọ), `FeeCancellation` (hủy bảo
hiểm, giữ dấu âm), `FeeCredit` (hoạt động tín dụng), `FeeFx`, `FeeCounterDigital` (tại quầy & NHĐT).
Với `service_fees`, `Amount` phải bằng đúng tổng bảy thành phần — CHECK ở bảng, kiểm lại trong
`publish_kpi_import` và trong `parseKpiImportRows` (so theo đơn vị xu, `Math.round(x*100)`).

---

## 5. Chỉ tiêu: ngân sách team và phân bổ thành viên

| Bảng | Khóa | Ý nghĩa |
| :--- | :--- | :--- |
| `TeamKpiTargets` | (`PeriodId`, `MetricCode`) | Ngân sách team cho kỳ |
| `MemberKpiTargets` | (`PeriodId`, `MetricCode`, `UserId`) | Phần giao cho từng người; FK tới `TeamKpiTargets` |

Cả hai có `Amount` ≥ 0 (tối đa 2 chữ số thập phân; chỉ tiêu `count` phải nguyên) và `Version`.
Ghi duy nhất qua `public.save_kpi_target(p_period, p_metric, p_user, p_amount, p_version, p_reason)`:

- `p_user` NULL = ngân sách team → chỉ Master Admin. Khác NULL = phân bổ → `can_lead_kpi_period`.
- Kỳ phải `open`, team hoạt động.
- Khóa lạc quan: `p_version` phải bằng `Version` hiện tại (0 nếu chưa có), sai → lỗi SQLSTATE `40001`
  "Chỉ tiêu đã thay đổi. Tải lại dữ liệu trước khi lưu."
- Ngân sách không được hạ dưới tổng đã phân bổ; tổng phân bổ không vượt ngân sách; phải có ngân sách
  trước khi phân bổ.
- Người được phân bổ phải **đang** là thành viên team (theo `statement_timestamp()`, không theo tháng của kỳ).
- Mỗi lần lưu ghi `KpiAuditLog` (giá trị cũ/mới, lý do).

RLS: `TeamKpiTargets` đọc theo `can_view_kpi_period`; `MemberKpiTargets` Leader/admin đọc cả team,
member chỉ đọc dòng của mình. `KpiAuditLog` chỉ Leader/admin đọc.

UI: form phân bổ (`KpiTargetForm`) chỉ có trên `/admin/kpi`. Server vẫn cho Leader phân bổ, nhưng
trang `/team-kpi` không dựng form nhập. 0 là chỉ tiêu có thật, khác với chưa giao (test "keeps zero
distinct from a missing target").

---

## 6. Nhập số thực hiện: xem trước → công bố

Bảng `KpiInputBatches` (mỗi lần công bố một dòng, `Revision` tăng 1, 2, … theo kỳ; có `DataAsOf`,
`SourceName`, `Reason`, `Rows`) và `KpiObservations` (khóa `BatchId, UserId, MetricCode`). Batch cũ
và observation cũ **không bị xóa hay sửa**; bản mới là revision thay thế, báo cáo đọc revision lớn nhất.

### Luồng client (`useKpiImport` + `KpiImportPanel`)

1. **Tải mẫu** — `downloadKpiTemplate`: sheet `KPI`, cột `UserId, FullName, MetricCode, MetricName,
   Basis, Amount` + bảy cột phí, điền sẵn mọi cặp thành viên × chỉ tiêu, định dạng `#,##0;(#,##0);"-"`.
2. **Đọc tệp** — `readKpiExcel`: ≤ 5 MB, phải có sheet `KPI`, ≤ 10000 dòng và 31 cột, **không có ô công thức**.
3. **Xem trước** — `parseKpiImportRows` kiểm: `UserId` thuộc danh sách thành viên đang tải; mã chỉ tiêu
   hợp lệ; `Basis` đúng; `Amount` là ô số (chuỗi bị từ chối), tối đa 2 chữ số thập phân; count nguyên
   ≥ 0, stock ≥ 0; không trùng cặp người–chỉ tiêu; phí đủ bảy thành phần và khớp tổng.
   `reconcileKpiImport` so với observation của revision mới nhất → từng dòng `added/changed/removed/unchanged`;
   `summarizeKpiImport` cho tổng trước/sau theo chỉ tiêu. Hook nhớ `revision` của batch mới nhất lúc xem trước.
4. **Công bố** — cần mốc dữ liệu và lý do; nút khóa khi còn lỗi. Gọi `publish_kpi_import` với revision đã nhớ.

### Kiểm ở server (`app_team.publish_kpi_import`)

- Chỉ Master Admin; nguồn 1–200, lý do 1–1000 ký tự; 1–10000 dòng; kỳ `open`; team hoạt động.
- `p_as_of` nằm trong tháng của kỳ và không sau ngày hôm nay giờ `Asia/Ho_Chi_Minh`.
- **Xem trước lỗi thời bị từ chối:** `p_revision` phải bằng revision lớn nhất hiện có (0 nếu chưa có),
  sai → `40001` "Dữ liệu KPI đã thay đổi. Xem trước lại trước khi công bố."
- **Trùng bị từ chối:** cùng (`UserId`, `MetricCode`) hai lần → "Trùng tài khoản và chỉ tiêu trong tệp."
- **Membership tại mốc dữ liệu:** mỗi `UserId` phải là thành viên team ở cuối ngày `p_as_of`
  (`EffectiveFrom < (as_of+1) 00:00 +07` và `EffectiveTo` NULL hoặc `>=` mốc đó).
- Kiểm lại số, dấu, số nguyên, bảy thành phần phí như client.
- **Nhập lại y hệt không sinh revision:** nếu batch mới nhất có cùng `DataAsOf` và tập dòng giống hệt,
  hàm trả về Id batch cũ, không ghi gì.
- Ghi batch, observation và một dòng `KpiAuditLog`.

RLS: `KpiInputBatches` đọc theo `can_view_kpi_period`; `KpiObservations` Leader/admin đọc cả team,
member chỉ đọc dòng của mình. Leader không công bố được.

---

## 7. Chốt kỳ, mở lại, snapshot

`public.set_kpi_period_status(p_period, p_status, p_reason)` — chỉ Master Admin, lý do bắt buộc, đặt lại
trạng thái đang có thì không làm gì. Khi chốt (`closed`):

1. Batch mới nhất phải có `DataAsOf` = ngày cuối tháng của kỳ.
2. Team có ít nhất một thành viên tại mốc cuối ngày đó.
3. Mọi thành viên tại mốc × mọi `KpiDefinitions` đều có observation trong batch đó **và** có
   `MemberKpiTargets`. Thiếu → "Chưa đủ số thực hiện hoặc chỉ tiêu cho từng thành viên và KPI."
4. Ghi snapshot JSON (kỳ, batch, chỉ tiêu team, chỉ tiêu thành viên, observation, membership tại mốc) vào
   `app_team."KpiPeriodSnapshots"`. Bảng này bật RLS và thu hồi mọi quyền của `authenticated` — không
   ai đọc được qua API; chỉ tra bằng SQL quyền cao.

Mở lại (`open`) chỉ đổi trạng thái và ghi audit; snapshot cũ giữ nguyên, lần chốt sau thêm snapshot mới.
Kỳ `closed` thì `save_kpi_target` và `publish_kpi_import` đều bị chặn.

---

## 8. Báo cáo KPI: cách tính số hiển thị

Nguồn: `fetchKpiDashboard(teamId, year)` tải định nghĩa, kỳ của năm, lịch sử membership, chỉ tiêu,
batch (giữ revision mới nhất qua `latestKpiBatches`) và observation. `buildKpiDashboard` dựng model.

- **`kpiSeries`** (`kpiReport.ts`): mỗi tháng từ tháng 1 tới tháng chọn, lấy batch mới nhất của kỳ.
  Báo cáo team: tập người = thành viên tại cuối ngày `DataAsOf` (cùng quy tắc với server).
  Tháng chỉ có số khi **mọi** người trong tập đều có observation; thiếu một người → `null`.
  Lũy kế flow = cộng dồn, gặp tháng `null` thì từ đó lũy kế cũng `null`; stock lấy số tháng đó.
- **`kpiYtdTarget`**: flow cộng chỉ tiêu tháng 1..n, stock lấy chỉ tiêu tháng n; thiếu chỉ tiêu một tháng → `null`.
- **`kpiCompletion`**: `null` khi thiếu số hoặc chỉ tiêu ≤ 0; còn lại làm tròn 2 chữ số phần trăm.
- `null` hiển thị `—`, khác 0. `formatKpiAmount` đổi sang tỷ/triệu/đ.
- Member chỉ thấy membership và observation của mình (RLS), nên `TeamKpiDashboard` truyền `userId` của
  họ; Leader/admin truyền `null`.

Giao diện `/team-kpi` (từ 2026-11-09): bảng "Các chỉ tiêu KPI" (`TeamKpiSummaryTable`: Kế hoạch, Thực
hiện, Hoàn thành), chọn chỉ tiêu để xem biểu đồ (`TeamKpiReportCharts`) và bảng tháng/lũy kế
(`TeamKpiMonthlyReport`), cuối trang là `TeamProgressReport`. `buildKpiDashboard` vẫn tính
`comparisons` theo thành viên nhưng trang này không hiển thị. Trang `/admin/kpi` có biểu đồ so sánh
thành viên trong `KpiResultsPanel`/`KpiResultCharts`.

Team & KPI **không** tính điểm RBO/SRBO hay thưởng.

---

## 9. Dự báo KPI và KPI theo đợt (3175)

Một trang `/kpi-forecast` có hai tab (dải tab chung `WorkspaceTabs`), đều là máy tính nhập tay (đơn vị triệu đồng), không đọc `KpiObservations` hay chỉ tiêu team. Hai tab cùng được dựng, tab ẩn bằng `hidden`, nên số đã nhập không mất khi chuyển tab; vì vậy id trong DOM của phần dùng chung (`KpiForecastBonus`) phải sinh bằng `useId`.

- Tab "Dự báo KPI RBO, CSO": `calculateKpiForecast` (`kpiForecast.ts`) với bảng `RBO_POLICY`/`CSO_POLICY`
  (RBO1–6, CSO1–3), hệ số thâm niên `kpiTenureCoefficient`, điểm phí theo `FEE_POINT_RATE`, ba bậc
  thưởng `kpiBonusTiers`.
- Tab "KPI theo đợt" (`?tab=dot`, đường dẫn cũ `/kpi-dot` chuyển về đây): `calculateKpiCampaign` (`kpiCampaign.ts`) gọi lại `calculateKpiForecast`
  với bộ chỉ tiêu của đợt. Đợt là dữ liệu trong `KPI_CAMPAIGNS` (`kpiCampaigns.ts`); hiện có
  `KPI_CAMPAIGN_3175` — Thông báo 3175/2026/TB-TGĐ, 01/11–31/12/2026, CSO hiển thị là PFC1–3.
  Điểm thực hiện nhân hệ số (`netLoan` ×1,5, `netCasa` ×5, `netDeposit` ×2); phần cộng thêm bị giới
  hạn theo xếp loại chọn tay (`RATINGS_3175`): Xuất sắc/Tốt cộng tối đa 20% điểm kế hoạch, ghi nhận tối
  đa 140%; Hoàn thành/Cần cố gắng tối đa 120%; Không hoàn thành/Yếu kém 100%; tỷ lệ ghi nhận không thấp
  hơn mức tính không hệ số. `activeKpiCampaign` chọn đợt đang hiệu lực, ngoài đợt thì lấy đợt kết thúc gần nhất.

**Khác biệt cố ý:** chỉ tiêu của 3175 giống tab gốc, nhưng **điểm kế hoạch khác ở một số ô** (vd RBO1
`managedLoan` 200 so với 204, `fees` 136 so với 132; bộ CSO/PFC khác nhiều hơn). Đợt có bộ số riêng theo
phụ lục thông báo; tab gốc giữ nguyên. Đừng "đồng bộ" hai bảng. Đợt sau chỉ thêm một mục vào `KPI_CAMPAIGNS`.

### 9b. Đối soát KPI, bảng tra cứu RBO và danh bạ nhân sự

- **Đối soát KPI theo tháng** (`src/lib/kpiReconciliation.ts`, `src/lib/api/kpiReconciliationApi.ts`, migration `20261217063632_kpi_reconciliation_history.sql`):
  - `readReconciliation` / `parseReconciliation` đọc sheet `DSNS` (giới hạn 5 MB, 10.000 dòng, 256 cột), tách tháng `YYYY-MM` từ ngày `DDMMYYYY` trong tên tệp, kiểm tiêu đề dòng 6 (`Tên TTKD`, `Mã NV`, `Họ và tên`) và cặp cột `TH - ...` / `Điểm - ...`, lọc nhân sự tại `TTKD Nguyễn Ảnh Thủ` (loại danh sách ngoại lệ bằng băm SHA-256).
  - Lưu vào bảng `public.kpi_reconciliation_months(team_id, month, labels, data)` với khóa chính `(team_id, month)`, ràng buộc đúng 54 nhãn cột (`labels`) và 1–10.000 dòng (`data`). RLS cho phép đọc, thêm và ghi đè theo `app_team.can_lead_team(team_id)` (Admin, SRBO và Leader team).
- **Bảng tra cứu chỉ tiêu RBO** (`src/lib/rboKpiReference.ts`, `RboKpiReferenceTable.tsx` trong `/admin/kpi`): giữ bảng 7 chỉ tiêu chuẩn cho 6 bậc `RBO1`–`RBO6` (tăng ròng dư nợ, tăng ròng huy động CKH bình quân, tăng ròng CASA bình quân, quản lý quy mô dư nợ, doanh số phí, số lượng KH active, số lượng thẻ tín dụng active) để tra cứu nhanh mà không phụ thuộc kỳ KPI đang chọn.
- **Danh bạ nhân sự** (`src/lib/staffDirectory.ts`, RPC `public.report_staff_directory()` ở migration `20261216081611_report_staff_directory.sql`): kết hợp `LoanOfficers` với thông tin tài khoản (`UserRoles`: `EmployeeCode`, `Role`, `RboLevel`) để suy chức danh (`accountPosition`, `roleForPosition` theo 4 nhóm vai trò `RBO`, `SRBO`, `PFC`, `GDV`), chia hai nhóm `Nhân sự kinh doanh` và `Nhân sự quầy`, hỗ trợ xuất Excel hai sheet qua `staffWorkbook`.

---

## 10. Những chỗ dễ sai

1. **Test PGlite không được seed membership theo `now()` khi kỳ KPI là tháng cố định.**
   `teamMembershipRls.test.ts` dùng kỳ 2026-09/2026-10 và mốc dữ liệu `2026-10-20`. Trước đây membership
   seed `now() - interval '1 month'`; ngày 2026-12-02 `EffectiveFrom` thành 2026-11-02, sau mốc dữ liệu,
   nên `publish_kpi_import` báo "không thuộc team" và test hỏng. Đã cố định `'2026-08-01 00:00:00+07'`
   (commit `99a3c60`). Dữ liệu test so với kỳ cố định thì mọi mốc cũng phải cố định.
2. **Ba mốc thời gian khác nhau.** Quyền xem/ghi dùng `statement_timestamp()`; import và chốt kỳ dùng cuối
   ngày `DataAsOf` giờ Việt Nam; phân bổ chỉ tiêu dùng thời điểm hiện tại. Người rời team sau mốc dữ liệu
   vẫn hợp lệ ở server, nhưng client loại vì `parseKpiImportRows` chỉ nhận người trong danh sách thành
   viên đang tải. Ngược lại người mới vào sau mốc qua client nhưng bị server từ chối.
3. **Không ghi thẳng bảng.** `authenticated` chỉ có SELECT trên bảng KPI; mọi ghi qua RPC. Sửa quy tắc
   thì sửa hàm `app_team.*` bằng migration mới, giữ `SECURITY DEFINER`, `search_path = ''` và khóa advisory chung.
4. **Phân biệt `is_admin()` với `can_read_department_reports()`.** Sau migration `20261207090000`, `is_admin()` chỉ còn `master_admin`, còn `can_view_team`/`can_lead_team` (cập nhật ở `20261223194500`) dùng `can_read_department_reports()` nên mở cho cả Admin và SRBO. Nếu thao tác chỉ dành riêng cho Master Admin, dùng `can_manage_teams()` hoặc `is_admin()`.
5. **Không bỏ header `x-team-read`.** Thiếu điều kiện header thì Leader đọc khách của cả team ở mọi màn,
   kể cả Dashboard cá nhân.
6. **Revision là dấu kiểm.** Đừng tự tăng `p_revision` ở client để "ép" công bố; lỗi `40001` nghĩa là phải xem trước lại.
7. **Giữ dấu.** Tăng ròng và `FeeCancellation` được âm; chỉ `new_customers`, `credit_cards`, `loan_balance` cấm âm.
8. **Thiếu ≠ 0.** Một thành viên thiếu dòng làm cả tháng của team thành `—`, không được coi là 0.
9. **Chỉ tiêu Team & KPI và Dự báo KPI không cùng bộ mã.** `new_customers` (Khách hàng mới) khác
   `activeCustomers` (KH active); Dự báo không có `loan_balance` theo VND. Muốn nối phải có ánh xạ được chốt.
10. **Xóa tài khoản.** FK `RESTRICT` chặn xóa người có membership/chỉ tiêu/observation; khóa đăng nhập thay vì xóa.

---

## 11. Sổ tra cứu hàm và tệp

### SQL (`app_team`, có wrapper cùng tên ở `public` cho RPC)

| Hàm | Điều phải biết |
| :--- | :--- |
| `assign_team_member` | Chỉ Master Admin; Leader mới tự hạ Leader cũ thành member; chặn chuyển Leader khi chưa có người thay |
| `team_member_directory` | Thành viên đang hiệu lực + tên; chỉ Leader/admin |
| `guard_membership` (trigger) | Không sửa lịch sử, không chồng lấn người/Leader |
| `can_view_team` / `can_lead_team` / `can_manage_teams` | Nền tảng mọi policy; hai hàm đầu dùng `can_read_department_reports()` (Admin và SRBO), `can_manage_teams` chỉ Master Admin |
| `report_staff_directory` | Trả danh bạ tài khoản (`UserRoles`) kèm `EmployeeCode`, `RboLevel` cho Admin/SRBO (migration `20261216081611`) |
| `kpi_reconciliation_months` (bảng) | Lưu dữ liệu đối soát KPI từng tháng theo `(team_id, month)`, RLS theo `can_lead_team(team_id)` (migration `20261217063632`) |
| `can_read_customer` | Leader đọc hồ sơ thành viên, chỉ khi có header `x-team-read: 1` |
| `create_kpi_period` | Master Admin, ngày đầu tháng, unique theo team-tháng |
| `save_kpi_target` | Ngân sách (Master) / phân bổ (Leader, admin); version, không vượt ngân sách |
| `publish_kpi_import` | Revision, mốc dữ liệu trong tháng, trùng, membership tại mốc, bảy khoản phí, idempotent |
| `set_kpi_period_status` | Chốt cần dữ liệu cuối tháng và đủ số + chỉ tiêu từng người; snapshot riêng tư |
| `can_write_progress_team` | Ghi Báo cáo tiến độ theo team: Leader hoặc admin |

### TypeScript

| Hàm / tệp | Điều phải biết |
| :--- | :--- |
| `teamPermissions` (`teamPermissions.ts`) | `manage`, `viewMembers`, `ownMembership` phía client |
| `useTeamWorkspace` (`hooks/`) | Nạp team, membership của mình, danh bạ nếu được xem; tải lại khi cửa sổ focus |
| `parseKpiImportRows` (`kpiImport.ts`) | Kiểm dòng Excel, trả `rows` + `errors` |
| `reconcileKpiImport` / `summarizeKpiImport` | Chênh lệch từng dòng và tổng theo chỉ tiêu so với revision mới nhất |
| `readKpiExcel` / `downloadKpiTemplate` (`kpiExcel.ts`) | Đọc sheet `KPI` không công thức; xuất mẫu điền sẵn |
| `latestKpiBatches`, `kpiSeries`, `kpiYtdTarget`, `kpiCompletion` (`kpiReport.ts`) | Số tháng/lũy kế, quy tắc đủ dữ liệu |
| `buildKpiDashboard`, `formatKpiAmount` (`kpiDashboard.ts`) | Model trang `/team-kpi` |
| `kpiTargetRows` (`kpiTargets.ts`) | Ngân sách, đã phân bổ, còn lại, phần của mình |
| `fetchKpiDashboard` (`api/kpiDashboardApi.ts`) | Một lần nạp cho cả báo cáo năm |
| `useKpiImport`, `useKpiTargets`, `useTeamKpiDashboard` | Hook của màn nhập, chỉ tiêu, báo cáo |
| `calculateKpiForecast`, `kpiBonusTiers` (`kpiForecast.ts`) | Tab Dự báo KPI |
| `calculateKpiCampaign`, `activeKpiCampaign` (`kpiCampaign.ts`), `KPI_CAMPAIGNS` (`kpiCampaigns.ts`) | Tab KPI theo đợt |
| `readReconciliation`, `parseReconciliation` (`kpiReconciliation.ts`) | Đọc sheet `DSNS` đối soát KPI theo tháng, lọc theo chi nhánh |
| `fetchReconciliations`, `saveReconciliations` (`api/kpiReconciliationApi.ts`) | Đọc/ghi bảng `kpi_reconciliation_months` |
| `RBO_KPI_RANKS`, `RBO_KPI_REFERENCE` (`rboKpiReference.ts`) | Bảng tra cứu 7 chỉ tiêu chuẩn RBO1–RBO6 |
| `staffDirectory`, `staffWorkbook`, `accountPosition` (`staffDirectory.ts`) | Ghép `LoanOfficers` với tài khoản, phân nhóm nhân sự kinh doanh/quầy và xuất Excel |
| `src/lib/ai/tools/docKpiVaTienDo.ts`, `docKpiNhanSu.ts` | Công cụ AI đọc KPI, tiến độ và đối soát KPI từng nhân sự |

### Kiểm thử

| Tệp | Phủ |
| :--- | :--- |
| `src/lib/__tests__/teamMembershipRls.test.ts` | PGlite chạy 6 migration team/KPI: membership, đổi Leader, quyền đọc, phân bổ/version, import, chốt/mở kỳ |
| `src/lib/__tests__/teamMembershipLiveRls.sql`, `kpiPeriodCloseLive.sql` | Chạy trên Supabase thật trong giao dịch rollback |
| `kpiImport.test.ts`, `kpiReport.test.ts`, `kpiDashboard.test.ts`, `kpiTargets.test.ts`, `teamPermissions.test.ts` | Hàm thuần phía client |
| `kpiForecast.test.ts`, `kpiCampaign.test.ts` | Điểm, trần xếp loại, thưởng |
