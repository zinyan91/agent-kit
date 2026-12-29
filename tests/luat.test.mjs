import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bocFrontmatter, ghepLuat, demDong, docLuatChoMay } from '../plugin/hooks/lib/luat.mjs';

const THU_MUC_LUAT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'rules');
const NGAN_SACH_LUAT = 200;

test('Strip leading frontmatter', () => {
  assert.equal(bocFrontmatter('---\ntrigger: always_on\n---\n\n# Tiêu đề\nnội dung\n'), '# Tiêu đề\nnội dung');
});

test('Trim only surrounding whitespace without frontmatter', () => {
  assert.equal(bocFrontmatter('# A\n\n'), '# A');
});

test('Keep separators inside the document', () => {
  assert.equal(bocFrontmatter('# A\n---\nB'), '# A\n---\nB');
});

test('Join rules in filename order with one blank line', () => {
  const kq = ghepLuat([
    { ten: '20-b.md', noiDung: '---\nx: 1\n---\n# B' },
    { ten: '00-a.md', noiDung: '# A' },
  ]);
  assert.equal(kq, '# A\n\n# B');
});

test('Exclude frontmatter from line counts', () => {
  assert.equal(demDong('---\ntrigger: always_on\n---\n# A\nb\n'), 2);
});

test('Load shared rules and only the matching host file', async () => {
  const fs = await import('node:fs');
  const os = await import('node:os');
  const path = await import('node:path');
  const goc = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-kit-luat-'));
  try {
    fs.mkdirSync(path.join(goc, 'may'));
    fs.writeFileSync(path.join(goc, '00-a.md'), '# A');
    fs.writeFileSync(path.join(goc, 'may', 'YING.md'), '# Máy YING');
    fs.writeFileSync(path.join(goc, 'may', 'KHAC.md'), '# Máy khác');
    assert.deepEqual(docLuatChoMay(goc, 'YING').map((t) => t.ten), ['00-a.md', 'YING.md']);
    assert.deepEqual(docLuatChoMay(goc, 'MAYMOI').map((t) => t.ten), ['00-a.md']);
    assert.equal(docLuatChoMay(goc, 'YING')[1].noiDung, '# Máy YING');
  } finally {
    fs.rmSync(goc, { recursive: true, force: true });
  }
});

test('Require always_on frontmatter in all rules', () => {
  const tepChung = fs.readdirSync(THU_MUC_LUAT).filter((t) => t.endsWith('.md')).map((t) => path.join(THU_MUC_LUAT, t));
  const thuMucMay = path.join(THU_MUC_LUAT, 'may');
  const tepMay = fs.existsSync(thuMucMay)
    ? fs.readdirSync(thuMucMay).filter((t) => t.endsWith('.md')).map((t) => path.join(thuMucMay, t))
    : [];
  for (const tep of [...tepChung, ...tepMay]) {
    const noiDung = fs.readFileSync(tep, 'utf8').replace(/\r\n/g, '\n');
    assert.match(noiDung, /^---\n[\s\S]*?^trigger:\s*always_on\s*$/m, `${tep} missing trigger: always_on`);
  }
});

test('Keep JINGYUE and default rules within 200 lines', () => {
  for (const may of ['JINGYUE', 'MAY_MAC_DINH']) {
    const tong = docLuatChoMay(THU_MUC_LUAT, may).reduce((s, t) => s + demDong(t.noiDung), 0);
    assert.ok(tong <= NGAN_SACH_LUAT, `máy ${may}: ${tong} dòng > ${NGAN_SACH_LUAT}`);
  }
});

test('Define four priority levels, skill phases and writing exemptions for specs and plans', () => {
  const s = fs.readFileSync(path.join(THU_MUC_LUAT, '00-cach-lam-viec.md'), 'utf8');
  assert.match(s, /priority.*user.*repo.*agent-kit.*skill/i);
  assert.match(s, /brainstorming[\s\S]*writing-plans/);
  assert.match(s, /Before writing or changing code, always use superpowers:writing-plans/);
  assert.match(s, /Immediately after each code addition or edit, update progress in the same Markdown plan/);
  assert.match(s, /verification-before-completion/);
  assert.match(s, /docs\/specs\/.*docs\/plans\//);
});

test('Keep shared rules concise and preserve handoff order', () => {
  const s = ghepLuat(docLuatChoMay(THU_MUC_LUAT, 'MAY_MAC_DINH'));
  assert.ok(Buffer.byteLength(s) <= 4096);
  assert.match(s, /what next.*source chat.*item numbers/);
  assert.match(s, /Hand off.*ordered list.*status.*next item/);
});

test('Match skills to layers and output formats', () => {
  const s = ghepLuat(docLuatChoMay(THU_MUC_LUAT, 'MAY_MAC_DINH'));
  for (const mau of [/Node\.js: nodejs/, /SQL\/RLS: postgres/, /Supabase SDK\/Auth: supabase/, /by target format/]) {
    assert.match(s, mau);
  }
});

test('Use the embedded UI catalog', () => {
  const s = fs.readFileSync(path.join(THU_MUC_LUAT, '30-giao-dien.md'), 'utf8');
  assert.match(s, /ui-design/);
  assert.match(s, /ui-ux-pro-max inside ui-design/);
});

test('Prefer docs/specs/ and docs/plans/ over docs/superpowers/', () => {
  const s = fs.readFileSync(path.join(THU_MUC_LUAT, '40-cay-thu-muc-va-don-dep.md'), 'utf8');
  assert.match(s, /docs\/specs\//);
  assert.match(s, /docs\/plans\//);
  assert.match(s, /docs\/superpowers\//);
});

test('Document JINGYUE rule refresh and executing-plans for multiple MCP servers', () => {
  const s = fs.readFileSync(path.join(THU_MUC_LUAT, 'may', 'JINGYUE.md'), 'utf8');
  assert.match(s, /Codex.*Antigravity/i);
  assert.match(s, /executing-plans/);
  assert.match(s, /subagent-driven-development/);
});

test('Shared rules retain the exact localized error and keep instructions in English', () => {
  const rules = ghepLuat(docLuatChoMay(THU_MUC_LUAT, 'JINGYUE'));
  const exactError = 'Chưa cấu hình biến môi trường X';
  assert.ok(rules.includes(exactError));
  assert.doesNotMatch(rules.replace(exactError, ''), /[ạ-ỹđĐ]/iu);
});
