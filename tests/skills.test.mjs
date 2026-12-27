import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SKILLS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'skills');
const VIET_LAI = ['writing', 'ui-design', 'postgres', 'nodejs', 'ui-ux-pro-max'];
const THAY_THE = {
  writing: ['humanizer'],
  'ui-design': ['frontend-design', 'design-taste-frontend'],
  postgres: ['postgres-best-practices', 'pdf-processing-pro'],
  nodejs: ['nodejs-best-practices'],
};
const CO_LOAI_TRU = ['writing', 'ui-design', 'ui-ux-pro-max', 'postgres', 'nodejs', 'tin-dung', 'document-formatting', 'codex-with-chatgpt'];
const MAX_DONG = 250;
const MAX_DESC = 1024;

const tatCa = fs.readdirSync(SKILLS, { withFileTypes: true }).filter((m) => m.isDirectory()).map((m) => m.name);
const boBom = (s) => (s.charCodeAt(0) === 0xfeff ? s.slice(1) : s);
const doc = (ten) => boBom(fs.readFileSync(path.join(SKILLS, ten, 'SKILL.md'), 'utf8')).replace(/\r\n/g, '\n');
const frontmatter = (md) => md.match(/^---\n([\s\S]*?)\n---\n/)?.[1];

function layDescription(fm) {
  const dong = fm.split('\n');
  const idx = dong.findIndex((d) => /^description:/.test(d));
  if (idx === -1) return '';
  const sau = dong[idx].replace(/^description:\s*/, '').trim();
  if (sau && sau !== '>' && sau !== '>-' && sau !== '|' && sau !== '|-') {
    return sau.replace(/^["']|["']$/g, '').trim();
  }
  const manh = [];
  for (let i = idx + 1; i < dong.length; i += 1) {
    if (/^\s+/.test(dong[i])) manh.push(dong[i].trim());
    else if (dong[i].trim() === '') continue;
    else break;
  }
  return manh.join(' ').trim();
}

for (const ten of tatCa) {
  test(`${ten}: frontmatter có name kebab-case trùng thư mục và description ≤ ${MAX_DESC} ký tự`, () => {
    const fm = frontmatter(doc(ten));
    assert.ok(fm, 'thiếu frontmatter');
    const name = fm.match(/^name:\s*(.+)$/m)?.[1].trim();
    assert.equal(name, ten);
    assert.match(name, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    const desc = layDescription(fm);
    assert.ok(desc.length > 0, 'description rỗng');
    assert.ok(desc.length <= MAX_DESC, `description ${desc.length} ký tự > ${MAX_DESC}`);
  });
}

for (const ten of tatCa) {
  test(`${ten}: mọi references/…, scripts/…, data/… được nhắc tới đều tồn tại`, () => {
    const thuMuc = path.join(SKILLS, ten);
    const nhac = new Set();
    const tep = [
      path.join(thuMuc, 'SKILL.md'),
      ...(fs.existsSync(path.join(thuMuc, 'references'))
        ? fs.readdirSync(path.join(thuMuc, 'references')).filter((t) => t.endsWith('.md')).map((t) => path.join(thuMuc, 'references', t))
        : []),
    ];
    const coScripts = fs.existsSync(path.join(thuMuc, 'scripts'));
    const coData = fs.existsSync(path.join(thuMuc, 'data'));
    for (const t of tep) {
      for (const m of fs.readFileSync(t, 'utf8').matchAll(/`((?:references|scripts|data)\/[\w./-]+\.(?:md|mjs|py|csv|json))`/g)) {
        const p = m[1];
        if (p.startsWith('scripts/') && !coScripts) continue;
        if (p.startsWith('data/') && !coData) continue;
        nhac.add(p);
      }
    }
    for (const p of nhac) assert.ok(fs.existsSync(path.join(thuMuc, p)), `${p} không tồn tại`);
  });
}

for (const ten of CO_LOAI_TRU.filter((t) => tatCa.includes(t))) {
  test(`${ten}: description nêu điều kiện kích hoạt ở đầu và có ranh giới loại trừ`, () => {
    const desc = layDescription(frontmatter(doc(ten)));
    assert.match(desc, /^(?:Use (?:ONLY )?(?:when|before)|Dùng khi|Chỉ dùng)/, `description không mở đầu bằng điều kiện kích hoạt: ${desc}`);
    assert.match(desc, /(?:Do NOT use|Không dùng)/, `description thiếu điều kiện loại trừ: ${desc}`);
  });
}

for (const ten of VIET_LAI.filter((t) => tatCa.includes(t))) {
  test(`${ten}: SKILL.md ≤ ${MAX_DONG} dòng`, () => {
    assert.ok(doc(ten).split('\n').length <= MAX_DONG);
  });

  for (const cu of THAY_THE[ten] ?? []) {
    test(`${ten} đã thay ${cu}: thư mục cũ không còn`, () => {
      assert.ok(!tatCa.includes(cu));
    });
  }
}

const docRef = (ten, tep) => fs.readFileSync(path.join(SKILLS, ten, tep), 'utf8');

test('ui-design: hướng dẫn --allow cho bóng đổ nêu cả heavy-shadow của inspect --app', () => {
  assert.match(doc('ui-design'), /--allow shadow,heavy-shadow/);
});

test('ui-design: lệnh mẫu dùng $HOME/.agent-kit để chạy được trên cả PowerShell 5.1 và Git Bash', () => {
  const s = doc('ui-design');
  assert.match(s, /"\$HOME\/\.agent-kit\/skills\/ui-design\/scripts\/lint\.mjs"/);
  assert.match(s, /"\$HOME\/\.agent-kit\/skills\/ui-design\/scripts\/inspect\.mjs"/);
});

test('ui-design: public-page đánh dấu REQUIRED khi chuyển văn qua skill writing', () => {
  assert.match(docRef('ui-design', 'references/public-page.md'), /REQUIRED.*writing/i);
});

test('ui-design: không bảo đặt dòng chữ dưới tiêu đề khi luật chung cấm subtitle', () => {
  for (const tep of ['SKILL.md', 'references/app-screens.md', 'references/public-page.md']) {
    const s = docRef('ui-design', tep);
    assert.doesNotMatch(s, /finding sits under the title|under the title or the headline figure/, tep);
    for (const m of s.matchAll(/[^\n]*(second line|supporting sentence)[^\n]*/gi)) {
      const doan = s.slice(Math.max(0, m.index - 300), m.index + 400);
      assert.match(doan, /repo/i, `${tep}: "${m[0].trim().slice(0, 60)}" thiếu điều kiện luật repo`);
    }
  }
});

test('postgres: hàm security definer phải nằm ngoài schema được expose', () => {
  assert.match(doc('postgres'), /private schema/i);
  assert.match(doc('postgres'), /revoke execute/i);
});

test('nodejs: thông báo thiếu biến môi trường nhắc khớp quy tắc agent-kit', () => {
  assert.match(doc('nodejs'), /Chưa cấu hình biến môi trường/);
});

test('tin-dung: mọi tệp trong references/ đều được liệt kê trong SKILL.md và không trỏ cứng D:/agent-kit', () => {
  const s = doc('tin-dung');
  const refs = fs.readdirSync(path.join(SKILLS, 'tin-dung', 'references')).filter((t) => t.endsWith('.md'));
  for (const r of refs) {
    assert.match(s, new RegExp(`references/${r.replace('.', '\\.')}`), `thiếu references/${r} trong SKILL.md`);
  }
  assert.doesNotMatch(s, /D:[/\\]agent-kit/i);
});

test('document-formatting: tiêu đề đầu tệp không viết hoa mọi chữ kiểu Title Case', () => {
  const h1 = doc('document-formatting').match(/^#\s+(.+)$/m)?.[1] ?? '';
  assert.doesNotMatch(h1, /Kỹ Năng Định Dạng/);
});

test('ui-ux-pro-max: sạch tiếng Trung, bỏ tham chiếu chết và không tạo design-system/ ở gốc repo', () => {
  const s = doc('ui-ux-pro-max');
  assert.doesNotMatch(s, /[\u4e00-\u9fff]/, 'vẫn còn ký tự Hán');
  assert.doesNotMatch(s, /Quick Reference/i, 'vẫn còn tham chiếu chết Quick Reference');
  assert.doesNotMatch(s, /src\/ui-ux-pro-max\//, 'vẫn còn đường dẫn sai src/ui-ux-pro-max/');
  assert.doesNotMatch(s, /--persist/, 'vẫn còn hướng dẫn --persist tạo thư mục ở gốc repo');
  assert.match(s, /"\$HOME\/\.agent-kit\/skills\/ui-ux-pro-max\/scripts\/search\.py"/);
  assert.match(s, /ui-design/);
});
