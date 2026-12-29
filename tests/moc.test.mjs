import { test } from 'node:test';
import assert from 'node:assert/strict';
import { thayVungMoc, layVungMoc, MOC_DAU, MOC_CUOI } from '../lib/moc.mjs';

test('Append a managed block without losing existing text', () => {
  const kq = thayVungMoc('Luật riêng của tôi\n', 'A');
  assert.equal(kq, `Luật riêng của tôi\n\n${MOC_DAU}\nA\n${MOC_CUOI}\n`);
});

test('Write only the managed block in empty files', () => {
  assert.equal(thayVungMoc('', 'A'), `${MOC_DAU}\nA\n${MOC_CUOI}\n`);
});

test('Replace only the marked region', () => {
  const cu = `đầu\n${MOC_DAU}\ncũ\n${MOC_CUOI}\ncuối\n`;
  assert.equal(thayVungMoc(cu, 'mới'), `đầu\n${MOC_DAU}\nmới\n${MOC_CUOI}\ncuối\n`);
});

test('Produce identical output on repeated runs', () => {
  const mot = thayVungMoc('x\n', 'B');
  assert.equal(thayVungMoc(mot, 'B'), mot);
});

test('Read back the marked content', () => {
  assert.equal(layVungMoc(thayVungMoc('x', 'nội dung\nhai dòng')), 'nội dung\nhai dòng');
  assert.equal(layVungMoc('không có mốc'), null);
});

test('Normalize CRLF for comparison', () => {
  const cu = `a\r\n${MOC_DAU}\r\ncũ\r\n${MOC_CUOI}\r\n`;
  assert.equal(layVungMoc(cu), 'cũ');
});
