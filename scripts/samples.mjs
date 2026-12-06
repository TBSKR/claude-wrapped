#!/usr/bin/env node
// Step 4a: write small samples of the typed prompts for the Claude session to read. Never the whole history.
// Each line: "YYYY-MM-DD HH:MM | text". A line break inside a prompt shows as " ⏎ ". A long prompt is cut at 300
// characters and ends with " [cut]". A quote must be a part of one line, without the ⏎ mark and without [cut].
// Usage: node samples.mjs --ws <workspace> [--per-month 40]
import fs from 'node:fs';
import path from 'node:path';
import { args, workspace, readPrompts } from './lib.mjs';

const a = args();
const W = workspace(a);
const PER = Number(a['per-month'] || 40);
const out = path.join(W.ws, 'samples');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'months'), { recursive: true });

const rows = readPrompts(W.data).filter((o) => !o.text.startsWith('/'));
if (!rows.length) { console.log('samples: no typed prompt in the data; the quote slides will drop'); process.exit(0); }
const usable = (o) => o.text.length >= 12 && !/^\[Pasted text/.test(o.text);
const line = (o) => { const t = o.text.replace(/\r?\n/g, ' ⏎ '); return `${o.local} | ${t.length > 300 ? t.slice(0, 300) + ' [cut]' : t}`; };
const write = (name, list) => { fs.writeFileSync(path.join(out, name), list.map(line).join('\n') + '\n'); return list.length; };

const counts = {};
counts['firsts.txt'] = write('firsts.txt', rows.slice(0, 8));
counts['lasts.txt'] = write('lasts.txt', rows.filter(usable).slice(-8));
counts['wrapped.txt'] = write('wrapped.txt', rows.filter((o) => /\bwrapped\b/i.test(o.text)).slice(-20));
// each month: an even spread over the month, so no single day fills the sample
const byMonth = {};
for (const o of rows.filter(usable)) (byMonth[o.local.slice(0, 7)] ||= []).push(o);
let months = 0;
for (const [m, list] of Object.entries(byMonth)) {
  const step = Math.max(1, list.length / PER);
  const pick = [];
  for (let i = 0; i < list.length && pick.length < PER; i += step) pick.push(list[Math.floor(i)]);
  write(`months/${m}.txt`, pick);
  months++;
}
console.log(`samples: ${months} month files with up to ${PER} prompts each, ${counts['firsts.txt']} firsts, ${counts['lasts.txt']} lasts, ${counts['wrapped.txt']} that mention "wrapped"`);
console.log(`samples: ${out}`);
