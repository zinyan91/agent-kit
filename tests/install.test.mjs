import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let nha;
let gitCauHinh;

const chayVoiMoiTruong = (moiTruong, ...doiSo) =>
  spawnSync(process.execPath, [path.join(KIT, 'install.mjs'), ...doiSo], {
    encoding: 'utf8',
    env: { ...process.env, AGENT_KIT_NHA: nha, GIT_CONFIG_GLOBAL: gitCauHinh, AGENT_KIT_KHO_LUU: path.join(nha, 'kho-luu'), AGENT_KIT_TEN_MAY: 'JINGYUE', AGENT_KIT_BO_PLUGIN: '1', ...moiTruong },
  });
const chay = (...doiSo) => chayVoiMoiTruong({}, ...doiSo);
const trongNha = (...p) => path.join(nha, ...p);
const laJunction = (p) => fs.lstatSync(p).isSymbolicLink();

before(() => {
  nha = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-kit-install-'));
  gitCauHinh = path.join(nha, '.gitconfig');
  fs.writeFileSync(gitCauHinh, '');
  fs.mkdirSync(trongNha('.claude'), { recursive: true });
  fs.writeFileSync(trongNha('.claude', 'settings.json'), JSON.stringify({ enabledPlugins: { 'agent-kit@agent-kit': true } }));
  fs.mkdirSync(trongNha('.codex', 'skills', 'codex-with-chatgpt'), { recursive: true });
  fs.copyFileSync(path.join(KIT, 'skills', 'codex-with-chatgpt', 'SKILL.md'), trongNha('.codex', 'skills', 'codex-with-chatgpt', 'SKILL.md'));
  fs.writeFileSync(trongNha('.codex', 'AGENTS.md'), 'Luật riêng tự viết\n');
  fs.mkdirSync(trongNha('.claude', 'commands'), { recursive: true });
  fs.writeFileSync(trongNha('.claude', 'commands', 'fp.md'), 'cu');
});

after(() => fs.rmSync(nha, { recursive: true, force: true }));

test('cài lần đầu: nối skill, luật, hook; không đụng lệnh /fp của công cụ khác', () => {
  const kq = chay();
  assert.equal(kq.status, 0, kq.stderr + kq.stdout);
  assert.ok(!fs.existsSync(trongNha('.claude', 'skills', 'tin-dung')));
  assert.ok(!fs.existsSync(trongNha('.claude', 'skills', 'document-formatting')));
  assert.equal(chay('--ca-hai').status, 0);
  assert.ok(laJunction(trongNha('.claude', 'skills', 'tin-dung')));
  assert.ok(laJunction(trongNha('.claude', 'skills', 'document-formatting')));
  assert.ok(fs.existsSync(trongNha('.claude', 'skills', 'tin-dung', 'SKILL.md')));
  assert.ok(laJunction(trongNha('.gemini', 'config', 'skills', 'writing')));
  const luatAg = trongNha('.gemini', 'config', 'rules');
  assert.ok(!laJunction(luatAg) && fs.existsSync(path.join(luatAg, '.agent-kit')));
  assert.ok(fs.existsSync(path.join(luatAg, 'JINGYUE.md')) && fs.existsSync(path.join(luatAg, '00-cach-lam-viec.md')));
  assert.equal(fs.readFileSync(trongNha('.claude', 'commands', 'fp.md'), 'utf8'), 'cu');
  assert.match(fs.readFileSync(gitCauHinh, 'utf8'), /hooksPath = .*git-hooks/);
});

test('máy nguồn: ~/.agent-kit là junction về kit, trạng thái máy được ghi', () => {
  const nhaKit = trongNha('.agent-kit');
  assert.ok(laJunction(nhaKit));
  assert.equal(path.resolve(fs.readlinkSync(nhaKit)).toLowerCase(), path.resolve(KIT).toLowerCase());
  const tt = JSON.parse(fs.readFileSync(trongNha('.agent-kit-may.json'), 'utf8'));
  assert.equal(tt.chiChung, false);
  assert.equal(tt.vai, 'nguon');
});

test('skill chỉ dành cho Codex không vào Claude và Antigravity', () => {
  assert.ok(!fs.existsSync(trongNha('.claude', 'skills', 'codex-with-chatgpt')));
  assert.ok(!fs.existsSync(trongNha('.gemini', 'config', 'skills', 'codex-with-chatgpt')));
  assert.ok(laJunction(trongNha('.codex', 'skills', 'codex-with-chatgpt')));
});

test('thư mục thật giống bản kit được thay bằng junction', () => {
  assert.ok(laJunction(trongNha('.codex', 'skills', 'codex-with-chatgpt')));
});

test('luật Codex nằm trong vùng mốc, giữ phần tự viết', () => {
  const s = fs.readFileSync(trongNha('.codex', 'AGENTS.md'), 'utf8');
  assert.match(s, /^Luật riêng tự viết/);
  assert.match(s, /<!-- agent-kit:bat-dau -->[\s\S]*# Cách làm việc[\s\S]*<!-- agent-kit:ket-thuc -->/);
  assert.doesNotMatch(s, /trigger: always_on/);
});

test('chạy lần hai: không đổi gì, không lỗi', () => {
  const truoc = fs.readFileSync(trongNha('.codex', 'AGENTS.md'), 'utf8');
  const kq = chay();
  assert.equal(kq.status, 0, kq.stderr);
  assert.doesNotMatch(kq.stdout, /^\+/m);
  assert.equal(fs.readFileSync(trongNha('.codex', 'AGENTS.md'), 'utf8'), truoc);
});

test('--kiem sạch sau khi cài', () => {
  const kq = chay('--kiem');
  assert.equal(kq.status, 0, kq.stderr);
  assert.match(kq.stdout, /Sạch/);
});

test('junction của skill đã xoá bị gỡ, thư mục tự tạo thì giữ', () => {
  const daXoa = trongNha('.claude', 'skills', 'da-xoa');
  fs.symlinkSync(path.join(KIT, 'skills', 'da-xoa'), daXoa, 'junction');
  fs.mkdirSync(trongNha('.claude', 'skills', 'tu-tao'));
  assert.match(chay('--kiem').stderr, /da-xoa → claude: junction mồ côi/);
  const kq = chay();
  assert.equal(kq.status, 0, kq.stderr + kq.stdout);
  assert.ok(!fs.existsSync(daXoa) && !fs.lstatSync(path.dirname(daXoa)).isSymbolicLink());
  assert.throws(() => fs.lstatSync(daXoa));
  assert.ok(fs.existsSync(trongNha('.claude', 'skills', 'tu-tao')));
  fs.rmSync(trongNha('.claude', 'skills', 'tu-tao'), { recursive: true });
});

test('--chi-chung gỡ nhóm riêng, chạy lại không cờ thì nối lại', () => {
  const tinDung = trongNha('.claude', 'skills', 'tin-dung');
  const docFmt = trongNha('.claude', 'skills', 'document-formatting');
  assert.equal(chay('--chi-chung').status, 0);
  assert.throws(() => fs.lstatSync(tinDung));
  assert.throws(() => fs.lstatSync(docFmt));
  assert.ok(laJunction(trongNha('.claude', 'skills', 'writing')));
  assert.equal(chay().status, 0);
  assert.throws(() => fs.lstatSync(tinDung));
  assert.throws(() => fs.lstatSync(docFmt));
  const kiem = chay('--kiem');
  assert.equal(kiem.status, 0, kiem.stderr);
  assert.equal(chay('--ca-hai').status, 0);
  assert.ok(laJunction(tinDung));
  assert.ok(laJunction(docFmt));
  assert.equal(JSON.parse(fs.readFileSync(trongNha('.agent-kit-may.json'), 'utf8')).chiChung, false);
});

test('junction luật kiểu cũ trỏ về rules/ của kit được thay bằng thư mục thật', () => {
  const luatAg = trongNha('.gemini', 'config', 'rules');
  fs.rmSync(luatAg, { recursive: true });
  fs.symlinkSync(path.join(KIT, 'rules'), luatAg, 'junction');
  const kq = chay();
  assert.equal(kq.status, 0, kq.stderr);
  assert.ok(!laJunction(luatAg) && fs.existsSync(path.join(luatAg, '.agent-kit')));
  assert.ok(fs.existsSync(path.join(KIT, 'rules', 'may', 'JINGYUE.md')));
});

test('thư mục luật Antigravity tự tạo (không đánh dấu): xung đột, không đụng vào', () => {
  const luatAg = trongNha('.gemini', 'config', 'rules');
  fs.rmSync(luatAg, { recursive: true });
  fs.mkdirSync(luatAg);
  fs.writeFileSync(path.join(luatAg, 'cua-toi.md'), 'luat rieng');
  const kq = chay();
  assert.notEqual(kq.status, 0);
  assert.match(kq.stderr, /luật → antigravity: XUNG ĐỘT/);
  assert.deepEqual(fs.readdirSync(luatAg), ['cua-toi.md']);
  fs.rmSync(luatAg, { recursive: true });
  assert.equal(chay().status, 0);
});

test('thư mục thật khác bản kit: báo xung đột, không đụng vào', () => {
  const dich = trongNha('.claude', 'skills', 'tin-dung');
  fs.unlinkSync(dich);
  fs.mkdirSync(dich);
  fs.writeFileSync(path.join(dich, 'SKILL.md'), 'ban khac');
  const kq = chay();
  assert.notEqual(kq.status, 0);
  assert.match(kq.stderr, /XUNG ĐỘT/);
  assert.equal(fs.readFileSync(path.join(dich, 'SKILL.md'), 'utf8'), 'ban khac');
  assert.notEqual(chay('--kiem').status, 0);
  fs.rmSync(dich, { recursive: true });
});

test('~/.agent-kit đã là thư mục thật: xung đột, không xoá', () => {
  const nhaKit = trongNha('.agent-kit');
  fs.unlinkSync(nhaKit);
  fs.mkdirSync(nhaKit);
  fs.writeFileSync(path.join(nhaKit, 'giu.txt'), 'x');
  const kq = chay();
  assert.notEqual(kq.status, 0);
  assert.match(kq.stderr, /~\/\.agent-kit: XUNG ĐỘT/);
  assert.ok(fs.existsSync(path.join(nhaKit, 'giu.txt')));
  fs.rmSync(nhaKit, { recursive: true });
  assert.equal(chay().status, 0);
});

test('hooksPath đang trỏ chỗ khác: không ghi đè', () => {
  fs.writeFileSync(gitCauHinh, '[core]\n\thooksPath = E:/khac\n');
  const kq = chay();
  assert.notEqual(kq.status, 0);
  assert.match(fs.readFileSync(gitCauHinh, 'utf8'), /E:\/khac/);
  fs.writeFileSync(gitCauHinh, '');
});

test('--go gỡ junction, vùng mốc và hooksPath; giữ phần tự viết', () => {
  assert.equal(chay().status, 0);
  const kq = chay('--go');
  assert.equal(kq.status, 0, kq.stderr);
  assert.ok(!fs.existsSync(trongNha('.claude', 'skills', 'tin-dung')));
  assert.ok(!fs.existsSync(trongNha('.gemini', 'config', 'rules')));
  assert.ok(fs.existsSync(path.join(KIT, 'skills', 'tin-dung', 'SKILL.md')));
  assert.equal(fs.readFileSync(trongNha('.codex', 'AGENTS.md'), 'utf8'), 'Luật riêng tự viết\n');
  assert.doesNotMatch(fs.readFileSync(gitCauHinh, 'utf8'), /hooksPath/);
});

test('Superpowers chỉ gọi CLI chính thức khi cài với --superpowers', () => {
  const bin = trongNha('bin');
  const nhatKy = trongNha('superpowers.log');
  const windows = process.platform === 'win32';
  fs.mkdirSync(bin);
  for (const lenh of ['claude', 'codex', 'agy']) {
    const tep = windows ? `${lenh}.cmd` : lenh;
    const noiDung = windows
      ? `@echo off\r\necho ${lenh} %*>>"%AGENT_KIT_TEST_LOG%"\r\n`
      : `#!/bin/sh\nprintf '%s\\n' "${lenh} $*" >> "$AGENT_KIT_TEST_LOG"\n`;
    fs.writeFileSync(path.join(bin, tep), noiDung, { mode: 0o755 });
  }
  const bienPath = Object.keys(process.env).find((ten) => ten.toUpperCase() === 'PATH') ?? 'PATH';
  const moiTruong = {
    [bienPath]: [bin, process.env[bienPath]].join(path.delimiter),
    AGENT_KIT_TEST_LOG: nhatKy,
  };
  const chayGia = (...doiSo) => {
    const kq = chayVoiMoiTruong(moiTruong, ...doiSo);
    assert.equal(kq.status, 0, kq.stderr + kq.stdout);
  };
  chayGia();
  chayGia('--kiem', '--superpowers');
  chayGia('--go', '--superpowers');
  assert.ok(!fs.existsSync(nhatKy));
  chayGia('--superpowers');
  chayGia('--superpowers', '--bo-superpowers');
  chayGia();
  assert.deepEqual(fs.readFileSync(nhatKy, 'utf8').trim().split(/\r?\n/), [
    'claude plugin install superpowers@claude-plugins-official --scope user',
    'codex plugin add superpowers@openai-curated',
    'agy plugin install https://github.com/obra/superpowers',
  ]);
});
