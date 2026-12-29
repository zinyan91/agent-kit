import { test } from 'node:test';
import assert from 'node:assert/strict';
import { timLenhHuy } from '../plugin/hooks/lib/sql-huy.mjs';

test('Detect destructive SQL', () => {
  assert.deepEqual(timLenhHuy('drop table a'), ['DROP TABLE']);
  assert.deepEqual(timLenhHuy('DROP SCHEMA x cascade'), ['DROP SCHEMA']);
  assert.deepEqual(timLenhHuy('truncate a'), ['TRUNCATE']);
  assert.deepEqual(timLenhHuy('alter table a drop column b'), ['ALTER TABLE ... DROP COLUMN']);
  assert.deepEqual(timLenhHuy('delete from a'), ['DELETE FROM without WHERE']);
});

test('DELETE có WHERE thì cho qua', () => {
  assert.deepEqual(timLenhHuy('delete from a where id = 1'), []);
});

test('Check each statement for unqualified deletes', () => {
  assert.deepEqual(timLenhHuy('delete from a where id=1; delete from b'), ['DELETE FROM without WHERE']);
});

test('Ignore comments, strings and dollar-quoted function bodies', () => {
  assert.deepEqual(timLenhHuy("-- drop table a\nselect 'truncate'"), []);
  assert.deepEqual(timLenhHuy('/* drop table x */ select 1'), []);
  assert.deepEqual(timLenhHuy('create function f() returns void as $$ delete from a $$ language sql'), []);
});

test('Allow dropping policies, indexes and functions', () => {
  assert.deepEqual(timLenhHuy('drop policy p on a; drop index i; drop function f()'), []);
});
