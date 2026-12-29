import { test } from 'node:test';
import assert from 'node:assert/strict';
import { docDongRef, SHA_RONG } from '../git-hooks/lib/pham-vi.mjs';

const A = 'a'.repeat(40);
const B = 'b'.repeat(40);

test('Scan remote..local on existing branches', () => {
  assert.deepEqual(docDongRef(`refs/heads/main ${A} refs/heads/main ${B}\n`), [
    { loai: 'cap-nhat', local: A, remote: B },
  ]);
});

test('Scan new branches with a zero remote SHA', () => {
  assert.deepEqual(docDongRef(`refs/heads/moi ${A} refs/heads/moi ${SHA_RONG}`), [
    { loai: 'nhanh-moi', local: A },
  ]);
});

test('Skip remote branch deletions', () => {
  assert.deepEqual(docDongRef(`(delete) ${SHA_RONG} refs/heads/cu ${B}`), []);
});

test('Parse multiple refs with blank lines and CRLF', () => {
  const kq = docDongRef(`r ${A} r ${B}\r\n\r\nr2 ${B} r2 ${SHA_RONG}\r\n`);
  assert.deepEqual(kq.map((x) => x.loai), ['cap-nhat', 'nhanh-moi']);
});

test('Skip scanning on empty stdin', () => {
  assert.deepEqual(docDongRef(''), []);
});
