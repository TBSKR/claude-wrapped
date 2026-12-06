#!/usr/bin/env node
// Step 6: build the story into <workspace>/dist/index.html, with the facts it uses inlined, plus fonts and audio.
// A slide whose facts are missing drops out with one log line. A missing source never fails the build.
// Each slide names its facts in comments:
//   /* @facts a b */      needed: a missing one drops the slide (ids in f('...'), q('...'), fmt('...'), val('...') count too)
//   /* @optional a b.* */ inlined when present; a trailing * matches every id with that start
//   /* @need id>=N */     the slide drops when the value is below N
// Looks: every pack in story/themes/ (<name>.js + <name>.css) goes into the build, so ?theme=<name> can switch.
// --theme <name> (else the pick in config.json, else voice) sets the look that opens without ?theme.
// Usage: node build.mjs --ws <workspace> [--theme <look>] [--out <folder>]
import fs from 'node:fs';
import path from 'node:path';
import { args, workspace, STORY, readJSON } from './lib.mjs';

const a = args();
const W = workspace(a);
const DIST = a.out ? path.resolve(a.out) : W.dist;
const read = (p) => fs.readFileSync(p, 'utf8');
const factsFile = path.join(W.data, 'facts.json');
if (!fs.existsSync(factsFile)) { console.error('build: data/facts.json is missing. Run collect.mjs first.'); process.exit(1); }
const year = String(W.config.year);
const META = [{ id: 'meta.year', value: Number(year), source: 'definition', period: year, how: 'the year this Wrapped covers' }];
const byId = new Map([...readJSON(factsFile, []), ...META].map((f) => [f.id, f]));

// ---------- the slides that the facts can carry ----------
const slideDir = path.join(STORY, 'slides');
const all = fs.readdirSync(slideDir).filter((f) => f.endsWith('.js')).sort();
const keep = [], dropped = [], used = new Map();
const globs = (list) => list.map((p) => (p.endsWith('*') ? (id) => id.startsWith(p.slice(0, -1)) : (id) => id === p));
for (const file of all) {
  const src = read(path.join(slideDir, file));
  if (file.startsWith('00-')) { keep.push(file); continue; }
  const list = (tag) => [...src.matchAll(new RegExp(`@${tag}\\s+(.*?)\\*/`, 'g'))].flatMap((m) => m[1].trim().split(/\s+/));
  const optional = globs(list('optional'));
  const isOpt = (id) => optional.some((g) => g(id));
  const need = new Set(list('facts'));
  for (const m of src.matchAll(/\b(?:f|q|fmt|val)\(\s*['"]([A-Za-z0-9_.\-]+)['"]/g)) need.add(m[1]);
  const required = [...need].filter((id) => !isOpt(id) || list('facts').includes(id));
  const missing = required.filter((id) => !byId.has(id));
  if (missing.length) { dropped.push(`drop ${file}: no fact ${missing[0]}${missing.length > 1 ? ` (and ${missing.length - 1} more)` : ''}`); continue; }
  const low = list('need').map((c) => c.match(/^([A-Za-z0-9_.\-]+)>=(-?\d+(?:\.\d+)?)$/)).filter(Boolean).find(([, id, n]) => !byId.has(id) || !(Number(byId.get(id).value) >= Number(n)));
  if (low) { dropped.push(`drop ${file}: ${low[1]} is ${byId.has(low[1]) ? byId.get(low[1]).value : 'missing'}, the slide needs ${low[2]} or more`); continue; }
  keep.push(file);
  for (const id of required) used.set(id, byId.get(id));
  for (const [id, f] of byId) if (isOpt(id)) used.set(id, f);
}
const inlined = {};
for (const [id, f] of [...used].sort((x, y) => x[0].localeCompare(y[0]))) {
  if (!f.source || !f.period || !f.how) { console.error(`build: fact ${id} lacks source, period or how`); process.exit(1); }
  inlined[id] = { value: f.value, source: f.source, period: f.period, how: f.how };
}
if (!keep.some((f) => !f.startsWith('00-'))) console.log('build: no slide has its facts; the story is empty. Check the collect output.');

// ---------- the looks: a pack is story/themes/<name>.js; a file that starts with _ is shared by the looks ----------
const themeDir = path.join(STORY, 'themes');
const themeAll = fs.existsSync(themeDir) ? fs.readdirSync(themeDir).sort() : [];
const LOOKS = themeAll.filter((f) => f.endsWith('.js') && !f.startsWith('_')).map((f) => f.slice(0, -3));
const THEME = String(a.theme || W.config.theme || 'voice');
if (LOOKS.length && !LOOKS.includes(THEME)) { console.error(`build: there is no look "${THEME}". Looks: ${LOOKS.join(', ')}`); process.exit(1); }

// ---------- the page ----------
const cssFiles = [path.join(STORY, 'style.css'), ...keep.map((f) => path.join(slideDir, f.replace(/\.js$/, '.css'))), ...themeAll.filter((f) => f.endsWith('.css')).map((f) => path.join(themeDir, f))].filter(fs.existsSync);
const js = [`window.__LOOK = ${JSON.stringify(THEME)};`, read(path.join(STORY, 'engine.js')), ...themeAll.filter((f) => f.endsWith('.js')).map((f) => `// themes/${f}\n` + read(path.join(themeDir, f))), ...keep.map((f) => `// ${f}\n` + read(path.join(slideDir, f))), 'Wrapped.mount();'].join('\n;\n');
const css = cssFiles.map(read).join('\n');

fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });
for (const d of ['fonts', 'audio']) if (fs.existsSync(path.join(STORY, d))) fs.cpSync(path.join(STORY, d), path.join(DIST, d), { recursive: true });

const html = read(path.join(STORY, 'index.html'))
  .replace(/Claude Wrapped \d{4}/g, `Claude Wrapped ${year}`)
  .replace('/*STYLE*/', () => css)
  .replace('/*FACTS*/', () => JSON.stringify(inlined).replace(/</g, '\\u003c'))
  .replace('/*SCRIPT*/', () => js);
fs.writeFileSync(path.join(DIST, 'index.html'), html);
for (const d of dropped) console.log('build:', d);
console.log(`build: ${path.join(DIST, 'index.html')} (${(html.length / 1024).toFixed(0)} KB), ${keep.length - 1} slides, ${dropped.length} dropped, ${Object.keys(inlined).length} facts inlined, look ${THEME}${LOOKS.length ? ` (${LOOKS.length} looks)` : ''}`);
