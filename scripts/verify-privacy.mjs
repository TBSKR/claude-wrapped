#!/usr/bin/env node
// Step 6: check the rendered text of every slide, the share card and the whole built page for private data.
// The terms come from <workspace>/data/private-terms.txt (step 3) and data/share-forbidden.txt (card only).
// The share card may hold no quote. The output shows the first letters and the length of a hit, never a whole term.
// Usage: node verify-privacy.mjs --ws <workspace> [--dist <folder>]
import fs from 'node:fs';
import path from 'node:path';
import { args, workspace, readTerms, termRe, playwright } from './lib.mjs';

const a = args();
const W = workspace(a);
const html = path.join(a.dist ? path.resolve(a.dist) : W.dist, 'index.html');
if (!fs.existsSync(html)) { console.error(`verify-privacy: ${html} is missing. Run build.mjs first.`); process.exit(1); }
const termFile = path.join(W.data, 'private-terms.txt');
if (!fs.existsSync(termFile)) { console.error('verify-privacy: data/private-terms.txt is missing. Run privacy.mjs first.'); process.exit(1); }
const terms = readTerms(termFile);
const shareTerms = readTerms(path.join(W.data, 'share-forbidden.txt'));

export const PATTERNS = [
  ['email', /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/],
  ['phone', /(\+\d{1,3}[\s-]?\(?\d{1,4}\)?[\s-]?\d{3,4}[\s-]?\d{3,4}\b|\b06[\s-]?\d{8}\b)/],
  ['iban', /\b[A-Z]{2}\d{2}[A-Z]{4}\d{6,}/],
  ['key', /\b(sk-[A-Za-z0-9_-]{6,}|sk_[A-Za-z0-9]{6,}|ghp_[A-Za-z0-9]{6,}|gho_[A-Za-z0-9]{6,}|github_pat_[A-Za-z0-9_]{6,}|hf_[A-Za-z0-9]{6,}|AIza[0-9A-Za-z_-]{6,}|GOCSP[X]-|xox[bpas]-|AKIA[0-9A-Z]{12,}|glpat-[A-Za-z0-9_-]{6,})/],
  ['street', /\b[A-Z][a-z]+(straat|laan|gracht|kade|plein|weg|dijk|strasse|straße)\s+\d+|\b\d+\s+[A-Z][a-z]+\s+(Street|St|Avenue|Ave|Road|Rd|Lane|Ln|Boulevard|Blvd|Drive|Dr)\b/],
  ['home path', /\/(Users|home)\/[a-z]/],
];
const termRes = terms.map((t) => [t, termRe(t)]);
const shareRes = shareTerms.map((t) => [t, termRe(t)]);
function scan(text, extra = []) {
  const hits = [];
  for (const [name, re] of PATTERNS) { const m = text.match(re); if (m) hits.push(`${name} (${m[0].length} chars)`); }
  for (const [t, re] of [...termRes, ...extra]) if (re.test(text)) hits.push(`term "${t.slice(0, 2)}…" (${t.length} chars)`);
  return hits;
}

const { chromium } = await playwright(W.ws);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.goto('file://' + html + '?verify');
await page.waitForFunction(() => window.Wrapped && document.querySelectorAll('section.slide').length > 0, null, { timeout: 15000 }).catch(() => {});
const slides = await page.evaluate(() => [...document.querySelectorAll('section.slide')].map((s) => {
  const attrs = [...s.querySelectorAll('[aria-label],[alt],[title]')].map((e) => [e.getAttribute('aria-label'), e.getAttribute('alt'), e.getAttribute('title')].filter(Boolean).join(' ')).join(' ');
  const card = s.querySelector('[data-card-text]');
  return { id: s.dataset.id, text: s.textContent + ' ' + attrs, card: card ? card.textContent : null, cardQuotes: card ? card.querySelectorAll('[data-quote]').length : 0 };
}));
await browser.close();

let bad = 0, cards = 0;
for (const s of slides) {
  const hits = scan(s.text);
  bad += hits.length;
  console.log(`${hits.length ? 'FAIL' : 'ok  '} story  ${s.id}${hits.length ? '  ' + hits.join('; ') : ''}`);
  if (s.card !== null) {
    cards++;
    const ch = scan(s.card, shareRes);
    if (s.cardQuotes) ch.push(`the share card holds ${s.cardQuotes} quote(s)`);
    bad += ch.length;
    console.log(`${ch.length ? 'FAIL' : 'ok  '} card   ${s.id} (${s.card.trim().split(/\s+/).length} words)${ch.length ? '  ' + ch.join('; ') : ''}`);
  }
}
const raw = fs.readFileSync(html, 'utf8');
const rawHits = scan(raw);
bad += rawHits.length;
console.log(`${rawHits.length ? 'FAIL' : 'ok  '} the whole built page (${(raw.length / 1024).toFixed(0)} KB)${rawHits.length ? '  ' + rawHits.join('; ') : ''}`);
if (!cards) { console.log('FAIL no share card found ([data-card-text])'); bad++; }
console.log(`\nslides ${slides.length}, share cards ${cards}, private terms ${terms.length} + ${shareTerms.length} card-only, problems ${bad}`);
if (bad) console.log('A term hit: remove the quote that holds it (quotes-picked.json), or remove the term from the list if it may show.');
process.exit(bad ? 1 : 0);
