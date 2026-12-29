import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { nhanVai, quyetDinhNhaKit } from '../lib/vai.mjs';

const KIT = path.join('D:', 'agent-kit');
const NHA_KIT = path.join('C:', 'Users', 'u', '.agent-kit');

test('Treat only the ~/.agent-kit checkout as a client', () => {
  assert.equal(nhanVai(NHA_KIT, NHA_KIT.toUpperCase()), 'dung');
  assert.equal(nhanVai(KIT, NHA_KIT), 'nguon');
});

test('Create or retain the source junction and report conflicting targets', () => {
  assert.equal(quyetDinhNhaKit({ loai: 'khong-co' }, KIT).loai, 'tao');
  assert.equal(quyetDinhNhaKit({ loai: 'junction', dichJunction: KIT + path.sep }, KIT).loai, 'giu');
  assert.equal(quyetDinhNhaKit({ loai: 'junction', dichJunction: 'E:\khac' }, KIT).loai, 'xung-dot');
  assert.equal(quyetDinhNhaKit({ loai: 'thu-muc' }, KIT).loai, 'xung-dot');
  assert.equal(quyetDinhNhaKit({ loai: 'tep' }, KIT).loai, 'xung-dot');
});
