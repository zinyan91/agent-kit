---
name: document-formatting
description: >-
  Use ONLY when creating or editing CustomerManager A4 HTML templates, PDF printouts,
  itemized statements or Excel accounting formats under Nghị định 30/2020/NĐ-CP and Thông tư 133/2016/TT-BTC.
  Do NOT use outside CustomerManager, for specs, plans, interest calculations, KPI reconciliation or file conversion alone.
---

# CustomerManager print and accounting formats

Preserve approved figures and formulas. Check page breaks, table headers, negative numbers, zeros
and blanks in the rendered output. Choose one tool for the target format. Reuse the existing
export for layout review.

---

## 1. Portrait A4 HTML/CSS template

```html
<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="utf-8">
  <title></title>
  <style>
    @page {
      size: A4 portrait;
      margin: 12mm 15mm 12mm 15mm;
    }
    @media print {
      @page {
        size: A4 portrait;
        margin: 12mm 15mm 12mm 15mm;
      }
      html, body {
        margin: 0 !important;
        padding: 0 !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
    }
    body {
      font-family: "Times New Roman", Times, serif;
      font-size: 8.5pt;
      color: #000;
      margin: 0;
      padding: 0;
      line-height: 1.25;
      background: #fff;
    }
    /* Two-column header */
    .header-grid {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: 12px;
    }
    .header-left {
      font-size: 9pt;
      line-height: 1.35;
      width: 58%;
    }
    .header-right {
      text-align: right;
      font-size: 8.5pt;
      line-height: 1.35;
      width: 42%;
    }
    /* Document title */
    .doc-title {
      text-align: center;
      margin: 10px 0 14px 0;
    }
    .doc-title h1 {
      font-size: 13pt;
      font-weight: bold;
      text-transform: uppercase;
      margin: 0;
    }
    .doc-title .sub-title {
      font-size: 9pt;
      font-style: italic;
      margin-top: 3px;
    }
    /* Data table */
    table.data-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 8pt;
      table-layout: fixed;
    }
    table.data-table th, table.data-table td {
      border: 1px solid #000;
      padding: 3.5px 4px;
      vertical-align: middle;
    }
    table.data-table th {
      background: #f1f5f9;
      font-weight: bold;
      text-align: center;
    }
    /* Keep signatures together */
    .sig-container {
      margin-top: 20px;
      page-break-inside: avoid;
    }
    .sig-date {
      text-align: right;
      font-style: italic;
      font-size: 9pt;
      margin-bottom: 8px;
      padding-right: 20px;
    }
    .sig-grid {
      display: flex;
      justify-content: space-between;
      text-align: center;
    }
    .sig-box {
      width: 31%;
      font-size: 9pt;
    }
    .sig-space {
      height: 60px;
    }
  </style>
</head>
<body>
  ...
</body>
</html>
```

---

## 2. Table totals (TỔNG CỘNG)

Place the total in `<tfoot>` or the final `<tr>` of `<tbody>`.

```html
<tr style="font-weight: bold; background: #e2e8f0;">
  <td colspan="4" style="text-align: right; padding-right: 8px;">TỔNG CỘNG:</td>
  <td style="text-align: right; padding-right: 6px; font-variant-numeric: tabular-nums;">
    12.300.000.000 đ
  </td>
</tr>
```

- Avoid floating divs and separate tables for the total.
- Align the total exactly with the amount column above.

---

## 3. Pagination without blank pages

For multi-page lists such as Bảng kê vật dụng or Bảng kê mua bán, estimate capacity as follows.
- First page with heading and details usually fits 28–32 rows.
- Subsequent pages fit 38–44 rows.
- For parallel columns on one page,
  - Allow 26–30 rows per column.
  - If fewer than five rows remain, try fitting them on earlier pages to avoid a signature-only page.

---

## 4. Accounting number formats

```typescript
export function formatAccountingVnd(val: number): string {
  if (val === 0) return '-';
  if (val < 0) return `(${Math.abs(val).toLocaleString('vi-VN')})`;
  return val.toLocaleString('vi-VN');
}
```

- Excel `numFmt`: `'#,##0;(#,##0);"-"'`
- In HTML, apply `font-variant-numeric: tabular-nums;` to amount columns for equal digit widths and vertical alignment.
