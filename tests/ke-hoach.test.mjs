import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { lapKeHoach, timJunctionMoCoi, quyetDinhThuMucLuat, chonSkill } from '../lib/ke-hoach.mjs';

const GOC_KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const KIT = path.join('D:', 'kit', 'skills');
const congCu = { claude: { skills: path.join('C:', 'c') }, codex: { skills: path.join('C:', 'x') } };

function ke(hienTrang, extra = {}) {
  return lapKeHoach({ thuMucSkillKit: KIT, skills: ['a'], congCu, chiVao: {}, hienTrang, ...extra });
}

test('Link missing destinations', () => {
  const kq = ke(() => ({ loai: 'khong-co' }));
  assert.deepEqual(kq.map((h) => h.loai), ['tao', 'tao']);
  assert.equal(kq[0].nguon, path.join(KIT, 'a'));
  assert.equal(kq[0].dich, path.join('C:', 'c', 'a'));
});

test('Keep matching junctions', () => {
  const kq = ke(() => ({ loai: 'junction', dichJunction: path.join(KIT, 'a') }));
  assert.deepEqual(kq.map((h) => h.loai), ['giu', 'giu']);
});

test('Report conflicting junction targets', () => {
  const kq = ke(() => ({ loai: 'junction', dichJunction: 'E:\khac' }));
  assert.equal(kq[0].loai, 'xung-dot');
});

test('Link identical directories', () => {
  const kq = ke(() => ({ loai: 'thu-muc', giongKit: true }));
  assert.equal(kq[0].loai, 'thay-bang-junction');
});

test('Protect divergent directories', () => {
  const kq = ke(() => ({ loai: 'thu-muc', giongKit: false }));
  assert.equal(kq[0].loai, 'xung-dot');
});

test('Report file name collisions', () => {
  assert.equal(ke(() => ({ loai: 'tep' }))[0].loai, 'xung-dot');
});

test('Restrict destination tools with chiVao', () => {
  const kq = ke(() => ({ loai: 'khong-co' }), { chiVao: { a: ['codex'] } });
  assert.deepEqual(kq.map((h) => h.congCu), ['codex']);
});

test('Skip tools without a skills directory', () => {
  const kq = lapKeHoach({
    thuMucSkillKit: KIT, skills: ['a'], chiVao: {},
    congCu: { claude: { skills: 'C:\c' }, khac: { tepLuat: 'x' } },
    hienTrang: () => ({ loai: 'khong-co' }),
  });
  assert.deepEqual(kq.map((h) => h.congCu), ['claude']);
});

const moCoi = (hienTrang, lietKe) =>
  timJunctionMoCoi({ thuMucSkillKit: KIT, skills: ['a'], congCu, lietKe, hienTrang });

test('Detect orphaned links to removed skills', () => {
  const kq = moCoi((dich) => ({ loai: 'junction', dichJunction: path.join(KIT, path.basename(dich)) }), () => ['cu', 'a']);
  assert.deepEqual(kq.map((h) => [h.congCu, h.skill]), [['claude', 'cu'], ['codex', 'cu']]);
  assert.equal(kq[0].dich, path.join('C:', 'c', 'cu'));
});

test('Exclude external junctions and regular directories from orphan detection', () => {
  const kq = moCoi((dich) => (path.basename(dich) === 'cu' ? { loai: 'junction', dichJunction: 'E:\khac\cu' } : { loai: 'thu-muc' }), () => ['cu', 'tu-tao']);
  assert.deepEqual(kq, []);
});

test('Create Antigravity rules and replace only marked directories', () => {
  assert.equal(quyetDinhThuMucLuat({ loai: 'khong-co' }).loai, 'tao');
  assert.equal(quyetDinhThuMucLuat({ loai: 'thu-muc', coDanhDau: true }).loai, 'ghi-de');
  assert.equal(quyetDinhThuMucLuat({ loai: 'thu-muc', coDanhDau: false }).loai, 'xung-dot');
  assert.equal(quyetDinhThuMucLuat({ loai: 'junction', laCuaKit: true }).loai, 'thay-junction');
  assert.equal(quyetDinhThuMucLuat({ loai: 'junction', laCuaKit: false }).loai, 'xung-dot');
  assert.equal(quyetDinhThuMucLuat({ loai: 'tep' }).loai, 'xung-dot');
});

test('Select skills by group', () => {
  assert.deepEqual(chonSkill(['a', 'fp', 'tin-dung'], ['tin-dung', 'fp'], true), ['a']);
  assert.deepEqual(chonSkill(['a', 'fp', 'tin-dung'], ['tin-dung', 'fp'], false), ['a', 'fp', 'tin-dung']);
});

test('Include document-formatting in nhomRieng and exclude retired nha-anh-chatgpt', () => {
  const kit = JSON.parse(fs.readFileSync(path.join(GOC_KIT, 'kit.json'), 'utf8'));
  assert.ok(kit.nhomRieng.includes('tin-dung'));
  assert.ok(kit.nhomRieng.includes('document-formatting'));
  assert.equal(kit.chiVao['nha-anh-chatgpt'], undefined);
  assert.ok(!fs.existsSync(path.join(GOC_KIT, 'skills', 'nha-anh-chatgpt')));
});
