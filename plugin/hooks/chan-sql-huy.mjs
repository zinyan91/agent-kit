import { timLenhHuy } from './lib/sql-huy.mjs';

let dauVao = '';
for await (const manh of process.stdin) dauVao += manh;

let sql = '';
try {
  sql = String(JSON.parse(dauVao)?.tool_input?.query ?? '');
} catch {
  process.exit(0);
}

const thay = timLenhHuy(sql);
if (thay.length) {
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'deny',
        permissionDecisionReason:
          `DESTRUCTIVE SQL BLOCKED: ${thay.join(', ')}.\n\n` +
          'Preserve production data in migrations. If deletion is essential: ' +
          '(1) create a backup branch, (2) back up using CREATE TABLE <table>_backup_YYYYMMDD AS SELECT * FROM <table>, ' +
          '(3) obtain user confirmation, (4) have the user run it in Supabase SQL Editor. This hook has no override.',
      },
    }),
  );
}
