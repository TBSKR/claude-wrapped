#!/usr/bin/env node
// Step 5: the look picker. It builds the person's own story once, shoots their cover and two of their own slides
// in every look (headless, 390x844), and lays the shots out on one contact sheet: <ws>/sheet/contact-sheet.png.
// The sheet holds the person's own data: it stays in the workspace.
// Usage: node picker.mjs --ws <workspace> [--open]      render the sheet (and open it with --open)
//        node picker.mjs --ws <workspace> --pick <look>  record the pick in config.json
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, execFile } from 'node:child_process';
import { args, workspace, saveConfig, playwright, STORY, SKILL } from './lib.mjs';

const a = args();
const W = workspace(a);
const LOOKS = fs.existsSync(path.join(STORY, 'themes')) ? fs.readdirSync(path.join(STORY, 'themes')).filter((f) => f.endsWith('.js') && !f.startsWith('_')).map((f) => f.slice(0, -3)).sort() : [];
if (!LOOKS.length) { console.error('picker: the skill has no looks in story/themes'); process.exit(1); }

if (a.pick) {
  const look = String(a.pick).toLowerCase();
  if (!LOOKS.includes(look)) { console.error(`picker: there is no look "${look}". Looks: ${LOOKS.join(', ')}`); process.exit(1); }
  W.config.theme = look;
  saveConfig(W);
  console.log(`pick: ${look} (saved in ${W.cfgFile})`);
  process.exit(0);
}

// the voice look first (it is the default), then the rest by name; the packs can set their own order
let order = ['voice', ...LOOKS.filter((l) => l !== 'voice')].filter((l) => LOOKS.includes(l));
const out = path.join(W.ws, 'sheet');
const build = path.join(out, 'build');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'shots'), { recursive: true });
execFileSync(process.execPath, [path.join(SKILL, 'scripts', 'build.mjs'), '--ws', W.ws, '--out', build, '--theme', order[0]], { stdio: ['ignore', 'ignore', 'inherit'] });

const { chromium } = await playwright(W.ws);
const browser = await chromium.launch();
const errors = [];
const url = 'file://' + path.join(build, 'index.html');
const probe = await browser.newPage({ viewport: { width: 390, height: 844 } });
await probe.goto(url + '?shot');
await probe.waitForFunction(() => window.Wrapped?.story?.slides?.length);
const slides = await probe.evaluate(() => Wrapped.story.slides.map((s) => ({ id: s.id, beats: s.beats.length })));
const packs = await probe.evaluate(() => (Wrapped.lookNames ? Wrapped.lookNames().map((n) => [n, Wrapped.looks[n].label || n]) : null));
await probe.close();
const label = Object.fromEntries(packs || []);
if (packs && packs.length) order = packs.map(([n]) => n).filter((n) => LOOKS.includes(n));
// the cover and two slides of the person's own story: the first two of these that the build kept
const PREFER = ['climb', 'clock', 'days', 'words', 'commits', 'models', 'manners', 'tokens', 'share'];
const picks = [slides.findIndex((s) => s.id === 'cover'), ...PREFER.map((id) => slides.findIndex((s) => s.id === id)).filter((i) => i >= 0).slice(0, 2)].filter((i) => i >= 0);

const shots = {};
for (const look of order) {
  shots[look] = [];
  for (const i of picks) {
    const s = slides[i];
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
    page.on('pageerror', (e) => errors.push(`${look}/${s.id}: ${e}`));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`${look}/${s.id}: ${m.text()}`); });
    page.on('request', (r) => { if (!/^(file|data|blob):/.test(r.url())) errors.push(`${look}/${s.id}: outside request`); });
    await page.goto(`${url}?shot&theme=${look}&s=${i + 1}&beat=${s.beats - 1}`);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(2400);
    const f = path.join(out, 'shots', `${look}-${s.id}.png`);
    await page.screenshot({ path: f });
    await page.close();
    shots[look].push(path.basename(f));
  }
}

// the sheet: one block per look, three shots side by side, the name of the look above them
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const blocks = order.map((look, k) => `<section><h2><b>${k + 1}</b> ${esc(look)}${label[look] && label[look].toLowerCase() !== look ? ` <small>${esc(label[look])}</small>` : ''}${look === 'voice' ? ' <small>default</small>' : ''}</h2><div>${shots[look].map((f) => `<img src="shots/${esc(f)}">`).join('')}</div></section>`).join('');
fs.writeFileSync(path.join(out, 'index.html'), `<!doctype html><meta charset="utf-8"><title>Pick a look</title>
<style>body{margin:0;padding:28px;background:#111;color:#eee;font:600 15px/1.3 -apple-system,system-ui,sans-serif}
h1{margin:0 0 4px;font-size:26px}p{margin:0 0 22px;color:#aaa}main{display:grid;grid-template-columns:repeat(2,max-content);gap:26px 30px}
h2{margin:0 0 8px;font-size:19px;text-transform:capitalize}h2 b{display:inline-block;min-width:26px;color:#888}h2 small{font-size:12px;color:#888;text-transform:none}
section div{display:flex;gap:6px}img{width:195px;height:422px;border-radius:10px;display:block}</style>
<h1>Pick a look</h1><p>Your own cover and two of your own slides, in each look. The story and the facts stay the same; only the look changes.</p><main>${blocks}</main>`);
const sheet = await browser.newPage({ viewport: { width: 1300, height: 900 }, deviceScaleFactor: 1 });
await sheet.goto('file://' + path.join(out, 'index.html'));
await sheet.waitForFunction(() => [...document.images].every((i) => i.complete));
const png = path.join(out, 'contact-sheet.png');
await sheet.screenshot({ path: png, fullPage: true });
await browser.close();

console.log(`picker: ${order.length} looks x ${picks.length} slides (${picks.map((i) => slides[i].id).join(', ')}), console errors ${errors.length}`);
for (const e of errors.slice(0, 10)) console.log('  ', e.slice(0, 200));
console.log(`sheet: ${png}`);
console.log(`looks: ${order.join(', ')}`);
console.log(`next: ask the person for a look, then run picker.mjs --ws "${W.ws}" --pick <look>`);
if (a.open) execFile('open', [png], () => {});
process.exit(errors.length ? 1 : 0);
