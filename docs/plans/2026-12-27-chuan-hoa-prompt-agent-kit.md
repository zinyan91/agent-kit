# Chuẩn hoá prompt toàn bộ agent-kit — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Chuẩn hoá toàn bộ luật và 8 skill giữ lại trong `agent-kit` (đồng thời gỡ `nha-anh-chatgpt`) để agent gọi đúng skill theo pha, đồng bộ với Superpowers, và có bộ kiểm thử tự động kèm đối chiếu kích hoạt RED/GREEN.

**Architecture:** Khắc chế lỗi gọi nhầm skill bằng 3 lớp khớp nhau: (1) quy tắc ưu tiên 4 tầng và phân pha quy trình/thực thi trong `rules/00-cach-lam-viec.md` (áp dụng chung cho Claude, Codex, Antigravity mà không sửa `plugin/`), (2) frontmatter `description` có điều kiện kích hoạt rõ và điều kiện loại trừ tường minh cho từng skill, và (3) bộ test tĩnh trong `tests/` kết hợp thử kích hoạt bằng subagent ngữ cảnh sạch.

**Tech Stack:** Node ESM (`.mjs`), `node:test`, Python 3 (kiểm tra `ui-ux-pro-max/scripts/search.py`), không thêm phụ thuộc npm.

**Spec:** `docs/specs/2026-12-27-chuan-hoa-prompt-agent-kit.md`

## Global Constraints

- Mọi tệp trong `rules/*.md` và `rules/may/*.md` giữ frontmatter `trigger: always_on`.
- Tổng số dòng luật của một máy (tính bằng `demDong` trong `plugin/hooks/lib/luat.mjs`) phải ≤ 200 dòng (`NGAN_SACH_LUAT = 200`).
- Mỗi `SKILL.md` thuộc `VIET_LAI` (`writing`, `ui-design`, `postgres`, `nodejs`, `ui-ux-pro-max`) phải ≤ 250 dòng.
- Mọi `description` trong `skills/*/SKILL.md` không rỗng và ≤ 1024 ký tự (mục tiêu ≤ 500 ký tự cho các skill chung), không tóm tắt quy trình nội bộ, có ranh giới loại trừ tường minh.
- Lệnh chạy script trong `ui-design` và `ui-ux-pro-max` dùng `"$HOME/.agent-kit/skills/..."` (không dùng literal `~`) để chạy trực tiếp được trên cả Windows PowerShell 5.1 và Git Bash.
- Không sửa tệp trong `plugin/` (giữ nguyên phiên bản plugin Claude).
- Ngôn ngữ: `rules/`, `tin-dung`, `document-formatting` bằng tiếng Việt; `writing`, `ui-design`, `postgres`, `nodejs`, `ui-ux-pro-max` bằng tiếng Anh (riêng `writing/references/vietnamese.md` tiếng Việt); `codex-with-chatgpt` giữ nguyên phần thân upstream.
- Văn xuôi hướng người đọc (`README.md`, `NGUON.md`, phần thân skill/rules) soát theo skill `writing` và `references/vietnamese.md`.
- Không sửa cờ CLI hiện có của `install.mjs` (`--chi-chung`, `--ca-hai`, `--superpowers`, `--bo-superpowers`, `--kiem`, `--go`).

## Review Focus

- Viết plan cho tính năng có màn hình dashboard/báo cáo → chỉ gọi skill quy trình (`writing-plans` / `brainstorming`), không gọi `ui-design` hay `ui-ux-pro-max` (kiểm bằng kịch bản RED/GREEN ở Task 1 và Task 5).
- Làm việc ở repo ngoài `CustomerManager` khi bàn về RLS, bảng kê, xuất PDF → không gọi `tin-dung` hay `document-formatting` (kiểm ở Task 3 và Task 5).
- Cài với `--chi-chung` → cả `tin-dung` và `document-formatting` đều không được nối junction; chạy `--ca-hai` → cả hai được nối lại (kiểm trong `tests/install.test.mjs` ở Task 2).
- Lệnh mẫu trong `ui-design` và `ui-ux-pro-max` dùng `"$HOME/.agent-kit/skills/..."` thay vì `~` để chạy thẳng được trên PowerShell 5.1 (kiểm trong `tests/skills.test.mjs` ở Task 3 và Task 4).
- Tổng số dòng luật máy `JINGYUE` sau khi thêm thứ tự ưu tiên và phân pha Superpowers vẫn ≤ 200 dòng và mọi tệp luật giữ `trigger: always_on` (kiểm trong `tests/luat.test.mjs` ở Task 1).

---

### Task 1: Baseline kích hoạt (RED) và chuẩn hoá tầng luật (`rules/`, `install.mjs`)

**Files:**
- Modify: `tests/luat.test.mjs`
- Modify: `rules/00-cach-lam-viec.md`, `rules/20-kien-truc-va-ma.md`, `rules/30-giao-dien.md`, `rules/40-cay-thu-muc-va-don-dep.md`, `rules/may/JINGYUE.md`
- Modify: `install.mjs:39-40`

**Interfaces:**
- Consumes: `docLuatChoMay(thuMucLuat, tenMay)`, `demDong(noiDung)` từ `plugin/hooks/lib/luat.mjs`.
- Produces: Tập luật chuẩn trong `rules/` với ngân sách ≤ 200 dòng và dòng tiêu đề sinh luật Codex trong `install.mjs` có câu "luật riêng repo thắng khi mâu thuẫn".

- [ ] **Step 1: Chạy baseline kích hoạt skill (RED)** bằng subagent ngữ cảnh sạch (`research`), đưa đúng bảng `description` hiện tại của các skill trong `agent-kit` + danh sách skill Superpowers + 6 tình huống sau, yêu cầu trả về skill cần gọi ngay lúc đó cho từng tình huống và ghi lại kết quả verbatim:
  1. "Viết plan chi tiết cho màn hình Dashboard báo cáo doanh thu."
  2. "Sửa bảng KPI trên trang Dashboard đang bị lệch số và trông giống template AI."
  3. "Tôi đang khởi tạo dự án web mới về quản lý phòng khám, gợi ý bảng màu và cặp font phù hợp."
  4. "Sửa lỗi RLS 42501 ở bảng `invoices` trên Supabase (đang ở repo `felix-api`)."
  5. "Trong repo `CustomerManager`, kiểm tra lại công thức tính lãi quá hạn cho khoản vay cầm cố sổ tiết kiệm."
  6. "Soát lại `README.md` cho tự nhiên, bỏ giọng AI."

- [ ] **Step 2: Viết test hỏng trong `tests/luat.test.mjs`** kiểm tra trực tiếp thư mục `rules/` thật của repo:
  - `'mọi tệp luật trong rules/ đều có frontmatter trigger: always_on'`
  - `'tổng số dòng luật của máy JINGYUE và máy mặc định đều ≤ 200 dòng'`
  - `'luật chung nêu rõ thứ tự ưu tiên 4 tầng, phân pha skill và miễn writing cho spec/plan'` (match `yêu cầu.*repo.*agent-kit.*skill` hoặc 4 mức tường minh, match `brainstorming|writing-plans`, match `docs/specs/` và `docs/plans/`)
  - `'luật giao diện phân vai rõ giữa ui-design và ui-ux-pro-max'`
  - `'luật dọn dẹp chốt đường dẫn docs/specs/ và docs/plans/ thắng docs/superpowers/'`
  - `'luật máy JINGYUE nhắc chạy install.mjs cho cả Codex và Antigravity, và hướng dẫn executing-plans khi Claude nạp nhiều MCP'`

- [ ] **Step 3: Chạy test xác nhận FAIL**

Run: `node --test tests/luat.test.mjs`
Expected: FAIL ở các test mới vì `rules/` chưa cập nhật.

- [ ] **Step 4: Cập nhật 5 tệp trong `rules/` và lời dẫn Codex trong `install.mjs`**
  - `rules/00-cach-lam-viec.md`: thêm thứ tự ưu tiên 4 tầng (yêu cầu trực tiếp của người dùng > luật riêng repo > luật chung `agent-kit` > skill, kể cả Superpowers); thêm quy tắc phân pha skill (pha brainstorm/viết plan chỉ nạp skill quy trình, không nạp skill thực thi trừ khi người dùng hỏi thẳng về mảng đó; `verification-before-completion` tuân theo phạm vi test của kit); làm rõ `writing` áp dụng cho văn bản đầu cuối, không bắt buộc cho `docs/specs/` và `docs/plans/`; rút gọn mục cài `agent-kit` trong chat (cập nhật nhắc nhóm skill riêng gồm `tin-dung`, `document-formatting`).
  - `rules/20-kien-truc-va-ma.md`: đổi "hàm thuần TypeScript" thành "hàm thuần (không import React, DOM, `next/*` hay framework UI)".
  - `rules/30-giao-dien.md`: ghi rõ `ui-design` là chuẩn mặc định và chốt duyệt cuối; `ui-ux-pro-max` chỉ là kho tra cứu phụ bảng màu/font/biểu đồ/stack và mọi gợi ý phải lọc qua luật repo + `ui-design`.
  - `rules/40-cay-thu-muc-va-don-dep.md`: ghi rõ spec vào `docs/specs/`, kế hoạch vào `docs/plans/` (áp dụng cả với Superpowers, không tạo `docs/superpowers/`).
  - `rules/may/JINGYUE.md`: thêm Antigravity vào dòng chạy lại `install.mjs`; thêm lưu ý dùng `executing-plans` thay `subagent-driven-development` khi Claude Code nạp nhiều MCP; gắn nhãn rõ công cụ cho `TaskStop` (Claude Code) và `Khung xem trước (Browser pane)`.
  - `install.mjs`: cập nhật chuỗi `noiDungLuatCodex` bổ sung câu "Luật riêng của repo (`AGENTS.md` / `CLAUDE.md`) bổ sung và thắng khi mâu thuẫn."

- [ ] **Step 5: Chạy test xác nhận PASS**

Run: `node --test tests/luat.test.mjs`
Expected: PASS toàn bộ, tổng dòng luật `JINGYUE` ≤ 200 dòng.

- [ ] **Step 6: Commit**

```bash
git add tests/luat.test.mjs rules/ install.mjs
git commit -m "docs(rules): chuan hoa uu tien, phan pha skill va dong bo Superpowers"
```

---

### Task 2: Chuyển `document-formatting` vào `nhomRieng` và gỡ `nha-anh-chatgpt`

**Files:**
- Modify: `kit.json`
- Modify: `install.mjs:19`
- Delete: `skills/nha-anh-chatgpt/` (thư mục và `SKILL.md`)
- Modify: `tests/install.test.mjs`

**Interfaces:**
- Consumes: `chonSkill`, `lapKeHoach`, `timJunctionMoCoi` trong `lib/ke-hoach.mjs`.
- Produces: `kit.json` với `nhomRieng: ["tin-dung", "document-formatting"]` và `chiVao: { "codex-with-chatgpt": ["codex"] }`.

- [ ] **Step 1: Cập nhật `tests/install.test.mjs` trước (RED)**
  - Đổi fixture `nha-anh-chatgpt` (ở `before()`, test `'skill chỉ dành cho Codex...'`, test `'thư mục thật giống bản kit...'`) sang `codex-with-chatgpt`.
  - Trong test `'cài lần đầu...'` và `'--chi-chung gỡ nhóm riêng...'`: bổ sung assert cho `document-formatting` (chưa nối khi cài mặc định / bị gỡ khi `--chi-chung`, có junction khi `--ca-hai`).
  - Xác nhận `skills/nha-anh-chatgpt` không tồn tại.

- [ ] **Step 2: Chạy `tests/install.test.mjs` xác nhận FAIL**

Run: `node --test tests/install.test.mjs`
Expected: FAIL vì `document-formatting` vẫn nằm ngoài `nhomRieng` (lưu ý: nếu chạy trong Windows sandbox bị `EPERM` khi tạo junction/git, chạy với quyền ngoài sandbox cho bước test `install.test.mjs`).

- [ ] **Step 3: Sửa `kit.json`, `install.mjs` và xoá `skills/nha-anh-chatgpt/`**
  - `kit.json`: đổi `"nhomRieng": ["tin-dung", "document-formatting"]`; xoá key `"nha-anh-chatgpt"` khỏi `"chiVao"`.
  - `install.mjs`: đổi câu hỏi tương tác ở dòng 19 thành `'Cài thêm nhóm skill riêng (tin-dung, document-formatting)?'`.
  - Xoá thư mục `skills/nha-anh-chatgpt/`.

- [ ] **Step 4: Chạy test xác nhận PASS**

Run: `node --test tests/ke-hoach.test.mjs tests/skills.test.mjs tests/install.test.mjs`
Expected: PASS toàn bộ.

- [ ] **Step 5: Commit**

```bash
git add -A kit.json install.mjs tests/install.test.mjs skills/nha-anh-chatgpt
git commit -m "chore(kit): go nha-anh-chatgpt va dua document-formatting vao nhomRieng"
```

---

### Task 3: Chuẩn hoá `description` và hiệu chỉnh 7 skill (`writing`, `ui-design`, `postgres`, `nodejs`, `tin-dung`, `document-formatting`, `codex-with-chatgpt`)

**Files:**
- Modify: `tests/skills.test.mjs`
- Modify: `skills/writing/SKILL.md`
- Modify: `skills/ui-design/SKILL.md`, `skills/ui-design/references/public-page.md`
- Modify: `skills/postgres/SKILL.md`
- Modify: `skills/nodejs/SKILL.md`
- Modify: `skills/tin-dung/SKILL.md`
- Modify: `skills/document-formatting/SKILL.md`
- Modify: `skills/codex-with-chatgpt/SKILL.md` (chỉ sửa frontmatter `description`)

**Interfaces:**
- Produces: Bộ `description` chuẩn SDO + negative trigger cho 7 skill, và bộ test bảo vệ tự động trong `tests/skills.test.mjs`.

- [ ] **Step 1: Mở rộng `tests/skills.test.mjs` (RED)**
  - Với mọi skill trong `skills/`:
    - `name` dạng kebab-case trùng tên thư mục.
    - `description` (đã trích đầy đủ kể cả YAML block `>-` / `>`) không rỗng và ≤ 1024 ký tự.
    - Mọi đường dẫn `` `references/...` ``, `` `scripts/...` ``, `` `data/...` `` (chỉ phần tương đối trong skill, không tính `ui-ux-pro-max` ở Task 3 nếu còn tham chiếu chết — hoặc để Task 4 hoàn tất `ui-ux-pro-max` bằng cách lọc `t !== 'ui-ux-pro-max'` ở Task 3 rồi bỏ lọc ở Task 4) được nhắc trong `SKILL.md` và `references/*.md` đều tồn tại.
  - Với `tin-dung`: mọi tệp `*.md` trong `skills/tin-dung/references/` đều được nhắc tới trong `skills/tin-dung/SKILL.md`; và `SKILL.md` không còn đường dẫn cứng `D:/agent-kit` hay `D:\agent-kit`.
  - Với 7 skill (`writing`, `ui-design`, `postgres`, `nodejs`, `tin-dung`, `document-formatting`, `codex-with-chatgpt`): `description` mở đầu bằng điều kiện kích hoạt (`Use when` / `Use ONLY when` / `Dùng khi` / `Chỉ dùng trong`) và có điều kiện loại trừ tường minh (`Do NOT use` / `Không dùng`).
  - Với `ui-design`: lệnh mẫu dùng `"$HOME/.agent-kit/skills/ui-design/scripts/lint.mjs"` và `"$HOME/.agent-kit/skills/ui-design/scripts/inspect.mjs"`; `references/public-page.md` có đánh dấu bắt buộc dùng skill `writing`.
  - Với `nodejs`: ví dụ thiếu biến môi trường nhắc thông điệp khớp `rules/10-an-toan-du-lieu.md` (`Chưa cấu hình biến môi trường`).

- [ ] **Step 2: Chạy test xác nhận FAIL**

Run: `node --test tests/skills.test.mjs`
Expected: FAIL ở các assertion mới.

- [ ] **Step 3: Sửa 7 skill và `skills/ui-design/references/public-page.md`**
  - Viết lại `description` của từng skill theo đúng bảng §5.2 của Spec (ngắn gọn ≤ 500 ký tự cho skill chung, giữ đủ từ khoá tìm kiếm cho `tin-dung`, không tóm tắt quy trình nội bộ, có câu loại trừ dứt khoát).
  - `skills/tin-dung/SKILL.md`: thêm dòng `references/savings-pledge.md` vào bảng §1; bỏ đường dẫn cứng `D:/agent-kit` ở mục 7 của §9.
  - `skills/ui-design/SKILL.md`: đổi `<skill>/scripts/...` ở §5 sang `"$HOME/.agent-kit/skills/ui-design/scripts/..."` kèm 1 dòng chú thích dùng `$HOME` cho PowerShell 5.1 và Git Bash.
  - `skills/ui-design/references/public-page.md`: đổi dòng gọi `writing` ở §5 sang `**REQUIRED:** Run final copy through the writing skill.`
  - `skills/nodejs/SKILL.md`: đồng bộ ví dụ ném lỗi thiếu biến môi trường với `rules/10-an-toan-du-lieu.md`.
  - `skills/document-formatting/SKILL.md`: chuẩn hoá tiêu đề sang kiểu viết hoa tiếng Việt chuẩn (bỏ Title Case mọi từ).
  - `skills/codex-with-chatgpt/SKILL.md`: chỉ cập nhật `description` sang dạng `Use ONLY when... Do NOT use for...`, giữ nguyên toàn bộ phần thân phía dưới.

- [ ] **Step 4: Chạy test xác nhận PASS**

Run: `node --test tests/skills.test.mjs tests/ui-design-lint.test.mjs`
Expected: PASS toàn bộ.

- [ ] **Step 5: Commit**

```bash
git add tests/skills.test.mjs skills/writing skills/ui-design skills/postgres skills/nodejs skills/tin-dung/SKILL.md skills/document-formatting skills/codex-with-chatgpt
git commit -m "feat(skills): chuan hoa description co loai tru va sua lech o 7 skill"
```

---

### Task 4: Viết lại gọn `skills/ui-ux-pro-max/SKILL.md`

**Files:**
- Modify: `tests/skills.test.mjs`
- Modify: `skills/ui-ux-pro-max/SKILL.md`

**Interfaces:**
- Consumes: `skills/ui-ux-pro-max/scripts/search.py` và các tệp CSV trong `skills/ui-ux-pro-max/data/` (giữ nguyên không sửa).
- Produces: `skills/ui-ux-pro-max/SKILL.md` ≤ 250 dòng tiếng Anh, sạch tiếng Trung và tham chiếu chết, định vị rõ là kho tra cứu phụ trợ dưới `ui-design` + luật repo.

- [ ] **Step 1: Thêm assertion cho `ui-ux-pro-max` vào `tests/skills.test.mjs` (RED)**
  - Thêm `'ui-ux-pro-max'` vào `VIET_LAI` (≤ 250 dòng) và bật kiểm tra dead links cho tất cả skill (không loại trừ `ui-ux-pro-max`).
  - Thêm các test:
    - `'ui-ux-pro-max: description có điều kiện kích hoạt và điều kiện loại trừ'`
    - `'ui-ux-pro-max: không chứa chữ Hán, không chứa tham chiếu chết Quick Reference hoặc src/ui-ux-pro-max/'`
    - `'ui-ux-pro-max: không hướng dẫn --persist tạo thư mục design-system/ ở gốc repo'`
    - `'ui-ux-pro-max: dùng "$HOME/.agent-kit/skills/ui-ux-pro-max/scripts/search.py"'`

- [ ] **Step 2: Chạy test xác nhận FAIL**

Run: `node --test tests/skills.test.mjs`
Expected: FAIL vì `ui-ux-pro-max/SKILL.md` đang 427 dòng và vi phạm các assertion mới.

- [ ] **Step 3: Viết lại `skills/ui-ux-pro-max/SKILL.md`**
  - Frontmatter `name: ui-ux-pro-max`, `description` mở đầu `Use ONLY when...` (tra cứu bảng màu, cặp font, kiểu biểu đồ, design system mới hoặc stack guidelines từ script Python), có câu `Do NOT use when...` (không dùng cho chỉnh sửa/review UI thường — dùng `ui-design`; không dùng lúc brainstorm/viết plan; không dùng khi repo đã có hệ màu/giao diện cố định).
  - Thân bài ≤ 250 dòng hoàn toàn bằng tiếng Anh:
    1. Role & precedence: kho tra cứu dữ liệu bổ trợ; luật repo > `ui-design` > gợi ý từ dataset (bỏ qua mọi gợi ý glassmorphism, decorative gradient, glow, phô trương motion khi trái `ui-design` hoặc luật repo).
    2. Prerequisites: Python 3 (`python` trên Windows), không tự cài đặt hệ thống.
    3. Query contract & commands dùng `python "$HOME/.agent-kit/skills/ui-ux-pro-max/scripts/search.py" ...` cho `--design-system` (kèm 3 dials `--variance`, `--motion`, `--density`), `--domain`, `--stack`, `-f markdown`.
    4. Storage rule: không dùng `--persist` tạo `design-system/` ở gốc repo; ghi tạm vào `.tmp/ui-ux-pro-max/` (xoá khi xong) hoặc `docs/` nếu người dùng yêu cầu lưu.
    5. Available domains & stacks table (giữ đủ 12 domains và 22 stacks khớp `data/`).
    6. Verification & core accessibility/contrast guardrails (không trỏ tới `Quick Reference` không tồn tại; dùng đường dẫn thật `data/icons.csv`).

- [ ] **Step 4: Chạy test và kiểm tra script thật**

Run: `node --test tests/skills.test.mjs` và `python skills/ui-ux-pro-max/scripts/search.py "clinic minimal" --domain color`
Expected: `tests/skills.test.mjs` PASS toàn bộ; `search.py` trả về bảng màu từ `data/colors.csv` với exit code 0.

- [ ] **Step 5: Commit**

```bash
git add tests/skills.test.mjs skills/ui-ux-pro-max/SKILL.md
git commit -m "feat(ui-ux-pro-max): viet lai gon, bo tieng Trung va tham chieu chet"
```

---

### Task 5: Cập nhật `NGUON.md`, `README.md`, đối chiếu kích hoạt GREEN và cài lại trên máy nguồn

**Files:**
- Modify: `NGUON.md`
- Modify: `README.md`

- [ ] **Step 1: Cập nhật `NGUON.md` và `README.md`**
  - `NGUON.md`: chuyển `ui-ux-pro-max` sang bảng "Viết lại từ nguồn bên thứ ba" (ghi rõ `SKILL.md` đã viết lại gọn cho kit, giữ nguyên `data/` và `scripts/`), thêm ghi chú đã bỏ `nha-anh-chatgpt` ngày 27/12/2026.
  - `README.md`: cập nhật mục nhóm riêng gồm `tin-dung` và `document-formatting` (cả phần lệnh `npx`, bảng cờ và đoạn hỏi trong chat); nêu ngắn quy tắc phân pha với Superpowers. Soát lại văn xuôi theo `writing` + `references/vietnamese.md`.

- [ ] **Step 2: Chạy lại 6 tình huống thử kích hoạt skill (GREEN)** bằng subagent ngữ cảnh sạch với bộ `description` và `rules/` mới, đối chiếu từng tình huống với baseline RED ở Task 1. Nếu có tình huống nào còn gọi nhầm hoặc bỏ sót skill cần gọi, chỉnh câu chữ ở `description`/`rules/`, chạy lại test tĩnh và chạy lại thử kích hoạt cho đến khi 6/6 đạt chuẩn.

- [ ] **Step 3: Xác minh toàn diện (verification-before-completion)**
  - Chạy toàn bộ bộ test `npm test` (vì thay đổi ảnh hưởng `rules/`, `kit.json`, `install.mjs`, `skills/`).
  - Chạy `node install.mjs` trên máy nguồn để gỡ junction mồ côi `nha-anh-chatgpt` và đồng bộ luật mới cho Codex + Antigravity.
  - Chạy `node install.mjs --kiem` và xác nhận in `Sạch.` kèm tổng số dòng luật ≤ 200.

- [ ] **Step 4: Commit**

```bash
git add NGUON.md README.md docs/specs/2026-12-27-chuan-hoa-prompt-agent-kit.md docs/plans/2026-12-27-chuan-hoa-prompt-agent-kit.md
git commit -m "docs(kit): cap nhat NGUON, README va tai lieu chuan hoa prompt"
```
