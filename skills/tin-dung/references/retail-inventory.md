# Kho hàng, bảng kê mua bán, hóa đơn bán lẻ & dự toán vật dụng

Phân hệ **phụ trợ** (không thuộc lõi tín dụng) phục vụ hồ sơ vay có yếu tố hàng hóa: chứng minh tồn kho, dựng chứng từ mua/bán, dự toán vật dụng. Tài liệu này **audit thuần từ code** (CONVENTIONS.md chưa có mảng này). Nguồn sự thật là code trong `src/lib/`.

## Mục lục

- [1. Bức tranh tổng thể & lưu trữ](#1-bức-tranh-tổng-thể--lưu-trữ)
- [2. Quản lý kho hàng `inventory.ts`](#2-quản-lý-kho-hàng-inventoryts)
- [3. Bảng kê mua bán `statement.ts`](#3-bảng-kê-mua-bán-statementts)
- [4. Hóa đơn bán lẻ `statement.ts`](#4-hóa-đơn-bán-lẻ-statementts)
- [5. Dự toán vật dụng (shopping checklist) `shoppingChecklist.ts`](#5-dự-toán-vật-dụng-shopping-checklist-shoppingchecklistts)
- [6. Catalog sản phẩm bán `saleCatalogStore.ts`](#6-catalog-sản-phẩm-bán-salecatalogstorets)
- [7. Lưu trữ Supabase + fallback `inventoryDb.ts` / `statementDb.ts`](#7-lưu-trữ-supabase--fallback-inventorydbts--statementdbts)
- [8. Công thức chung & làm tròn](#8-công-thức-chung--làm-tròn)
- [9. Công nợ phải thu/phải trả trong Hàng tồn kho `debt.ts` / `inventoryDebtDb.ts`](#9-công-nợ-phải-thuphải-trả-trong-hàng-tồn-kho-debtts--inventorydebtdbts)
- [10. Bảng Hàng tồn kho: sắp xếp, sửa trong ô, lưu đè mẫu, xuất Excel và in](#10-bảng-hàng-tồn-kho-sắp-xếp-sửa-trong-ô-lưu-đè-mẫu-xuất-excel-và-in)
- [11. Chứng từ bảng kê, hóa đơn và đề nghị thanh toán (11–12/11/2026)](#11-chứng-từ-bảng-kê-hóa-đơn-và-đề-nghị-thanh-toán-1112112026)

---

## 1. Bức tranh tổng thể & lưu trữ

Năm mảng, mỗi mảng một tệp logic thuần trong `src/lib/`:

| Mảng | Màn (ScreenId / path) | Logic thuần | Data access |
| :--- | :--- | :--- | :--- |
| Kho hàng | `inventory` `/tools/inventory` | `inventory.ts` | `inventoryDb.ts` |
| Bảng kê mua bán | `purchase-statement` `/tools/purchase-statement` | `statement.ts` | `statementDb.ts` |
| Hóa đơn bán lẻ | `retail-invoice` `/tools/retail-invoice` | `statement.ts` | `statementDb.ts` |
| Dự toán vật dụng | `shopping-checklist` `/tools/shopping-checklist` | `shoppingChecklist.ts` | (localStorage trong component) |
| Catalog sản phẩm bán | (dùng trong soạn biểu mẫu `documents`) | `saleCatalogStore.ts` | localStorage + Supabase |
| Công nợ phải thu/phải trả (trong màn Kho hàng) | `inventory` (tab phụ) | `debt.ts` | `inventoryDebtDb.ts` (chỉ Supabase, xem §9) |

**Mẫu lưu trữ chung:** logic tính toán tách khỏi lưu trữ. Data access theo mẫu **localStorage-first + đồng bộ Supabase nền (non-blocking)**: đọc thử Supabase, lỗi/timeout thì rơi xuống localStorage; ghi thì cập nhật localStorage rồi upsert Supabase trong background, nuốt lỗi mạng (chỉ `console.warn`). Nhờ vậy công cụ vẫn chạy khi mất kết nối/ chưa có bảng. **Ngoại lệ** từ 09/11/2026: công nợ phải thu/phải trả (§9) và lệnh "lưu đè mẫu ngành hàng" (§10) ghi thẳng Supabase và **hiện lỗi**, không nuốt.

---

## 2. Quản lý kho hàng `inventory.ts`

### Kiểu dữ liệu

`InventoryItem`: `id`, `code`, `name`, `unit`, `unitPrice`, `beginningQty` (tồn đầu), `importQty` (nhập), `exportQty` (xuất). `ComputedInventoryItem` bổ sung `beginningValue`, `importValue`, `exportValue`, `endingQty` (tồn cuối), `endingValue`.

### Công thức một dòng — `computeItemRow(item)`

Kẹp mọi số về **không âm** trước khi tính (`Math.max(0, …)`), rồi:

| Đại lượng | Công thức |
| :--- | :--- |
| `beginningValue` | `beginningQty × unitPrice` |
| `importValue` | `importQty × unitPrice` |
| `exportValue` | `exportQty × unitPrice` |
| `endingQty` (tồn cuối) | `beginningQty + importQty − exportQty` |
| `endingValue` | `endingQty × unitPrice` |

**Toàn kho dùng một đơn giá `unitPrice`** cho cả đầu kỳ, nhập, xuất, cuối kỳ (không phân biệt giá nhập/giá xuất). `endingQty` **có thể âm** nếu xuất > (đầu + nhập) — chỉ `endingQty` không bị kẹp; khi đó `endingValue` cũng âm.

### Tổng hợp — `computeInventorySummary(items)`

Cộng dồn từng dòng đã `computeItemRow` thành `InventorySummary`: `totalItems` = số dòng, cùng tổng của 8 đại lượng số lượng/giá trị. Cộng thuần, không làm tròn.

### Nhập nhanh — `parseInventoryText(text)`

Dán từ Excel/CSV: tách dòng, mỗi dòng tách theo **tab** (nếu có) hoặc **dấu phẩy**. Bỏ dòng tiêu đề (chứa "mã" ở cột 0 hoặc "tên" ở cột 1). Cột: `[0]` code, `[1]` name, `[2]` unit (mặc định `Cái`), `[3]` tồn đầu, nhập = `cols[5] ?? cols[4]`, xuất = `cols[7] ?? cols[5]`, đơn giá = **cột cuối cùng**. Số qua `parseDecimalNumber` (từ `utils.ts`). Mỗi dòng cấp id qua `nextItemId()` (`inv_<timestamp>_<seq>`, biến đếm module).

---

## 3. Bảng kê mua bán `statement.ts`

Dựng **BẢNG KÊ MUA BÁN HÀNG HÓA DỊCH VỤ** (chứng từ mua vào của khách/hộ kinh doanh).

### Thông tin bên bán/mua — `StatementSellerInfo`

`sellerName`, `sellerAddress`, `sellerBankAcc`, `sellerIdCard`, `buyerName`, `buyerIdCard`, `statementDateStr`; tùy chọn `paymentMethod: 'transfer' | 'cash'`, `bankAccNo`, `bankName`, `bankOwner`, `bankBranch`, `customStkText`.

`getComputedBankAccText(info)` dựng chuỗi thông tin thanh toán, ưu tiên giảm dần:
1. `customStkText` nếu có (ghi đè thủ công).
2. Nếu `paymentMethod === 'cash'`: trả `"CCCD: <sellerIdCard>"` nếu có số CCCD, ngược lại `"Tiền mặt"`.
3. Nếu có `bankAccNo` hoặc `bankName`: ghép `"STK: <acc> - Ngân hàng <bank> CN <branch>"` (đã bỏ phần `- (Chủ TK: <owner>)`).
4. Cuối cùng: `sellerBankAcc` hoặc `"STK: ....."`.

### Dòng hàng & tính tiền

`StatementItem`: `id`, `dateStr`, `itemName`, `unit`, `qty`, `unitPrice`, `note?`. `computeStatementItem` kẹp `qty`/`unitPrice` về ≥ 0 rồi **`amount = qty × unitPrice`**. `computeStatementSummary` → `StatementSummary` = `{ totalItems, totalQty, totalAmount }` (cộng dồn `amount` từng dòng, **không** làm tròn giữa chừng).

`StatementTemplate` (`id`, `name`, `sellerInfo` partial, `items` không id) cho lưu mẫu tái dùng. Id sinh qua `nextStatementId()` (`stmt_<ts>_<seq>`).

---

## 4. Hóa đơn bán lẻ `statement.ts`

Dựng **HÓA ĐƠN BÁN LẺ** (chứng từ bán ra).

- `RetailInvoiceHeader`: `buyerName`, `buyerAddress`, `shopName`, `invoiceDateStr`.
- `RetailInvoiceItem`: `id`, `itemName`, `unit`, `qty`, `unitPrice`. `computeRetailInvoiceItem` kẹp ≥ 0, **`amount = qty × unitPrice`**.
- `computeRetailInvoiceSummary` → `{ totalItems, totalQty, totalAmount }`.
- `RetailInvoiceTemplate` cho mẫu; id sinh qua `nextInvoiceId()` (`inv_ret_<ts>_<seq>`).

> `nextStatementId`/`nextInvoiceId` **dùng chung một biến đếm `seqId`** trong module — id không đụng nhau nhờ tiền tố khác nhau.

Công thức hóa đơn bán lẻ **giống hệt** bảng kê (qty × đơn giá, tổng cộng dồn). Khác nhau ở phần metadata: hóa đơn có `shopName`, và ở lớp lưu trữ có `discount`/`note`/`paymentMethod` (xem §7). **Chiết khấu (`discount`) không có trong hàm tính của `statement.ts`** — `computeRetailInvoiceSummary` chỉ tính tổng thô; trừ chiết khấu (nếu áp dụng) do component/lớp lưu trữ xử lý.

---

## 5. Dự toán vật dụng (shopping checklist) `shoppingChecklist.ts`

Dự toán mua sắm nội thất/vật dụng theo **cây ba tầng: Tầng (Floor) → Phòng (Room) → Vật dụng (Item)**.

### Kiểu dữ liệu

- `ShoppingItem`: `id`, `name`, `unit`, `quantity`, `unitPrice`, `note?`.
- `ShoppingRoom`: `id`, `name`, `items[]`.
- `ShoppingFloor`: `id`, `name`, `rooms[]`.
- `ShoppingPreset`: `id`, `name`, `description?`, `floors[]`, `createdAt`, `updatedAt`.
- `CatalogItem` (danh mục tra vật dụng): `id`, `code`, `name`, `category`, `unit`, `defaultPrice`, `note?`.

### Công thức cộng dồn theo cây

| Hàm | Công thức |
| :--- | :--- |
| `computeItemAmount(item)` | `(quantity ?? 0) × (unitPrice ?? 0)` |
| `computeRoomTotal(room)` | tổng `computeItemAmount` các item |
| `computeFloorTotal(floor)` | tổng `computeRoomTotal` các phòng |
| `computePresetTotal(preset)` | tổng `computeFloorTotal` các tầng |
| `countPresetItems(preset)` | đếm số item toàn cây |

Không kẹp âm, không làm tròn (cộng thuần theo cây).

### Dữ liệu mẫu & làm sạch

- `sanitizePreset(raw)`: chuẩn hóa dữ liệu bất kỳ về `ShoppingPreset` hợp lệ — cấp id thiếu (`floor_<i>`, `room_<..>`, `item_<..>`), tên mặc định ("Tầng i", "Phòng i"), `unit` mặc định `"Bộ/Cái"`; ép `quantity`/`unitPrice` về số (parse chuỗi, `NaN → 0`). Dữ liệu hỏng trả `DEFAULT_PRESET`.
- `DEFAULT_CATALOG_ITEMS`: 92 vật dụng mẫu (mã `VT-002…VT-093`) theo nhóm (Phòng khách, Bếp & Phòng ăn, Phòng ngủ, Phòng thờ, Sân thượng & Cây cảnh, Khác) kèm `defaultPrice`.
- `DEFAULT_PRESET`: mẫu "Nhà Phố 4 Tầng" (4 tầng, các phòng khách/bếp/ngủ/thờ/sân thượng) với quantity + unitPrice sẵn.

Màn này lưu preset ở **localStorage trong component** (không có tệp `*Db.ts` riêng).

---

## 6. Catalog sản phẩm bán `saleCatalogStore.ts`

Bộ **danh mục hàng hóa mẫu theo ngành** để chèn nhanh dòng hàng khi soạn biểu mẫu (`SaleItem` từ `components/documents/DocumentForm`: `id`, `name`, `unit`, `quantity`, `price`).

- `SaleCatalogProfile`: `id`, `name`, `category`, `isBuiltin?`, `items: SaleItem[]`.
- `BUILTIN_SALE_CATALOGS`: 5 hồ sơ dựng sẵn — Spa & Mỹ phẩm, Xưởng gỗ & Nội thất, Tạp hóa & Siêu thị mini, Vật liệu xây dựng & Sắt thép, Nông sản & Thức ăn chăn nuôi (mỗi hồ sơ 7–13 mặt hàng có `quantity`/`price`).

### Lưu trữ (localStorage + Supabase)

- Khóa localStorage `CUSTOMER_MANAGER_SALE_CATALOGS_V1`. `loadSaleCatalogs()` đọc localStorage; lần đầu (chưa có) thì ghi builtin làm hạt giống và trả builtin; dữ liệu hỏng → builtin.
- `saveSaleCatalog(profile)`: upsert theo `id` (thay nếu trùng, chèn đầu nếu mới), ghi localStorage, rồi `saveSaleCatalogToCloud` nền.
- `deleteSaleCatalog(id)`, `resetSaleCatalogs()` (đưa về builtin).
- Cloud (bảng `SaleCatalogProfiles`, cột `Id/Name/Category/IsBuiltin/Items/CreatedAt/UpdatedAt`): `fetchSaleCatalogsFromCloud` hợp nhất builtin → local → cloud (cloud đè), ghi lại localStorage; `saveSaleCatalogToCloud` (upsert), `deleteSaleCatalogFromCloud`. Mọi lỗi cloud nuốt bằng `console.warn`, fallback local.

`saleCatalogStore.ts` chỉ lưu/đồng bộ danh mục — **không** có hàm tính tổng riêng (tính tiền do màn soạn biểu mẫu đảm nhận).

---

## 7. Lưu trữ Supabase + fallback `inventoryDb.ts` / `statementDb.ts`

### `inventoryDb.ts` — bảng `InventoryItems`

- `fetchInventoryItemsDb(categoryName?)`: đọc theo trang qua `allPages()` (lọc `CategoryName` nếu truyền), **không còn timeout 2,5 giây**; ánh xạ cột PascalCase sang `InventoryItem`; lưu cache localStorage theo khóa có phạm vi tài khoản (`scopedCacheKey('customer_manager_inventory_db')`, chỉ khi không lọc theo `categoryName`). Khi có `categoryName` mà đọc lỗi thì ném lỗi lên (không rơi về cache chung); khi không lọc mà lỗi thì đọc cache localStorage rồi rơi về `[]`.
- `saveInventoryItemDb(item, categoryName = 'HTK Lúa Gạo')` và `deleteInventoryItemDb(itemId)`: cập nhật cache theo tài khoản, đồng bộ Supabase và trả `InventorySyncResult { syncedToServer, error? }` để lớp gọi báo lỗi đồng bộ. `saveAllInventoryItemsDb(items, categoryName)` upsert cả mảng và ném lỗi khi thất bại.
- **`categoryName` mặc định `'HTK Lúa Gạo'`** (kho mặc định là hàng tồn kho lúa gạo).

### `statementDb.ts` — bảng `PurchaseStatements` & `RetailInvoices`

- `SavedPurchaseStatement`: `id`, `sellerInfo`, `items`, `statementDate`, `createdAt?`.
- `SavedRetailInvoice`: `id`, `invoiceNo`, `invoiceDate`, `headerInfo`, `items`, `discount?`, `note?`, `paymentMethod?`, `createdAt?` — lớp lưu trữ **có thêm** `discount`/`note`/`paymentMethod` mà `RetailInvoice*` trong `statement.ts` không mang.
- Fetch sắp theo `CreatedAt` giảm dần; cache localStorage theo phạm vi tài khoản (`scopedCacheKey`).
- Migration `20261224093000_p1_security_and_data_integrity.sql` đã bổ sung 6 cột còn thiếu cho `PurchaseStatements` (`BuyerAddress`, `BankAccNo`, `BankName`, `BankBranch`, `BankOwner`, `CustomStkText`) và cột `ShopName` cho `RetailInvoices`. Bảng kê mặc định `paymentMethod` `'transfer'`, hóa đơn mặc định `'cash'`.

---

## 8. Công thức chung & làm tròn

**Công thức lõi thống nhất toàn phân hệ:**

```
thành tiền một dòng = số lượng × đơn giá
tổng      = Σ (số lượng × đơn giá) các dòng   (cộng dồn thuần)
tồn cuối  = tồn đầu + nhập − xuất             (chỉ riêng kho hàng)
```

**Về làm tròn — quan trọng:**

- Các hàm `compute*` trong `inventory.ts`, `statement.ts`, `shoppingChecklist.ts` **không làm tròn**: nhân và cộng ở dạng số thực JavaScript, giữ nguyên phần lẻ nếu có.
- Làm tròn chỉ xảy ra ở **lớp nhập/hiển thị tiền** (xem `formatSettings.ts`): `parseMoneyWith` làm tròn về số nguyên (`Math.round`), `formatMoneyWith` hiển thị **0 chữ số thập phân**. Vì đơn giá vật dụng/hàng hóa thường là số nguyên đồng, tích số cũng nguyên nên khác biệt thực tế gần như không có; nhưng nếu nhập đơn giá lẻ thì tổng thô vẫn giữ phần lẻ cho tới khi định dạng.
- Kẹp không âm (`Math.max(0, …)`) áp cho `inventory.computeItemRow` và cả hai `compute*Item` của `statement.ts`; **không** áp cho `shoppingChecklist` (dựa vào `sanitizePreset` chuẩn hóa trước). `endingQty` của kho **không** kẹp nên có thể âm.
- **Chiết khấu hóa đơn bán lẻ** (`discount`) nằm ở lớp lưu trữ `statementDb.ts`, không có trong hàm tính `statement.ts` — nếu cần "tổng sau chiết khấu" phải trừ ở tầng component.

---

## 9. Công nợ phải thu/phải trả trong Hàng tồn kho `debt.ts` / `inventoryDebtDb.ts`

Màn Kho hàng có ba bảng: Tồn kho, Công nợ phải thu (khách hàng), Công nợ phải trả (nhà cung cấp). Hai bảng công nợ dùng chung kiểu `ReceivableItem` (`id`, `code`, `name`, `beginningDebit`, `beginningCredit`, `occurredDebit`, `occurredCredit`) và một component (`DebtLedgerTab` / `DebtLedgerTable`).

**Công thức một dòng** (`computeReceivableItemRow`, kẹp bốn số về ≥ 0 trước):

```
net          = (đầu kỳ Nợ − đầu kỳ Có) + (phát sinh Nợ − phát sinh Có)
cuối kỳ Nợ   = net > 0 ? net : 0
cuối kỳ Có   = net < 0 ? |net| : 0
```

`computeReceivableSummary` cộng từng cột; `netReceivableBalance = Σ cuối Nợ − Σ cuối Có`. `parseReceivableText` nhận dán từ Excel/CSV (tab, hoặc `,`/`;`): cột `[0]` mã, `[1]` tên, `[2..5]` đầu Nợ, đầu Có, phát sinh Nợ, phát sinh Có; bỏ dòng tiêu đề có "mã", "tên" hoặc "tài khoản". Id `debt_<ts>_<seq>`.

**Lưu CSDL** (từ 09/11/2026; trước đó chỉ nằm trong bộ nhớ, tải lại là mất và luôn hiện dữ liệu mẫu cứng — mẫu `SAMPLE_RECEIVABLES` đã bỏ):

- Bảng `InventoryDebtItems` (migration `80_inventory_debt_items.sql`): `Id` text PK, `Kind` `'receivable' | 'payable'` (CHECK), `CategoryName` (gom theo ngành hàng như `InventoryItems`), `Code`, `Name`, bốn cột số `numeric` CHECK ≥ 0, `CreatedAt`, `UpdatedAt`. Index `(CategoryName, Kind, CreatedAt)`.
- Quyền: `GRANT SELECT, INSERT, UPDATE, DELETE` cho `authenticated`, `service_role` (từ 30/10/2026 bảng mới không tự được GRANT); RLS tách bốn lệnh cho `authenticated` (`true`) và chính sách RESTRICTIVE `mod_inventory` (`has_module('inventory')`).
- `inventoryDebtDb.ts`: `fetchInventoryDebtsDb(categoryName)` đọc theo trang 1000 dòng, sắp `CreatedAt` giảm dần rồi `Id`, tách hai loại bằng `splitDebtRows`; `saveInventoryDebtDb` upsert một dòng (ghi `UpdatedAt`); `deleteInventoryDebtDb`. **Không có cache localStorage**: lỗi đọc ném `Error` (màn hiện `ErrorState` kèm nguyên thông điệp và nút thử lại), lỗi ghi báo bằng thông báo. Thêm, sửa ô, xoá đều ghi ngay (`useInventoryDebts`).

---

## 10. Bảng Hàng tồn kho: sắp xếp, sửa trong ô, lưu đè mẫu, xuất Excel và in

Áp cho cả ba bảng (tồn kho, phải thu, phải trả), từ 09/11/2026.

- **Sắp xếp theo cột** (`tableSort.ts`): bấm tiêu đề cột xoay vòng tăng → giảm → bỏ (`nextSortState`). `sortRows` so số theo giá trị, chữ bằng `Intl.Collator('vi', { numeric: true, sensitivity: 'base' })` (đúng thứ tự tiếng Việt, mã có số so theo số), bằng nhau giữ thứ tự gốc. Khoá cột và hàm đọc ở `inventoryLedgerSort.ts` (`INVENTORY_SORT_ACCESSORS`, `DEBT_SORT_ACCESSORS`; tồn cuối, thành tiền, số dư cuối kỳ tính qua `computeItemRow` / `computeReceivableItemRow`). Kiểu sắp xếp của từng bảng lưu localStorage khoá `customer_manager_inventory_sorts_v1` (`useInventoryLedgerSorts`; `parseSortState` bỏ dữ liệu hỏng). Thứ tự hàng **không** lưu xuống CSDL (`InventoryItems` không có cột thứ tự).
- **Excel, bản in và lưu đè mẫu đi theo thứ tự đang hiển thị** (`sortedItems`, `sortedReceivables`, `sortedPayables` trong `useInventoryController`).
- **Sửa trực tiếp trong ô** (`InlineEditCell`): lưu khi rời ô hoặc Enter, Esc huỷ; không cho để trống mã và tên; cột tính (tồn cuối, thành tiền, số dư cuối kỳ) chỉ hiển thị. Các hộp thoại sửa dòng cũ đã xoá.
- **Lưu đè bảng vào mẫu ngành hàng** (`overwriteInventoryTemplateItems` trong `templateStore.ts`): thay toàn bộ `items` của mẫu đang chọn, ghi localStorage rồi **chờ** upsert `InventoryCategoryTemplates`; lỗi thì ném ra để màn hiện nguyên văn (khác các hàm cloud khác của `templateStore` vốn nuốt lỗi). Có hỏi xác nhận trước.
- **Xuất Excel** (`inventoryLedgerExport.ts`, tách từ `inventoryExport.ts`): "Xuất Excel bảng này" (`buildInventoryLedgerTabXlsx`) hoặc "Xuất Excel cả 3 bảng" (`buildInventoryLedgerWorkbookXlsx`, ba sheet `HÀNG TỒN KHO`, `CÔNG NỢ PHẢI THU`, `CÔNG NỢ PHẢI TRẢ`). Ô tính là **công thức kèm giá trị tính sẵn**: giá trị = SL × đơn giá (`E*D`, `G*D`, `I*D`), tồn cuối `E+G−I`, thành tiền cuối `K*D`; công nợ cuối Nợ `MAX(0,C−D+E−F)`, cuối Có `MAX(0,D−C+F−E)`; dòng TỔNG CỘNG **cuối bảng** bằng `SUM`. Có cột Đơn giá; định dạng `#,##0;(#,##0);"-"`.
- **In / Xuất PDF bảng này** (`buildInventoryLedgerDocHtml`): một bảng mỗi lần; tồn kho A4 **ngang**, công nợ A4 **dọc**, lề `12mm 15mm`; `thead { display: table-header-group }` lặp tiêu đề mỗi trang, `tr { page-break-inside: avoid }`, `table-layout: fixed`, Times New Roman đen trắng, khối chữ ký `page-break-inside: avoid`. Bản cũ nối hai bảng bằng `page-break-before` nên nhảy trang.

---

## 11. Chứng từ bảng kê, hóa đơn và đề nghị thanh toán (11–12/11/2026)

**Xuất Excel Bảng kê / Hóa đơn bán lẻ** (`inventoryExport.ts`, dùng chung cho Hồ sơ chứng từ → Bảng kê và trang Bảng kê thu mua):

- `xlsxWriter` mặc định kẻ viền mọi ô có style, chỉ tắt khi ghi `border: false`. Các ô **ngoài bảng** (quốc hiệu, tiêu đề, dòng bên bán/bên mua, dòng ngày, chữ ký) của `buildPurchaseStatementXlsx` và `buildRetailInvoiceXlsx` nay ghi `border: false`. Không đổi mặc định của `xlsxWriter` vì báo cáo khác dựa vào nó. Đường lưới mờ của Excel vẫn hiện trên màn hình (không in ra).
- Bảng kê, bên bán **chuyển khoản** (`paymentMethod !== 'cash'`, tức mặc định): dòng dưới "Bên bán hàng" là "Thông tin chuyển khoản: …" (chuỗi `getComputedBankAccText`) thay cho "Địa chỉ"; trong bảng gộp hai cột Địa chỉ + STK thành một cột "Thông tin chuyển khoản" có ngắt dòng. Tiền mặt giữ Địa chỉ + Hình thức thanh toán. Bản in HTML đổi tương tự.
- Năm không còn ghi cứng 2024: "Tp. HCM, ngày ….. tháng …... năm 20…", ô ngày trống "…../…../20…".

**Soạn chứng từ trong bộ hồ sơ** (`components/documents/dossier/CommonInfoForm.tsx`, `lib/documents/paymentStages.ts`):

- **Đề nghị thanh toán (Bảng kê)** (`payment_request_bang_ke`) có khối "Các đợt thanh toán" như đề nghị thanh toán mua bán/thi công (trước bị ẩn vì `!isBangKe`, văn bản luôn in "Thanh toán một lần"). Bảng kê (`bang_ke`) vẫn không có khối này.
- Thêm đợt (`newStage`): Đợt 1 mặc định "Đã thanh toán" (`paid`), đợt kế "Đề nghị thanh toán" (`current`), sau đó "Chờ thanh toán sau" (`future`).
- **Số tiền giải ngân** (`DossierCommon.disbursementAmount`, ở HĐ mua bán và các đề nghị thanh toán) — `stagesWithDisbursement`: có số giải ngân > 0 thì Đợt 1 = tổng giá trị − giải ngân (`firstStageAmount`), trạng thái đã thanh toán, chỉ đọc; chỉ có một đợt sau thì đợt đó = đúng số giải ngân (chưa có thì tự thêm "Đợt 2", `current`); nhiều đợt thì giữ số người dùng chia. HĐ mua bán in "Lần 1" theo số này.
- Ô **Đơn giá** của bảng hàng là ô tiền có phân cách (`formatMoneyInput` / `parseMoneyInput`), vẫn lưu số (trước là `type="number"`).
- Hình thức thanh toán nằm trong nhóm **Bên B**: tiền mặt hiện CCCD (số, ngày cấp, nơi cấp); chuyển khoản ẩn CCCD, hiện Số tài khoản, Ngân hàng, Chi nhánh. Bỏ ô "Chủ tài khoản": văn bản lấy tên Bên B (`bank.owner` đổi theo tên Bên B).
- HĐ mua bán Điều 4: số ngày giao hàng = ngày kết thúc − ngày ký (`deliveryDays`), thiếu hoặc ngược ngày thì để ".....", không còn cố định 30 ngày.
- Menu bộ hồ sơ kiểu Google Drive (`DossierTreeRail`): mở vào bộ hiện tại, nút "Bộ hồ sơ" quay ra danh sách bộ; `TreeRail`, `dossierTree`, `treeNodes` dùng chung cũ đã xoá.
