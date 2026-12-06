#!/usr/bin/env node
// Step 4b: check the quotes that the Claude session picked, and register the good ones as facts.
// Input: <workspace>/data/quotes-picked.json, a list of { slot, ts: "YYYY-MM-DD HH:MM", quote, word? }.
// A quote passes only when it is an exact part of a prompt typed in that local minute. Nothing is corrected
// or translated. This script prints slots, times and reasons, never the text of a quote.
// Exit 1 when a pick fails: fix it or remove it, then run again. A slot with no pick drops its slide at build.
// Usage: node quotes.mjs --ws <workspace>
import fs from 'node:fs';
import path from 'node:path';
import { args, workspace, readPrompts, readJSON, writeFacts } from './lib.mjs';
import { derive } from './derive.mjs';

// slot: [most picks, most characters, most words, what the story does with it]
export const SLOTS = {
  first: [1, 160, 40, 'the first typed prompt of the year, typed out on the day-one slide'],
  dayone2: [1, 90, 12, 'a short line from the same day, set big under day one'],
  title: [1, 70, 14, 'the title of the book: a line that names the year'],
  chapter: [8, 180, 40, 'one page per month on the tear-off pad, in time order'],
  ending: [1, 120, 24, 'the last slide: a prompt typed out, best the one that asked for this Wrapped'],
  extra: [6, 120, 24, 'more lines for the stream on the cover'],
};

const W = workspace(args());
const pickFile = path.join(W.data, 'quotes-picked.json');
const picks = readJSON(pickFile, null);
if (!picks) { console.log(`quotes: no ${pickFile}; the quote slides will drop`); writeFacts(W.data, 'quotes', []); derive(W.data, W.config); process.exit(0); }

if (!Array.isArray(picks)) { console.error('quotes: quotes-picked.json must be a list of { slot, ts, quote, word? }'); process.exit(1); }
const byMinute = new Map();
for (const o of readPrompts(W.data)) (byMinute.get(o.local) || byMinute.set(o.local, []).get(o.local)).push(o);

const facts = [], fails = [], used = {};
const ok = [];
for (const [i, p] of picks.entries()) {
  const tag = `#${i + 1} ${p.slot || '?'} ${p.ts || '?'}`;
  const spec = SLOTS[p.slot];
  if (!spec) { fails.push(`${tag}: unknown slot (use ${Object.keys(SLOTS).join(', ')})`); continue; }
  if (typeof p.quote !== 'string' || p.quote.trim().length < 3) { fails.push(`${tag}: the quote is empty or shorter than 3 characters`); continue; }
  if (p.quote !== p.quote.trim()) { fails.push(`${tag}: the quote starts or ends with a space`); continue; }
  if (/⏎|\[cut\]/.test(p.quote)) { fails.push(`${tag}: the quote holds a mark of the sample (⏎ or [cut])`); continue; }
  if (p.quote.length > spec[1]) { fails.push(`${tag}: ${p.quote.length} characters, the most for this slot is ${spec[1]}`); continue; }
  if (p.quote.split(/\s+/).length > spec[2]) { fails.push(`${tag}: too many words, the most for this slot is ${spec[2]}`); continue; }
  const hit = (byMinute.get(p.ts) || []).find((o) => o.text.includes(p.quote));
  if (!hit) { fails.push(`${tag}: not an exact part of a prompt typed in that minute`); continue; }
  if (p.word && !p.quote.includes(p.word)) { fails.push(`${tag}: the word to mark is not a part of the quote`); continue; }
  used[p.slot] = (used[p.slot] || 0) + 1;
  if (used[p.slot] > spec[0]) { fails.push(`${tag}: more than ${spec[0]} picks for this slot`); continue; }
  ok.push({ ...p, ms: hit.ts, iso: hit.iso });
}
// chapters and extras get numbers in time order
const n = {};
for (const p of ok.sort((x, y) => x.ms - y.ms)) {
  const id = SLOTS[p.slot][0] > 1 ? `q.${p.slot}.${(n[p.slot] = (n[p.slot] || 0) + 1)}` : `q.${p.slot}`;
  facts.push({ id, value: p.quote, source: 'history.jsonl', period: p.ts, how: `exact part of the prompt at ${p.iso}, picked by the Claude session`, ms: p.ms });
  if (p.word) facts.push({ id: id + '.word', value: p.word, source: 'your pick', period: p.ts, how: 'the word that the pen marks; a part of the quote' });
}
writeFacts(W.data, 'quotes', facts);
fs.writeFileSync(path.join(W.data, 'quotes-verified.json'), JSON.stringify({ ok: ok.length, fails }, null, 1));
const dv = derive(W.data, W.config);
for (const s of Object.keys(SLOTS)) console.log(`quotes: ${s.padEnd(8)} ${picks.filter((p) => p.slot === s).length} picked, ${ok.filter((p) => p.slot === s).length} pass`);
for (const f of fails) console.log('FAIL', f);
console.log(`quotes: ${picks.length} picks, ${ok.length} pass, ${fails.length} fail; ${dv} derived facts`);
process.exit(fails.length ? 1 : 0);
