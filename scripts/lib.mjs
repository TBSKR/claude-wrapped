// Shared helpers for the claude-wrapped scripts. No network call anywhere.
// Every script takes --ws <workspace>. The workspace holds the data of one person; the skill folder holds none.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import readline from 'node:readline';
import { createRequire } from 'node:module';

export const SKILL = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
export const STORY = path.join(SKILL, 'story');
export const HOME = os.homedir();

// --name value and --flag arguments
export function args(argv = process.argv.slice(2)) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) { out._.push(a); continue; }
    const k = a.slice(2), v = argv[i + 1];
    if (v === undefined || v.startsWith('--')) out[k] = true;
    else { (out[k] === undefined ? (out[k] = v) : Array.isArray(out[k]) ? out[k].push(v) : (out[k] = [out[k], v])); i++; }
  }
  return out;
}

export const expand = (p) => path.resolve(String(p).replace(/^~(?=$|\/)/, HOME));

// the workspace: --ws, or WRAPPED_WS
export function workspace(a = args()) {
  const w = a.ws || process.env.WRAPPED_WS;
  if (!w) { console.error('Give the workspace: --ws <folder> (made by init.mjs)'); process.exit(2); }
  const ws = expand(w);
  const cfgFile = path.join(ws, 'config.json');
  if (!fs.existsSync(cfgFile)) { console.error(`No config.json in ${ws}. Run init.mjs first.`); process.exit(2); }
  const config = JSON.parse(fs.readFileSync(cfgFile, 'utf8'));
  const data = path.join(ws, 'data');
  return { ws, config, data, cfgFile, dist: path.join(ws, 'dist') };
}

export function saveConfig(w) { fs.writeFileSync(w.cfgFile, JSON.stringify(w.config, null, 2) + '\n'); }

export const pad = (n) => String(n).padStart(2, '0');
export const localDay = (t) => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
export const localMonth = (t) => localDay(t).slice(0, 7);
export const localMinute = (t) => { const d = new Date(t); return `${localDay(t)} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };

export async function* lines(file) {
  const rl = readline.createInterface({ input: fs.createReadStream(file, { encoding: 'utf8' }), crlfDelay: Infinity });
  for await (const l of rl) yield l;
}

export const readJSON = (f, fallback) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : fallback);

// facts.json: a list of { id, value, source, period, how, owner }. Each script owns its own rows.
export function writeFacts(data, owner, rows) {
  const file = path.join(data, 'facts.json');
  const old = readJSON(file, []);
  const kept = old.filter((f) => f.owner !== owner);
  fs.writeFileSync(file, JSON.stringify([...kept, ...rows.map((r) => ({ ...r, owner }))], null, 1));
  return kept.length + rows.length;
}

// prompts of the year, as collect wrote them: { ts, iso, local, project, text }
export function readPrompts(data) {
  const dir = path.join(data, 'prompts');
  if (!fs.existsSync(dir)) return [];
  const rows = [];
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.jsonl')).sort()) {
    for (const l of fs.readFileSync(path.join(dir, f), 'utf8').split('\n')) if (l) rows.push(JSON.parse(l));
  }
  return rows;
}

// a term list: one term per line; lines that start with # are comments
export function readTerms(file) {
  if (!fs.existsSync(file)) return [];
  return fs.readFileSync(file, 'utf8').split('\n').map((s) => s.trim()).filter((s) => s && !s.startsWith('#'));
}
// short terms (3 letters or less, or with digits) match case exactly; longer ones ignore case
export function termRe(t) {
  const e = t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return /^[A-Za-z]{1,3}$/.test(t) || /\d/.test(t) ? new RegExp(`(^|[^A-Za-z0-9])${e}($|[^A-Za-z0-9])`) : new RegExp(`(^|[^A-Za-z0-9])${e}($|[^A-Za-z0-9])`, 'i');
}

// Playwright: from the workspace first (npm install there), then from the skill folder
export async function playwright(ws) {
  for (const base of [path.join(ws, 'package.json'), path.join(SKILL, 'package.json')]) {
    try { return createRequire(base)('playwright'); } catch {}
  }
  try { return await import('playwright'); } catch {}
  console.error(`Playwright is missing. Run once:\n  npm install --prefix "${ws}" playwright && npx --prefix "${ws}" playwright install chromium`);
  process.exit(2);
}

// the Claude config folders: ~/.claude, $CLAUDE_CONFIG_DIR and any from config.json, deduped by real path
export function claudeDirs(config) {
  const list = [path.join(HOME, '.claude'), process.env.CLAUDE_CONFIG_DIR, ...(config.claudeDirs || [])].filter(Boolean).map(expand);
  const seen = new Set(), out = [];
  for (const d of list) {
    if (!fs.existsSync(d)) continue;
    const r = fs.realpathSync(d);
    if (seen.has(r)) continue;
    seen.add(r);
    out.push(d);
  }
  return out;
}
// one file or folder inside each Claude folder, deduped by real path (a folder may link to another)
export function inClaudeDirs(config, name) {
  const seen = new Set(), out = [];
  for (const d of claudeDirs(config)) {
    const p = path.join(d, name);
    if (!fs.existsSync(p)) continue;
    const r = fs.realpathSync(p);
    if (seen.has(r)) continue;
    seen.add(r);
    out.push(r);
  }
  return out;
}
