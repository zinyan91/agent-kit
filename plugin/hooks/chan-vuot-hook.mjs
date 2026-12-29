import { timCachVuotHook } from './lib/vuot-hook.mjs';

let dauVao = '';
for await (const manh of process.stdin) dauVao += manh;

let lenh = '';
try {
  lenh = String(JSON.parse(dauVao)?.tool_input?.command ?? '');
} catch {
  process.exit(0);
}

const cach = timCachVuotHook(lenh);
if (cach) {
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'deny',
        permissionDecisionReason:
          `BLOCKED: ${cach} bypasses pre-push checks (secret scan and build). ` +
          'Resolve the reported problem. Only the user may bypass this hook manually.',
      },
    }),
  );
}
