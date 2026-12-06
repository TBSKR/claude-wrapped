#!/usr/bin/env node
// Step 6: check every number and every quote that the built story shows. Exit 1 when:
//  - a digit or a number word appears in slide text outside a [data-fact] element (an untracked number),
//  - a [data-fact] element shows text that differs from its formatted fact value,
//  - a fact lacks source, period or method,
//  - a quote is not an exact part of a real prompt at the minute that its fact names,
//  - the page logs an error.
// Usage: node verify-facts.mjs --ws <workspace> [--dist <folder>]
import fs from 'node:fs';
import path from 'node:path';
import { args, workspace, readPrompts, playwright } from './lib.mjs';

const a = args();
const W = workspace(a);
const html = path.join(a.dist ? path.resolve(a.dist) : W.dist, 'index.html');
if (!fs.existsSync(html)) { console.error(`verify-facts: ${html} is missing. Run build.mjs first.`); process.exit(1); }

const byMinute = new Map();
for (const o of readPrompts(W.data)) (byMinute.get(o.local) || byMinute.set(o.local, []).get(o.local)).push(o.text);

const { chromium } = await playwright(W.ws);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('request', (r) => { if (!/^(file|data|blob):/.test(r.url())) errors.push('outside request: ' + r.url()); });
await page.goto('file://' + html + '?verify');
await page.waitForFunction(() => window.Wrapped && document.querySelectorAll('section.slide').length > 0, null, { timeout: 15000 }).catch(() => {});

const report = await page.evaluate(() => {
  if (!window.Wrapped) return [];
  const { FACTS, api } = window.Wrapped;
  return [...document.querySelectorAll('section.slide')].map((sec) => {
    const loose = [];
    const walker = document.createTreeWalker(sec, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const t = n.nodeValue;
      // a digit, or a number word from two up ("one" is too common in plain copy to count as a claim)
      if (!/\d/.test(t) && !/\b(two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|billion|dozen)\b/i.test(t)) continue;
      if (n.parentElement.closest('[data-fact], [data-free], script, style')) continue;
      loose.push(t.trim().length);
    }
    const facts = [...sec.querySelectorAll('[data-fact]')].map((el) => {
      const fid = el.dataset.fact, f = FACTS[fid];
      let expected = null;
      try { expected = el.hasAttribute('data-quote') ? String(f.value) : api.fmt(fid, el.dataset.fmt || ''); } catch { expected = null; }
      return { fid, match: expected !== null && el.textContent === expected, quote: el.hasAttribute('data-quote'), fact: f || null };
    });
    return { id: sec.dataset.id, loose, facts };
  });
});
await browser.close();

// the output names slides and fact ids, never the text of a quote or a prompt
let bad = 0, nFacts = 0, nQuotes = 0;
const usedIds = new Set();
for (const s of report) {
  const issues = [];
  for (const len of s.loose) issues.push(`a number in plain text, outside a fact (a text of ${len} characters)`);
  for (const x of s.facts) {
    usedIds.add(x.fid);
    if (!x.fact) { issues.push(`no entry for fact ${x.fid}`); continue; }
    if (!x.fact.source || !x.fact.period || !x.fact.how) issues.push(`fact ${x.fid} lacks source, period or method`);
    if (!x.match) issues.push(`fact ${x.fid} shows a text that differs from its value`);
    if (x.quote) {
      nQuotes++;
      if (!(byMinute.get(x.fact.period) || []).some((t) => t.includes(x.fact.value))) issues.push(`quote ${x.fid} is not an exact part of a prompt at ${x.fact.period}`);
    } else nFacts++;
  }
  bad += issues.length;
  console.log(`${issues.length ? 'FAIL' : 'ok  '} ${s.id.padEnd(14)} facts ${String(s.facts.length).padStart(3)}${issues.length ? '\n     ' + issues.join('\n     ') : ''}`);
}
if (!report.length) { console.log('FAIL the page shows no slide'); bad++; }
for (const e of errors) { console.log('page error:', e.slice(0, 200)); bad++; }
console.log(`\nslides ${report.length}, number facts shown ${nFacts}, quotes shown ${nQuotes}, distinct facts ${usedIds.size}, problems ${bad}`);
process.exit(bad ? 1 : 0);
