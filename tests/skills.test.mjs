import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SKILLS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'skills');
const VIET_LAI = ['writing', 'ui-design', 'postgres', 'nodejs'];
const THAY_THE = {
  writing: ['humanizer'],
  'ui-design': ['frontend-design', 'design-taste-frontend', 'ui-ux-pro-max'],
  postgres: ['postgres-best-practices', 'supabase-postgres-best-practices', 'pdf-processing-pro'],
  nodejs: ['nodejs-best-practices'],
};
const CO_LOAI_TRU = ['writing', 'ui-design', 'postgres', 'nodejs', 'tin-dung', 'document-formatting', 'codex-with-chatgpt'];
const MAX_DONG = 250;
const MAX_DESC = 1024;

const tatCa = fs.readdirSync(SKILLS, { withFileTypes: true }).filter((m) => m.isDirectory()).map((m) => m.name);
// Codex requires the opening delimiter at byte zero.
const doc = (ten) => fs.readFileSync(path.join(SKILLS, ten, 'SKILL.md'), 'utf8').replace(/\r\n/g, '\n');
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
  test(`${ten}: kebab-case name matches directory and description ≤ ${MAX_DESC} characters`, () => {
    const fm = frontmatter(doc(ten));
    assert.ok(fm, 'missing frontmatter');
    const name = fm.match(/^name:\s*(.+)$/m)?.[1].trim();
    assert.equal(name, ten);
    assert.match(name, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    const desc = layDescription(fm);
    assert.ok(desc.length > 0, 'empty description');
    assert.ok(desc.length <= MAX_DESC, `description ${desc.length} characters > ${MAX_DESC}`);
  });
}

for (const ten of tatCa) {
  test(`${ten}: all referenced files exist`, () => {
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
    for (const p of nhac) assert.ok(fs.existsSync(path.join(thuMuc, p)), `${p} does not exist`);
  });
}

for (const ten of CO_LOAI_TRU.filter((t) => tatCa.includes(t))) {
  test(`${ten}: description starts with a trigger and specifies exclusions`, () => {
    const desc = layDescription(frontmatter(doc(ten)));
    assert.match(desc, /^(?:Use (?:ONLY )?(?:when|before)|Dùng khi|Chỉ dùng)/, `description does not start with a trigger: ${desc}`);
    assert.match(desc, /(?:Do NOT use|Không dùng)/, `description lacks exclusions: ${desc}`);
  });
}

for (const ten of VIET_LAI.filter((t) => tatCa.includes(t))) {
  test(`${ten}: SKILL.md ≤ ${MAX_DONG} dòng`, () => {
    assert.ok(doc(ten).split('\n').length <= MAX_DONG);
  });

  for (const cu of THAY_THE[ten] ?? []) {
    test(`${ten} replaces ${cu}: old directory removed`, () => {
      assert.ok(!tatCa.includes(cu));
    });
  }
}

const docRef = (ten, tep) => fs.readFileSync(path.join(SKILLS, ten, tep), 'utf8');

test('Distinguish skill scopes by task', () => {
  for (const [ten, loaiTru] of [
    ['nodejs', /SDK-only/], ['postgres', /Auth/], ['writing', /file conversion/],
    ['tin-dung', /layout-only/], ['document-formatting', /interest calculations/],
    ['codex-with-chatgpt', /general planning/],
  ]) {
    assert.match(layDescription(frontmatter(doc(ten))).split(/Do NOT use|Không dùng/).at(-1), loaiTru, ten);
  }
});

test('Assign UI roles by output and prevent lookup loops', () => {
  const ui = doc('ui-design');
  for (const [ten, phamVi] of [
    ['ui-styling', 'Configure or migrate'],
    ['design-system', 'Define shared tokens'],
    ['ui-ux-pro-max', 'Missing palette'],
  ]) {
    assert.ok(ui.split('\n').some(line => line.includes(phamVi) && line.includes('`' + ten + '`')), ten);
  }
  assert.match(doc('ui-design'), /standalone lookup ends here/);
});

test('Document heavy-shadow for inspect --app exceptions', () => {
  assert.match(doc('ui-design'), /--allow shadow,heavy-shadow/);
});

test('Use $HOME/.agent-kit in PowerShell 5.1 and Git Bash examples', () => {
  const s = doc('ui-design');
  assert.match(s, /"\$HOME\/\.agent-kit\/skills\/ui-design\/scripts\/lint\.mjs"/);
  assert.match(s, /"\$HOME\/\.agent-kit\/skills\/ui-design\/scripts\/inspect\.mjs"/);
});

test('Require writing review for public pages', () => {
  assert.match(docRef('ui-design', 'references/public-page.md'), /REQUIRED.*writing/i);
});

test('Respect repository subtitle restrictions', () => {
  for (const tep of ['SKILL.md', 'references/app-screens.md', 'references/public-page.md']) {
    const s = docRef('ui-design', tep);
    assert.doesNotMatch(s, /finding sits under the title|under the title or the headline figure/, tep);
    for (const m of s.matchAll(/[^\n]*(second line|supporting sentence)[^\n]*/gi)) {
      const doan = s.slice(Math.max(0, m.index - 300), m.index + 400);
      assert.match(doan, /repo/i, `${tep}: "${m[0].trim().slice(0, 60)}" missing repository condition`);
    }
  }
});

test('Keep security definer functions outside exposed schemas', () => {
  assert.match(doc('postgres'), /private schema/i);
  assert.match(doc('postgres'), /revoke execute/i);
});

test('Match the exact agent-kit environment variable error in nodejs', () => {
  assert.match(doc('nodejs'), /Chưa cấu hình biến môi trường/);
});

test('List all tin-dung references without hardcoding D:/agent-kit', () => {
  const s = doc('tin-dung');
  const refs = fs.readdirSync(path.join(SKILLS, 'tin-dung', 'references')).filter((t) => t.endsWith('.md'));
  for (const r of refs) {
    assert.match(s, new RegExp(`references/${r.replace('.', '\\.')}`), `missing references/${r} in SKILL.md`);
  }
  assert.doesNotMatch(s, /D:[/\\]agent-kit/i);
});

test('Avoid title case in the document-formatting heading', () => {
  const h1 = doc('document-formatting').match(/^#\s+(.+)$/m)?.[1] ?? '';
  assert.doesNotMatch(h1, /Kỹ Năng Định Dạng/);
});

test('Exclude Chinese characters, stale links and root-level design-system output from catalog guidance', () => {
  const s = doc('ui-design');
  assert.doesNotMatch(s, /[\u4e00-\u9fff]/, 'unexpected Chinese characters');
  assert.doesNotMatch(s, /Quick Reference/i, 'obsolete Quick Reference');
  assert.doesNotMatch(s, /src\/ui-ux-pro-max\//, 'invalid path src/ui-ux-pro-max/');
  assert.doesNotMatch(s, /--persist/, '--persist creates a root directory');
  assert.match(s, /"\$HOME\/\.agent-kit\/skills\/ui-design\/catalog\/scripts\/search\.py"/);
  assert.match(s, /ui-design/);
});

test('Keep Vietnamese prose guidance inside writing', () => {
  const s = doc('writing');
  assert.doesNotMatch(s, /references\/vietnamese/);
  for (const term of ['hoá/hóa', 'Kính trình', 'Nhấn Lưu']) assert.ok(s.includes(term));
});

test('Include UI tools, licenses and catalog data', () => {
  for (const file of ['LICENSE', 'scripts/search.py', 'scripts/validate_data.py', 'data/icons.csv']) {
    assert.ok(fs.statSync(path.join(SKILLS, 'ui-design', 'catalog', file)).isFile());
  }
});

test('Write all skill triggers in English', () => {
  for (const name of tatCa) assert.match(layDescription(frontmatter(doc(name))), /^Use (ONLY )?(when|before)/, name);
});
