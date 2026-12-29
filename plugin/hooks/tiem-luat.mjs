import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ghepLuat, docLuatChoMay } from './lib/luat.mjs';

const thuMucKit = process.env.AGENT_KIT_DIR || path.join(process.env.AGENT_KIT_NHA || os.homedir(), '.agent-kit');
const thuMucLuat = path.join(thuMucKit, 'rules');
const tenMay = (process.env.AGENT_KIT_TEN_MAY || os.hostname()).toUpperCase();

if (!fs.existsSync(thuMucLuat)) {
  process.stdout.write(
    `[agent-kit] Missing ${thuMucLuat} — shared rules NOT loaded. ` +
      'Run `npx -y github:zinyan91/agent-kit` (client) or `node <kit>/install.mjs` (source).\n',
  );
  process.exit(0);
}

process.stdout.write(
  `# Shared rules (agent-kit — source: ${thuMucLuat}, host ${tenMay})\n\n` +
    'Applies across repositories. Local AGENTS.md or CLAUDE.md rules supplement these and take precedence in conflicts.\n\n' +
    `${ghepLuat(docLuatChoMay(thuMucLuat, tenMay))}\n`,
);
