import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bocFrontmatter, ghepLuat, demDong, docLuatChoMay } from '../plugin/hooks/lib/luat.mjs';

const THU_MUC_LUAT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'rules');
const NGAN_SACH_LUAT = 200;

test('bóc frontmatter đầu tệp', () => {
  assert.equal(bocFrontmatter('---\ntrigger: always_on\n---\n\n# Tiêu đề\nnội dung\n'), '# Tiêu đề\nnội dung');
});

test('không có frontmatter thì giữ nguyên (chỉ cắt khoảng trắng hai đầu)', () => {
  assert.equal(bocFrontmatter('# A\n\n'), '# A');
});

test('không bóc dấu --- nằm giữa tệp', () => {
  assert.equal(bocFrontmatter('# A\n---\nB'), '# A\n---\nB');
});

test('ghép theo thứ tự tên tệp, cách nhau một dòng trống', () => {
  const kq = ghepLuat([
    { ten: '20-b.md', noiDung: '---\nx: 1\n---\n# B' },
    { ten: '00-a.md', noiDung: '# A' },
  ]);
  assert.equal(kq, '# A\n\n# B');
});

test('đếm dòng không tính frontmatter', () => {
  assert.equal(demDong('---\ntrigger: always_on\n---\n# A\nb\n'), 2);
});

test('luật cho một máy: luật chung cộng đúng tệp của máy đó', async () => {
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

test('mọi tệp luật trong rules/ đều có frontmatter trigger: always_on', () => {
  const tepChung = fs.readdirSync(THU_MUC_LUAT).filter((t) => t.endsWith('.md')).map((t) => path.join(THU_MUC_LUAT, t));
  const thuMucMay = path.join(THU_MUC_LUAT, 'may');
  const tepMay = fs.existsSync(thuMucMay)
    ? fs.readdirSync(thuMucMay).filter((t) => t.endsWith('.md')).map((t) => path.join(thuMucMay, t))
    : [];
  for (const tep of [...tepChung, ...tepMay]) {
    const noiDung = fs.readFileSync(tep, 'utf8').replace(/\r\n/g, '\n');
    assert.match(noiDung, /^---\n[\s\S]*?^trigger:\s*always_on\s*$/m, `${tep} thiếu trigger: always_on`);
  }
});

test('tổng số dòng luật của máy JINGYUE và máy mặc định đều ≤ 200 dòng', () => {
  for (const may of ['JINGYUE', 'MAY_MAC_DINH']) {
    const tong = docLuatChoMay(THU_MUC_LUAT, may).reduce((s, t) => s + demDong(t.noiDung), 0);
    assert.ok(tong <= NGAN_SACH_LUAT, `máy ${may}: ${tong} dòng > ${NGAN_SACH_LUAT}`);
  }
});

test('luật chung nêu rõ thứ tự ưu tiên 4 tầng, phân pha skill và miễn writing cho spec/plan', () => {
  const s = fs.readFileSync(path.join(THU_MUC_LUAT, '00-cach-lam-viec.md'), 'utf8');
  assert.match(s, /ưu tiên.*người dùng.*repo.*agent-kit.*skill/i);
  assert.match(s, /brainstorming[\s\S]*writing-plans/);
  assert.match(s, /verification-before-completion/);
  assert.match(s, /docs\/specs\/.*docs\/plans\//);
});

test('luật giao diện phân vai rõ giữa ui-design và ui-ux-pro-max', () => {
  const s = fs.readFileSync(path.join(THU_MUC_LUAT, '30-giao-dien.md'), 'utf8');
  assert.match(s, /ui-design/);
  assert.match(s, /ui-ux-pro-max/);
});

test('luật dọn dẹp chốt đường dẫn docs/specs/ và docs/plans/ thắng docs/superpowers/', () => {
  const s = fs.readFileSync(path.join(THU_MUC_LUAT, '40-cay-thu-muc-va-don-dep.md'), 'utf8');
  assert.match(s, /docs\/specs\//);
  assert.match(s, /docs\/plans\//);
  assert.match(s, /docs\/superpowers\//);
});

test('luật máy JINGYUE nhắc chạy install.mjs cho cả Codex và Antigravity, và hướng dẫn executing-plans khi Claude nạp nhiều MCP', () => {
  const s = fs.readFileSync(path.join(THU_MUC_LUAT, 'may', 'JINGYUE.md'), 'utf8');
  assert.match(s, /Codex.*Antigravity/i);
  assert.match(s, /executing-plans/);
  assert.match(s, /subagent-driven-development/);
});
