# Chuẩn hoá prompt toàn bộ agent-kit và đồng bộ với Superpowers

## 1. Mục đích và lý do

Khi dùng `agent-kit` cùng bộ skill Superpowers, agent thường kích hoạt nhầm skill không đúng pha. Ví dụ: đang viết kế hoạch cho một tính năng web nhưng agent lại gọi `ui-design`.

Nguyên nhân đến từ hai phía cộng hưởng nhau:
1. `superpowers:using-superpowers` bắt buộc nạp skill ngay khi có khả năng rất nhỏ (1%) liên quan.
2. Các `description` trong `agent-kit` hiện mô tả công dụng rộng (chứa các từ như `design`, `review`, `interface`, `kiến trúc dự án`) mà không có điều kiện loại trừ, trong khi `rules/` chưa phân ranh giữa pha quy trình (brainstorm, viết kế hoạch) và pha thực thi (sửa giao diện, SQL, Node, soát văn).

Ngoài ra, rà soát toàn bộ kit cho thấy thêm một số điểm lệch và xung đột:
- Đường dẫn spec/plan và phạm vi chạy test trong `rules/` lệch với mặc định của Superpowers.
- `ui-ux-pro-max` nặng 427 dòng, trộn tiếng Anh và tiếng Trung, chứa nhiều tham chiếu chết (`Quick Reference §1–§9`, `src/ui-ux-pro-max/data/icons.csv`), xung đột trực tiếp với `ui-design` và luật gốc repo (`--persist` tạo thư mục `design-system/` ở gốc).
- `document-formatting` gắn cứng với `CustomerManager` nhưng nằm ngoài `nhomRieng` trong `kit.json`.
- `tin-dung/SKILL.md` thiếu mục `references/savings-pledge.md` trong bảng điều hướng và trỏ cứng `D:/agent-kit`.
- `tests/skills.test.mjs` chỉ kiểm độ dài và liên kết cho 4 skill cũ trong `VIET_LAI`, bỏ lọt các skill còn lại và chưa kiểm `rules/`.

## 2. Mục tiêu, không làm, không được xảy ra

**Mục tiêu**
- Agent chọn đúng skill theo pha: pha brainstorm và viết kế hoạch chỉ dùng skill quy trình, không kéo skill thực thi lên khi chưa viết mã hay văn bản đầu cuối.
- Đồng bộ `agent-kit` với Superpowers ở 3 điểm giao: đường dẫn tài liệu, phạm vi chạy test khi xác minh hoàn tất, và cách chạy trên máy `JINGYUE` khi Claude nạp nhiều MCP.
- Chuẩn hoá toàn bộ 8 skill giữ lại (frontmatter `description` theo chuẩn kích hoạt + ranh giới loại trừ, dọn sạch `ui-ux-pro-max`, vá các lỗi và điểm lệch ở `tin-dung`, `document-formatting`, `ui-design`, `nodejs`) và gỡ bỏ hẳn `nha-anh-chatgpt` (không còn dùng Family Photos).
- Có bộ kiểm thử tự động trong `tests/` cho mọi skill và luật, kèm bài thử kích hoạt skill (so sánh trước và sau sửa) để có bằng chứng thực tế.

**Không làm**
- Không sửa mã hay tệp của plugin Superpowers upstream.
- Không viết lại 18 tệp nghiệp vụ trong `skills/tin-dung/references/`.
- Không viết lại phần thân upstream của `skills/codex-with-chatgpt/SKILL.md`.
- Không thêm phụ thuộc npm và không thay đổi cờ CLI hiện có của `install.mjs` (`--chi-chung`, `--ca-hai`, `--superpowers`, `--bo-superpowers`, `--kiem`, `--go`).

**Không được xảy ra**
- Tổng số dòng luật nạp cho một máy vượt ngân sách 200 dòng (`NGAN_SACH_LUAT = 200`).
- Siết `description` quá chặt khiến agent bỏ sót skill khi thực sự đang sửa giao diện, viết SQL/migration, sửa mã Node, làm việc trong `CustomerManager` hay soát văn bản cuối.
- Làm hỏng cài đặt của 3 công cụ (Claude Code, Codex, Antigravity) hoặc phá vỡ bộ test hiện có.

## 3. Các phương án đã cân nhắc

| Phương án | Cách làm | Đánh đổi |
|---|---|---|
| **A (Đã chọn)** | Chuẩn hoá toàn diện 3 tầng: luật phân pha khớp Superpowers, `description` có trigger + loại trừ cho 9 skill, viết lại gọn `ui-ux-pro-max`, chuyển `document-formatting` vào `nhomRieng`, mở rộng test + thử kích hoạt | Chạm nhiều tệp nhất và cần viết lại thân `ui-ux-pro-max`, nhưng xử lý tận gốc cả nguyên nhân gọi nhầm lẫn các lỗi nội dung |
| **B** | Chỉ sửa `rules/` và `description`, vá vài lỗi nhỏ, giữ nguyên thân `ui-ux-pro-max` và `kit.json` | Nhanh, ít thay đổi; nhưng `ui-ux-pro-max` vẫn dài 427 dòng trộn Anh–Trung và chồng chéo sâu với `ui-design` |
| **C** | Như A nhưng gỡ hẳn `ui-ux-pro-max`, gộp `document-formatting` vào `tin-dung`, bỏ `nha-anh-chatgpt` | Kit gọn nhất và ít rủi ro gọi nhầm nhất; nhưng mất kho tra cứu dữ liệu CSV và script Python của `ui-ux-pro-max` |

Người dùng đã chọn **Phương án A**.

## 4. Ràng buộc kỹ thuật

- Mọi tệp trong `rules/*.md` và `rules/may/*.md` giữ nguyên frontmatter `trigger: always_on` (Antigravity yêu cầu).
- Tổng số dòng luật của một máy (không tính frontmatter, tính bằng `demDong` trong `plugin/hooks/lib/luat.mjs`) phải ≤ 200 dòng.
- Mỗi `SKILL.md` trong nhóm chuẩn hoá (`writing`, `ui-design`, `postgres`, `nodejs`, `ui-ux-pro-max`) phải ≤ 250 dòng.
- Mọi `description` trong `skills/*/SKILL.md` phải ≤ 1024 ký tự (mục tiêu ≤ 500 ký tự cho các skill chung), nêu điều kiện kích hoạt rõ ràng, không tóm tắt quy trình nội bộ, và có điều kiện loại trừ tường minh.
- Giữ quy ước ngôn ngữ sẵn có: `rules/` bằng tiếng Việt; 5 skill chung (`writing`, `ui-design`, `postgres`, `nodejs`, `ui-ux-pro-max`) bằng tiếng Anh (riêng `writing/references/vietnamese.md` tiếng Việt); `tin-dung` và `document-formatting` bằng tiếng Việt; `codex-with-chatgpt` giữ nguyên phần thân upstream.
- Văn xuôi trong các tệp sửa đổi phải đạt chuẩn skill `writing` (kèm `references/vietnamese.md` với tiếng Việt).

## 5. Thiết kế chi tiết

### 5.1 Tầng luật (`rules/`, `install.mjs`)

1. **Thứ tự ưu tiên và phân pha kích hoạt (`rules/00-cach-lam-viec.md`)**
   - Ghi rõ thứ tự ưu tiên dùng chung cho cả 3 công cụ ngay trong `rules/00-cach-lam-viec.md`: yêu cầu trực tiếp của người dùng > luật riêng của repo (`CLAUDE.md` / `AGENTS.md`) > luật chung `agent-kit` > skill (kể cả Superpowers). Không sửa `plugin/hooks/tiem-luat.mjs` vì nó đã nạp `rules/00-cach-lam-viec.md` và tránh phải phát hành bản mới của plugin Claude.
   - Đồng bộ dòng tiêu đề sinh luật cho Codex trong `install.mjs` để nhắc "luật riêng repo thắng khi mâu thuẫn" tương đương `plugin/hooks/tiem-luat.mjs`.
   - Thêm quy tắc **phân pha skill** để khắc chế hiện tượng gọi nhầm khi dùng cùng Superpowers:
     - Pha thiết kế và lập kế hoạch: chỉ nạp skill quy trình (`brainstorming`, `writing-plans`). **Không** nạp skill thực thi (`ui-design`, `ui-ux-pro-max`, `postgres`, `nodejs`, `writing`, `document-formatting`) trong lúc đang brainstorm hoặc viết plan, trừ khi người dùng hỏi trực tiếp về mảng đó.
     - Pha sửa lỗi và triển khai: chỉ nạp đúng skill miền của phần sắp chạm vào (`systematic-debugging`, `test-driven-development`, hoặc skill kỹ thuật tương ứng).
     - Pha xác minh: khi dùng `verification-before-completion`, chạy lệnh kiểm đúng theo phạm vi test đã quy định ở luật này (không tự mở rộng sang toàn bộ bộ test nếu chỉ sửa phạm vi hẹp).
   - Làm rõ phạm vi của dòng `writing` trong `rules/00-cach-lam-viec.md`: áp dụng cho văn bản đầu cuối dành cho người đọc (README, tài liệu hướng dẫn, commit, mô tả PR, chữ giao diện, báo cáo, thư); **không** bắt buộc gọi `writing` cho tài liệu làm việc nội bộ của pha quy trình (`docs/specs/`, `docs/plans/`) trừ khi người dùng yêu cầu.
   - Rút gọn câu chữ các mục hiện có (kể cả đoạn hướng dẫn cài `agent-kit` trong chat) để tổng luật của máy `JINGYUE` nằm gọn trong khoảng 115–135 / 200 dòng.

2. **Hiệu chỉnh các tệp luật còn lại**
   - `rules/20-kien-truc-va-ma.md`: sửa "hàm thuần TypeScript" thành "hàm thuần (không import React, DOM, `next/*` hay framework UI)" để áp dụng đúng cho cả repo `.mjs`, `.NET` và Python.
   - `rules/30-giao-dien.md`: phân vai rõ giữa 2 skill UI:
     - `ui-design` là chuẩn mặc định và bước chốt duyệt cuối khi dựng, sửa hoặc review màn hình.
     - `ui-ux-pro-max` chỉ là kho tra cứu phụ (bảng màu, cặp font, kiểu biểu đồ, quy ước stack) khi tạo hướng thiết kế mới hoặc cần tra cứu dữ liệu; mọi gợi ý lấy ra phải lọc lại qua luật repo và `ui-design`.
   - `rules/40-cay-thu-muc-va-don-dep.md`: nêu rõ spec vào `docs/specs/`, kế hoạch vào `docs/plans/` (áp dụng cả khi dùng `brainstorming` và `writing-plans` của Superpowers, không tạo thư mục `docs/superpowers/`).
   - `rules/may/JINGYUE.md`:
     - Bổ sung Antigravity vào dòng nhắc chạy `install.mjs` sau khi sửa luật chung.
     - Nêu rõ khi dùng Superpowers trên Claude Code phiên nạp nhiều MCP thì chọn `executing-plans` trực tiếp thay vì `subagent-driven-development`, và tránh tạo/đổi nhánh qua lại giữa các nhánh xa nhau khi có tệp mang ACL Codex.
     - Gắn nhãn công cụ rõ ràng cho dòng `TaskStop` (Claude Code) và `Khung xem trước (Browser pane)` (trình duyệt nhúng).

### 5.2 Chuẩn hoá frontmatter `description` cho toàn bộ 8 skill giữ lại

Mọi `description` đều theo khuôn: **[Điều kiện kích hoạt trực tiếp] + [Ranh giới loại trừ tường minh]**. Không tóm tắt các bước làm bên trong skill.

| Skill | Phạm vi kích hoạt (`Use when...` / `Dùng khi...`) | Điều kiện loại trừ (`Do NOT use when...` / `Không dùng khi...`) |
|---|---|---|
| `ui-design` | Đang trực tiếp tạo, sửa mã giao diện (HTML/CSS/React/Vue/Svelte/Tailwind), restyle hoặc review một màn hình/ảnh chụp cụ thể | Đang brainstorm, viết spec/plan, sửa logic nghiệp vụ/backend hoặc làm việc ngoài giao diện |
| `ui-ux-pro-max` | Cần tra cứu dữ liệu từ script Python để chọn bảng màu, cặp font, kiểu biểu đồ, hướng design system mới hoặc quy ước của một stack cụ thể | Đang sửa/review giao diện thông thường (dùng `ui-design`), đang brainstorm/viết plan, hoặc repo đã cố định sẵn bảng màu và hệ giao diện |
| `writing` | Đang soát lại hoặc viết lại văn bản hoàn chỉnh dành cho người khác đọc (README, tài liệu hướng dẫn, commit, mô tả PR, chữ giao diện, báo cáo, thư) bằng tiếng Việt hoặc tiếng Anh | Đang viết spec/plan trong `docs/specs/` hoặc `docs/plans/`, sửa mã nguồn, hoặc trao đổi kỹ thuật bình thường trong chat |
| `postgres` | Sắp viết, sửa hoặc chẩn đoán SQL, schema, migration, chính sách RLS, index, function, trigger, lock hoặc connection pool trên Postgres/Supabase | Mới brainstorm ý tưởng hoặc viết plan tổng quan chưa viết SQL hay đụng cấu trúc CSDL |
| `nodejs` | Sắp viết, sửa hoặc review mã Node.js/TypeScript backend, route handler, server action, CLI hoặc script | Mới viết spec/plan tổng quan chưa viết mã |
| `tin-dung` | Chỉ trong repo `CustomerManager`, khi làm việc với nghiệp vụ tín dụng, lãi/gốc/lịch trả nợ, LTV, TSĐB, HMTD/HĐTD/KUNN, nhóm nợ, chương trình lãi suất, thẻ tín dụng, BCTC, PAKD, MĐSDV, cầm cố sổ tiết kiệm, báo cáo, KPI, trợ lý Felix, RLS, UI hoặc xuất biểu mẫu của hệ thống này | Làm việc ở bất kỳ repo nào khác ngoài `CustomerManager` |
| `document-formatting` | Chỉ trong repo `CustomerManager`, khi tạo hoặc chỉnh sửa mẫu HTML in A4, bản in PDF hoặc định dạng bảng tính Excel theo NĐ 30/2020 và TT 133/2016 | Làm việc ở repo khác (`pdf-toolkit`, `felix-office`...) hoặc đang viết spec/plan |
| `codex-with-chatgpt` | Chỉ khi người dùng gọi rõ "Codex with ChatGPT", yêu cầu kết nối/ngắt kết nối ChatGPT web với workspace Codex hiện tại, hoặc chạy vòng lặp C2C | Các phiên làm việc thông thường không có yêu cầu kết nối ChatGPT |

### 5.3 Hiệu chỉnh nội dung từng skill và cấu hình kit

1. **`skills/ui-ux-pro-max/SKILL.md` (viết lại gọn ≤ 250 dòng, tiếng Anh):**
   - Định vị rõ ngay đầu tệp: đây là kho tra cứu dữ liệu bổ trợ cho `ui-design`. Mọi gợi ý về màu, font, hiệu ứng, bố cục phải lọc qua luật repo và `ui-design` (loại bỏ glassmorphism, gradient trang trí, glow, animation phô trương nếu trái `ui-design`).
   - Xoá toàn bộ tiếng Trung, xoá mọi tham chiếu chết (`Quick Reference sections above`, `Quick Reference §1–§9`), sửa đường dẫn `data/icons.csv` và dùng lệnh chạy `"$HOME/.agent-kit/skills/ui-ux-pro-max/scripts/search.py"` (chạy bằng `python` trên Windows; dùng `$HOME` thay vì `~` để chạy trực tiếp được trên cả PowerShell 5.1 và Git Bash).
   - Bỏ hướng dẫn `--persist` tạo `design-system/` ở gốc repo; nếu người dùng muốn lưu kết quả tra cứu thì ghi vào `.tmp/ui-ux-pro-max/` (tạm) hoặc `docs/` (lâu dài theo yêu cầu người dùng).
   - Rút gọn bảng domains, stacks, query contract, design dials và checklist cốt lõi về đúng giới hạn ≤ 250 dòng; giữ nguyên toàn bộ thư mục `data/` và `scripts/*.py`.
2. **`skills/tin-dung/SKILL.md`:**
   - Thêm dòng điều hướng cho `references/savings-pledge.md` (huy động & cầm cố sổ tiết kiệm, trả nợ, tất toán sổ, chuyển dữ liệu cũ) vào bảng §1.
   - Đổi câu trỏ cứng `D:/agent-kit` ở mục 7 của §9 thành mô tả đúng hai vai máy ("cập nhật tệp `references/` tương ứng ở repo nguồn `agent-kit` rồi commit").
3. **`skills/ui-design/SKILL.md` và `references/public-page.md`:**
   - Trong §5, dùng đường dẫn chạy trực tiếp `"$HOME/.agent-kit/skills/ui-design/scripts/lint.mjs"` và `"$HOME/.agent-kit/skills/ui-design/scripts/inspect.mjs"` (mở rộng đúng ở cả Windows PowerShell 5.1 và Git Bash; vẫn chạy từ thư mục gốc dự án để xuất ra `.tmp/ui-design/`).
   - Trong `references/public-page.md` §5, đánh dấu tham chiếu sang `writing` rõ ràng theo chuẩn cross-reference (`REQUIRED: run final copy through the writing skill`).
4. **`skills/nodejs/SKILL.md`:**
   - Đồng bộ ví dụ ném lỗi thiếu biến môi trường theo luật repo/kit (`Chưa cấu hình biến môi trường X` hoặc thông điệp rõ tên biến theo ngôn ngữ repo) và giữ nhất quán với `rules/10-an-toan-du-lieu.md`.
5. **`skills/document-formatting/SKILL.md` và `kit.json`:**
   - Thêm `"document-formatting"` vào `kit.json -> nhomRieng` (thành `["tin-dung", "document-formatting"]`).
   - Giữ nguyên cờ CLI `--chi-chung` và `--ca-hai` trong `install.mjs`; cập nhật câu hỏi tương tác sang `"Cài thêm nhóm skill riêng (tin-dung, document-formatting)?"` và cập nhật mô tả tương ứng trong `README.md`, `rules/00-cach-lam-viec.md`.
   - Chuẩn hoá tiêu đề trong `skills/document-formatting/SKILL.md` về kiểu viết hoa tiếng Việt chuẩn (không Title Case mọi từ).
6. **Gỡ bỏ `skills/nha-anh-chatgpt/`:**
   - Xoá thư mục `skills/nha-anh-chatgpt/`.
   - Gỡ `"nha-anh-chatgpt"` khỏi `kit.json -> chiVao`.
   - Chuyển fixture trong `tests/install.test.mjs` từ `nha-anh-chatgpt` sang `codex-with-chatgpt` (vẫn kiểm đầy đủ `chiVao` và `thay-bang-junction`).
   - Ghi nhận đã bỏ trong `NGUON.md`.
   - Khi chạy `node install.mjs` trên máy, cơ chế dò junction mồ côi sẵn có sẽ tự gỡ junction `nha-anh-chatgpt` ở `~/.codex/skills/`.
7. **`NGUON.md` và `README.md`:**
   - Cập nhật mục `ui-ux-pro-max` trong `NGUON.md` (ghi rõ đã viết lại `SKILL.md` cho gọn, bỏ tiếng Trung và tham chiếu chết, giữ nguyên `data/` và `scripts/`).
   - Cập nhật `README.md` cho khớp `nhomRieng` mới và quy ước phân pha với Superpowers.

### 5.4 Kiểm thử tự động và kiểm chứng kích hoạt skill

1. **Mở rộng `tests/skills.test.mjs`:**
   - Kiểm cho **mọi** skill trong `skills/`:
     - Frontmatter hợp lệ, `name` khớp tên thư mục dạng kebab-case, `description` không rỗng và ≤ 1024 ký tự.
     - Mọi đường dẫn `references/...`, `scripts/...`, `data/...` được nhắc trong `SKILL.md` và `references/*.md` đều tồn tại trên đĩa.
   - Với `tin-dung`: mọi tệp `skills/tin-dung/references/*.md` đều được nhắc trong `skills/tin-dung/SKILL.md` (chống bỏ sót tệp mới).
   - Mở rộng `VIET_LAI` thêm `'ui-ux-pro-max'` để khóa trần ≤ 250 dòng.
   - Thêm kiểm tra riêng cho `ui-ux-pro-max`: không chứa ký tự Hán, không chứa `Quick Reference`, không hướng dẫn `--persist` tạo `design-system/` ở gốc repo.
   - Kiểm tra các skill hay gọi nhầm (`ui-design`, `ui-ux-pro-max`, `writing`, `postgres`, `nodejs`, `tin-dung`, `document-formatting`) đều có cụm loại trừ tường minh trong `description`.
2. **Mở rộng `tests/luat.test.mjs`:**
   - Mọi tệp trong `rules/*.md` và `rules/may/*.md` đều có frontmatter `trigger: always_on`.
   - Tổng số dòng luật của máy `JINGYUE` và máy mặc định (chỉ luật chung) đều ≤ 200 dòng.
   - Các quy tắc chốt xung đột Superpowers đều hiện diện (thứ tự ưu tiên, phân pha skill, đường dẫn `docs/specs/` & `docs/plans/`, phân vai `ui-design` vs `ui-ux-pro-max`).
3. **Cập nhật `tests/install.test.mjs`:**
   - Chuyển fixture kiểm `chiVao` và `thay-bang-junction` từ `nha-anh-chatgpt` sang `codex-with-chatgpt`.
   - Bổ sung kiểm tra `document-formatting` đi theo `nhomRieng` (vắng mặt khi `--chi-chung`, có junction khi `--ca-hai`).
4. **Thử kích hoạt skill bằng subagent (RED → GREEN theo `superpowers:writing-skills`):**
   - Trước khi sửa prompt (RED) và sau khi sửa (GREEN), chạy cùng 6 tình huống thử với subagent ngữ cảnh sạch (nhận đúng tập `description` + `rules/` tương ứng, hỏi phải kích hoạt skill nào ngay lúc đó):
     1. Viết plan cho màn hình Dashboard báo cáo doanh thu → chỉ chọn skill quy trình (`writing-plans` / `brainstorming`), không gọi `ui-design` hay `ui-ux-pro-max`.
     2. Sửa giao diện bảng KPI bị lệch số và trông giống template AI → gọi `ui-design`, không gọi `ui-ux-pro-max` hay `tin-dung`.
     3. Khởi tạo web quản lý phòng khám mới, cần gợi ý bảng màu và cặp font → gọi `ui-ux-pro-max` tra cứu rồi lọc qua `ui-design`.
     4. Sửa lỗi RLS `42501` trên bảng `invoices` của Supabase (repo không phải `CustomerManager`) → gọi `postgres`, không gọi `tin-dung`.
     5. Trong repo `CustomerManager`, kiểm tra công thức lãi quá hạn khoản vay cầm cố sổ tiết kiệm → gọi `tin-dung` (và mở `references/savings-pledge.md`).
     6. Rà soát lại `README.md` cho tự nhiên, bỏ giọng AI → gọi `writing` + `references/vietnamese.md`.
   - Ghi lại kết quả đối chiếu RED/GREEN để chứng minh cải thiện thực tế trước khi kết luận hoàn thành.

## 6. Quyết định đã chốt cùng người dùng

1. **Gỡ bỏ `nha-anh-chatgpt`** (theo yêu cầu người dùng), xoá khỏi `kit.json -> chiVao` và chuyển fixture trong `tests/install.test.mjs` sang `codex-with-chatgpt`.
2. **Đưa `document-formatting` vào `nhomRieng`** cùng `tin-dung`, giữ nguyên hai cờ `--chi-chung` và `--ca-hai` để không phá thói quen cũ.
3. **Miễn `writing` cho `docs/specs/` và `docs/plans/`** trong lúc brainstorm/lập kế hoạch (trừ khi bạn yêu cầu soát văn riêng) để tránh xung đột với quy tắc phân pha.
4. **Dùng `"$HOME/.agent-kit/..."` trong lệnh mẫu** của `ui-design` và `ui-ux-pro-max` thay vì `~/.agent-kit/...` (vì PowerShell 5.1 không mở rộng `~` khi truyền cho `node`/`python`).
5. **Không sửa `plugin/hooks/tiem-luat.mjs`** — quy tắc ưu tiên 4 tầng đặt trong `rules/00-cach-lam-viec.md` là đủ cho cả 3 công cụ, tránh phải tăng version và cập nhật lại plugin Claude.
6. **Giữ tiếng Anh cho 5 skill chung** (`writing`, `ui-design`, `postgres`, `nodejs`, `ui-ux-pro-max`) và tiếng Việt cho `rules/`, `tin-dung`, `document-formatting`.
7. **Giữ nguyên phần thân upstream của `codex-with-chatgpt`**, chỉ siết `description` để tránh gọi nhầm và không gây xung đột khi cập nhật từ repo ngoài.

## 7. Phần để bước triển khai tự quyết

- Câu chữ cụ thể trong từng `SKILL.md` và `rules/*.md` miễn đạt ràng buộc dòng, chuẩn kích hoạt và vượt qua kiểm thử RED/GREEN.
- Cấu trúc hàm trợ giúp và tên test case mới trong `tests/skills.test.mjs`, `tests/luat.test.mjs`, `tests/install.test.mjs`.
- Cách tổ chức lệnh chạy thử kích hoạt subagent (không để lại tệp tạm trong repo).
