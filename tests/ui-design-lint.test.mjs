import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LINT = path.join(KIT, 'skills', 'ui-design', 'scripts', 'lint.mjs');
const FIXTURE = path.join(KIT, 'tests', 'fixtures', 'ui-tells.html');

const lint = (...doiSo) => spawnSync(process.execPath, [LINT, ...doiSo, '--json'], { encoding: 'utf8' });
const ids = (kq) => new Set(JSON.parse(kq.stdout).findings.filter((f) => f.level === 'FAIL').map((f) => f.id));

test('Detect all built-in lint signals', () => {
  const kq = lint(FIXTURE);
  assert.equal(kq.status, 1, kq.stderr);
  const co = ids(kq);
  for (const id of ['gradient', 'micro-label', 'numbering', 'shadow']) assert.ok(co.has(id), `missing ${id}`);
});

test('Suppress only shadow findings with --allow shadow', () => {
  const co = ids(lint(FIXTURE, '--allow', 'shadow'));
  assert.ok(!co.has('shadow'));
  for (const id of ['gradient', 'micro-label', 'numbering']) assert.ok(co.has(id), `missing ${id}`);
});

test('Skip node_modules, .next and .tmp', () => {
  const goc = fs.mkdtempSync(path.join(os.tmpdir(), 'ui-design-lint-'));
  try {
    for (const thuMuc of ['node_modules', '.next', '.tmp']) {
      fs.mkdirSync(path.join(goc, thuMuc));
      fs.copyFileSync(FIXTURE, path.join(goc, thuMuc, 'index.html'));
    }
    const kq = spawnSync(process.execPath, [LINT, goc], { encoding: 'utf8' });
    assert.equal(kq.status, 2);
    assert.match(kq.stderr, /No source files/);
  } finally {
    fs.rmSync(goc, { recursive: true, force: true });
  }
});
