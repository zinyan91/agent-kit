---
name: tin-dung
description: >-
  Use ONLY when working on CustomerManager credit rules, interest, principal, loan schedules,
  LTV, TSĐB, HMTD/HĐTD/KUNN, pledged savings, debt classification, products, prepayment fees,
  rates, deposits, COF, cards, BCTC, PAKD, MĐSDV, post-loan controls, reports, KPI, form data
  or business permissions. Do NOT use outside CustomerManager, for layout-only changes, print
  formatting or pure SQL optimization.
---

# CustomerManager credit operations

Confirm formulas, reporting period and business permissions. Compare the screen and export against
the same data. Distinguish zero from missing values. Use document-formatting for print layout and
postgres for SQL/RLS changes only. Keep architecture, security, conventions and calculations in
this guide and its references instead of inline source comments.

Before changing money, interest, principal, LTV, limits or security, read this guide and the matching
reference. When documentation disagrees with the implementation, check the code and correct the docs.

## Reference map

| Task | Read first |
| --- | --- |
| Repayment schedules, Actual/365, principal allocation and rounding, grace, prepayment and principal conservation | `references/loan-math.md` |
| Delinquency days, penalties, live debt group and DebtGroup cron | `references/debt-classification.md` |
| Collateral LTV, appraisal validity and CollateralIds matching | `references/collateral-ltv.md` |
| HMTD/HĐTD/KUNN, three limit cases, closing, numbering and minimum of three limits | `references/credit-limit-lifecycle.md` |
| Deposits, pledged savings, repayment, overdue interest, settlement and legacy migration | `references/savings-pledge.md` |
| Rate quotes, overlapping programs (latest wins), deposits, COF, discounts, cloning and deletion | `references/rate-programs.md` |
| Three card issuance scenarios, contracts, policy codes and fees | `references/credit-cards.md` |
| Corporate BCTC (TT133 B01a/B02/B01b), balance checks and ratios | `references/corporate-financial.md` |
| PAKD credit limits, prepayment analysis and TOI | `references/business-plan.md` |
| MĐSDV codes (levels 5/6), FBE conventions, normalization and search | `references/loan-purpose-mdsdv.md` |
| Customer records, OwnerId, deleting customers/contracts and post-loan controls | `references/customer-and-post-loan.md` |
| RLS, roles, SystemConfig, database conventions, SECURITY INVOKER/DEFINER and pg_cron | `references/security-database.md` |
| Real .docx/.xlsx/.pptx, iframe printing, numbers in words and schedules with formulas | `references/export-documents.md` |
| Light/dark tokens, numeric and currency formats, i18n, routing, disabled backdrop-blur, de-nesting and logo | `references/ui-conventions.md` |
| Ancillary inventory, purchase/sales lists and retail invoices | `references/retail-inventory.md` |
| Maturities, active loans, debt group imports and transitions (2–5), collections, disbursements, account officers and KQKD | `references/report-center.md` |
| Teams, membership history, Leader, team access, KPI periods, targets, imports, closing/reopening, forecasts and batches | `references/team-kpi.md` |
| Felix assistant, Gemini API, Antigravity, role-based tools and report import/export | `references/ai-assistant.md` |

## Environment and structure

React 19, TypeScript, Vite, TailwindCSS 4 (light/dark), Recharts, Lucide, Vitest and Vercel.
The browser uses @supabase/supabase-js directly. Without a separate backend, access depends on
Supabase Auth and PostgreSQL RLS. Copy .env.example to .env for VITE_SUPABASE_URL and
VITE_SUPABASE_ANON_KEY. Never commit .env. Fail immediately on missing values without fallbacks.

Use npm install, npm run dev (Vite), npm run lint (Oxlint/ESLint) and npm run build (types and bundle).

```
src/components/
  views/               module screens
  portfolio/           loans and KUNN
  collateral/          pledged assets
  calculator/          nine financial calculators
  rate/                quotes and deposit rates
  card/                credit cards
  corporateFinancial/  corporate statements
  inventory/           stock, lists and receipts
  mdsdv/               purpose codes
  documents/           Office templates and exports
src/context/           Theme, Format, Date, Font, Auth, Confirm
src/hooks/             screen controllers
src/lib/               pure business functions and data access
src/types/             shared TypeScript types
supabase/migrations/   ordered SQL migrations
```

Keep all monetary formulas in pure functions in src/lib/. Components (.tsx) only call them and render
results. Move complex state into src/hooks/use*Controller.ts.

## Data and rate rules

- Check null, undefined and NaN explicitly. Never default a valid zero with ||. For example,
  parseFloat('0') || 80 changes a restricted asset from 0% to 80% LTV.
- Use todayIso() from utils.ts. UTC dates from toISOString().split('T')[0] lag Vietnam before 07:00,
  affecting contract validity and rate resets.
- Surface errors. Never drop fields to retry a failed save or silently regenerate a KUNN number.
  Check the database and flag duplicates so staff can verify the original document.
- Give each business value a dedicated column for queries and audits. Keep it out of Note.
- Each KUNN uses either Ưu đãi (PreferentialRate, PreferentialPeriodMonths, PostPreferentialRate,
  MarginRate) or Thông thường (BaseRate, MarginRate, NormalRate). Clear fields exclusive to the other mode.
- Store PenaltySurcharge in percentage points (0.2 means 0.20%). Skip toPercent(). Calculate
  applyRateFloor(BaseRate + MarginRate) + PenaltySurcharge.
- Allow overlapping rate programs. Pick the latest applicable EffectiveFrom. Reject identical start dates only.

## Security and RLS

Require login and disable self-registration. Check src/lib/permissions.ts and references/security-database.md.

- master_admin (Admin) has full access, including customer assignment, transfer and permanent deletion,
  account administration through admin-users and system configuration. Only this role passes is_admin().
- user_admin (SRBO) reads department credit files via a dedicated SELECT policy. RLS blocks writes
  to these files. No customer assignments. Allow department overview, report imports, KPI and staff
  management. Check department scope with can_read_department_reports().
- user (RBO) accesses assigned customers via Customers.OwnerId. Deposit-only accounts may work only
  with assigned customers' deposits.
- Combine UserModules (credit, deposit, rates, dispatch, storage, inventory, quiz, tools) with DisabledFeatures.
  Felix uses gemini-proxy and the Antigravity bridge on machine A. Never read its key from the client or SystemSecrets.
- The anon key is public. Enable RLS on every table and leave unused tables without policies.
  See migrations 20261223194500 (P0) and 20261224093000 (P1). Never expose service_role to the client.
- Generate IDs with database sequences. Clients see partial data, so max(Id)+1 is unsafe.

## Vietnamese banking glossary

| Ký hiệu | Tên đầy đủ | Giải thích |
| :--- | :--- | :--- |
| **HMTD** | Hạn mức tín dụng | Cấp tín dụng tuần hoàn bổ sung vốn lưu động (vay – trả – tự phục hồi hạn mức). |
| **TL** | Cho vay từng lần | Vay không tuần hoàn (dư nợ giảm dần, trả hết là tất toán). |
| **HĐTD** | Hợp đồng tín dụng | Hợp đồng khung (HMTD) hoặc hợp đồng vay cụ thể (TL). |
| **GNN / KUNN** | Giấy/Khế ước nhận nợ | Xác nhận số tiền, thời hạn, lãi suất của từng lần rút vốn. |
| **GN** | Giải ngân | Xuất tiền cho bên vay/thụ hưởng. |
| **LS / LSCV** | Lãi suất (cho vay) | Tỷ lệ tính tiền lãi (%/năm). |
| **LSCS** | Lãi suất cơ sở | Tham chiếu để tính lãi thả nổi sau thời gian ưu đãi. |
| **TSBĐ / TSĐB** | Tài sản bảo đảm | Tài sản thế chấp/cầm cố đảm bảo nghĩa vụ trả nợ. |
| **LTV** | Loan-to-Value | Tỷ lệ cho vay tối đa trên giá trị định giá TSĐB. |
| **COF** | Cost of Funds | Giá vốn nội bộ (FTP bán) Hội sở điều chuyển cho đơn vị. |
| **MĐSDV / FBE** | Mã mục đích sử dụng vốn | Mã ngành + mục đích, khai trên Core Banking. |

## Financial invariants

- Actual/365 interest = opening balance × annual rate × actual days between dates / 365.
  Never assume 30 days. A 31-day month can cost more than a 28-day month despite a declining balance.
- Assert Σ(Tiền gốc các kỳ) = Tổng số tiền vay giải ngân in every monetary test, including equal
  installments, bullet repayment, grace periods, staged disbursement and prepayment.
- Round principal UP in VND 10,000 steps (PRINCIPAL_ROUND_MODE). Adjust the final installment for
  the remainder. Use MonthlyPrincipalAmount for fixed GNN principal (migration 36).

| Loại tài sản | LTV | Loại tài sản | LTV |
| :--- | ---: | :--- | ---: |
| BĐS Loại 1 | 80% | STK cùng hệ thống | 100% |
| BĐS Loại 2 | 70% | STK khác hệ thống | 90% |
| BĐS Loại 3 | 60% | Giấy tờ có giá | 80% |
| BĐS Loại 4 | 55% | Phương tiện vận tải | 70% |
| **Hạn chế nhận TS** | **0%** | Máy móc thiết bị | 60% |
| | | Hàng hóa, Quyền tài sản | 50% |

Count only valid appraisals (6/12/24 months). Set usableCapacity to zero after expiry. Split
CollateralIds such as "1,5,12" by comma and compare exact tokens. LIKE '%1%' also matches 10 and 21.

Use the largest days overdue among unpaid installments. N1 <10, N2 10–90, N3 91–180, N4 181–360,
N5 >360. Compute max(LoanContracts.DebtGroup, live group) because stored values may lag. Daily
pg_cron only raises groups. See `references/debt-classification.md`.

## Credit lifecycle

Phê duyệt HMTD → Hợp đồng tín dụng (HĐTD) → Giấy nhận nợ (KUNN)

- Revolving working capital restores availability on repayment (available = granted − used).
  HĐTD lasts 12–24 months, KUNN 3–12 months. Collect monthly interest and principal at KUNN maturity.
  Expiry blocks new draws while outstanding KUNN continue on schedule. Closure sets available = 0
  without erasing debt. A database trigger blocks closure while a KUNN remains unsettled.
- Term loans combine HĐTD and KUNN for 60–360 months. Repayment does not replenish the limit.
  Support staged disbursement and principal grace, then equal principal installments.
- End schedules at maturity. Use reconcileScheduleRows on term changes to preserve repayment history.
- Aggregate limits by original HĐTD prefix with coalesce(nullif("LoanAmount",0), "ContractAmount", 0).
  Summing KUNN rows directly inflates the granted limit.

## Changing monetary logic

1. Read the relevant reference. Write a failing test including the principal invariant, implement and refactor.
2. Run npx vitest related <changed files> --run or npx vitest run --changed, then npm run build.
   Run npm test for shared types, configuration, core utilities, migrations or explicit requests.
3. Apply database changes through supabase/migrations/ on Supabase before deploying dependent code.
4. Verify actual exports, UI and database responses. Record progress in docs/progress/YYYY-MM.md
   following docs/progress/README.md. The old PROGRESS.md is read-only.
5. When business rules change, update the corresponding reference in the agent-kit source repo
   and commit it there within the authorized scope.
