import { test } from 'node:test';
import assert from 'node:assert/strict';
import { timCachVuotHook } from '../plugin/hooks/lib/vuot-hook.mjs';

const chan = (lenh) => assert.ok(timCachVuotHook(lenh), `expected block: ${lenh}`);
const qua = (lenh) => assert.equal(timCachVuotHook(lenh), null, `expected allow: ${lenh}`);

test('Block git push --no-verify in any position', () => {
  chan('git push --no-verify');
  chan('git push origin main --no-verify');
  chan('cd D:/x && git push --no-verify origin HEAD');
});

test('Block core.hooksPath bypasses', () => {
  chan('git -c core.hooksPath=/dev/null push');
  chan('git config core.hooksPath .githooks');
  chan('git config --local core.hooksPath ""');
  chan('git config --global --unset core.hooksPath');
});

test('Allow dry runs with push -n', () => {
  qua('git push -n origin main');
});

test('Allow ordinary commands', () => {
  qua('git push origin main');
  qua('git commit -m "no-verify trong thông điệp"');
  qua('npm run build');
  qua('git config user.name x');
  qua('git config --get core.hooksPath');
});
