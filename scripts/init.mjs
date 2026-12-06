#!/usr/bin/env node
// Step 1: make the workspace of one person. The workspace is outside the skill folder and holds all their data.
// Usage: node init.mjs --year 2026 --git-root ~/Developer [--git-root ~/work] [--ws ~/claude-wrapped-2026]
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { args, expand, HOME, SKILL, claudeDirs } from './lib.mjs';

const a = args();
const year = Number(a.year || new Date().getFullYear());
if (!Number.isInteger(year) || year < 2023 || year > 2100) { console.error('init: --year must be a year, for example 2026'); process.exit(2); }
const roots = [a['git-root']].flat().filter((x) => x && x !== true).map(expand);
const ws = expand(a.ws || path.join(HOME, `claude-wrapped-${year}`));
if (ws === SKILL || ws.startsWith(SKILL + path.sep)) { console.error('init: the workspace must be outside the skill folder'); process.exit(2); }

fs.mkdirSync(path.join(ws, 'data'), { recursive: true });
const cfgFile = path.join(ws, 'config.json');
const old = fs.existsSync(cfgFile) ? JSON.parse(fs.readFileSync(cfgFile, 'utf8')) : {};
const config = { ...old, year, gitRoots: roots.length ? roots : old.gitRoots || [], theme: old.theme || null };
fs.writeFileSync(cfgFile, JSON.stringify(config, null, 2) + '\n');
if (!fs.existsSync(path.join(ws, 'package.json'))) fs.writeFileSync(path.join(ws, 'package.json'), JSON.stringify({ private: true, type: 'module' }, null, 2) + '\n');

// what this Mac has
const has = (cmd, argv) => { try { return execFileSync(cmd, argv, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return null; } };
let pw = null;
try { pw = JSON.parse(fs.readFileSync(path.join(ws, 'node_modules', 'playwright', 'package.json'), 'utf8')).version; } catch {}
console.log(`workspace   ${ws}`);
console.log(`year        ${year}`);
console.log(`git roots   ${config.gitRoots.length ? config.gitRoots.join(', ') : 'none (git is skipped)'}`);
for (const r of config.gitRoots) if (!fs.existsSync(r)) console.log(`            absent: ${r}`);
console.log(`claude dirs ${claudeDirs(config).length} found`);
console.log(`git user    ${has('git', ['config', '--global', 'user.email']) || has('git', ['config', '--global', 'user.name']) ? 'set' : 'absent: set gitNames or gitEmails in config.json, else git is skipped'}`);
console.log(`node        ${process.version}${Number(process.versions.node.split('.')[0]) < 18 ? '  (too old: use Node 18 or later)' : ''}`);
console.log(`playwright  ${pw || 'absent in the workspace'}`);
if (!pw) console.log(`\nInstall Playwright once (the only download):\n  npm install --prefix "${ws}" playwright && npx --prefix "${ws}" playwright install chromium`);
