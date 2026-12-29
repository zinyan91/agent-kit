#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const URL_KIT = process.env.AGENT_KIT_GIT_URL || 'https://github.com/zinyan91/agent-kit';
const nhaKit = path.join(process.env.AGENT_KIT_NHA || os.homedir(), '.agent-kit');

const dung = (thongDiep) => {
  console.error(`[agent-kit] ${thongDiep}`);
  process.exit(1);
};

if (Number(process.versions.node.split('.')[0]) < 18) dung(`Node 18 or later required. Installed: ${process.version}.`);
if (spawnSync('git', ['--version'], { stdio: 'ignore' }).status !== 0) dung('Git missing. Install Git for Windows and retry.');

const chayGit = (...doiSo) => {
  const kq = spawnSync('git', doiSo, { stdio: 'inherit' });
  if (kq.status !== 0) dung(`git ${doiSo.join(' ')} failed (exit code ${kq.status}). Check GitHub authentication (gh auth login) and network connectivity.`);
};

let trang = null;
try {
  trang = fs.lstatSync(nhaKit);
} catch {}

if (!trang) {
  console.log(`[agent-kit] cloning into ${nhaKit}`);
  chayGit('clone', '--depth', '1', URL_KIT, nhaKit);
} else if (trang.isSymbolicLink()) {
  console.log(`[agent-kit] ${nhaKit} is a source junction, skipping pull`);
} else if (fs.existsSync(path.join(nhaKit, '.git'))) {
  console.log(`[agent-kit] updating ${nhaKit}`);
  chayGit('-C', nhaKit, 'pull', '--ff-only');
} else dung(`${nhaKit} exists but is not a kit clone. Rename or remove it before retrying.`);

const kq = spawnSync(process.execPath, [path.join(nhaKit, 'install.mjs'), ...process.argv.slice(2)], { stdio: 'inherit' });
process.exit(kq.status ?? 1);
