#!/usr/bin/env node
// Count a small, generic set of phrases in the typed prompts of the year. A script counts; no model counts.
// Each pattern counts the prompts that match at least once (case-insensitive). English words only:
// a prompt in another language simply does not match. Collect runs this; it also runs alone.
import fs from 'node:fs';
import path from 'node:path';
import { readPrompts, writeFacts, args, workspace } from './lib.mjs';

export const PHRASES = [
  { id: 'better', label: 'better', re: /\bbetter\b/i },
  { id: 'wayBetter', label: 'way better', re: /\b(way|much|far|significantly|a lot) better\b/i },
  { id: 'perfect', label: 'perfect', re: /\bperfect(ly)?\b/i },
  { id: 'again', label: 'again', re: /\bagain\b/i },
  { id: 'wrong', label: 'wrong', re: /\bwrong\b/i },
  { id: 'simpler', label: 'simpler', re: /\b(simpler|simplify)\b/i },
  { id: 'fix', label: 'fix', re: /\bfix(es|ed)?\b/i },
  { id: 'please', label: 'please', re: /\b(please|pls|plz)\b/i },
  { id: 'thanks', label: 'thanks', re: /\b(thanks|thank you|thx)\b/i },
  { id: 'sorry', label: 'sorry', re: /\bsorry\b/i },
  { id: 'commit', label: 'commit', re: /\bcommit/i },
  { id: 'question', label: 'ends with a question mark', re: /\?\s*$/ },
];

// built-in Claude Code commands only: a custom command can carry a private name, so it is never shown.
// The list changes with Claude Code releases; a command that is not on it is simply not counted here.
export const BUILTIN = ['/goal', '/clear', '/compact', '/model', '/init', '/review', '/resume', '/loop', '/usage', '/cost', '/help', '/config', '/plan', '/context', '/agents', '/mcp', '/memory', '/status', '/rewind', '/export', '/btw', '/doctor', '/permissions', '/hooks', '/add-dir', '/ide', '/vim', '/fast', '/effort', '/schedule'];

export function countPhrases(data) {
  const rows = readPrompts(data);
  if (!rows.length) return writeFacts(data, 'phrases', []) && 0;
  const typed = rows.filter((o) => !o.text.startsWith('/'));
  const period = `${rows[0].local.slice(0, 10)}..${rows[rows.length - 1].local.slice(0, 10)}`;
  const out = [];
  const add = (id, value, p, how) => out.push({ id, value, source: 'history.jsonl', period: p, how });
  for (const p of PHRASES) {
    let total = 0, first = null;
    for (const o of typed) { if (!p.re.test(o.text)) continue; total++; first ||= o.local; }
    add(`phrase.${p.id}`, total, period, `typed prompts that match /${p.re.source}/i at least once`);
    if (first) add(`phrase.${p.id}.first`, first, period, 'local time of the first match');
  }
  // the prompts repeated most often, word for word (trimmed, lower case, pasted-text stubs left out)
  const exact = {};
  for (const o of typed) {
    const t = o.text.trim().toLowerCase();
    if (!t || t.length > 40 || t.startsWith('[pasted text') || t.includes('\n')) continue;
    exact[t] = (exact[t] || 0) + 1;
  }
  const top = Object.entries(exact).filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 5);
  top.forEach(([t, n], i) => {
    add(`top.prompt.${i + 1}`, t, period, 'the typed prompt, trimmed and lowercased, that is repeated word for word; rank by count');
    add(`top.prompt.${i + 1}.count`, n, period, `typed prompts equal to rank ${i + 1} after trim and lower case`);
  });
  // slash commands: the built-in command used most, its count and its first use
  const slash = {};
  for (const o of rows) {
    if (!o.text.startsWith('/')) continue;
    const c = o.text.split(/\s/)[0].toLowerCase();
    if (!BUILTIN.includes(c)) continue;
    (slash[c] ||= { n: 0, first: o.local }).n++;
  }
  const topSlash = Object.entries(slash).sort((a, b) => b[1].n - a[1].n)[0];
  if (topSlash) {
    const [c, s] = topSlash;
    add('slash.top', c, period, 'the built-in command that starts the most prompts');
    add('slash.top.count', s.n, period, `prompts that start with ${c}`);
    add('slash.top.first', s.first, period, `local time of the first prompt that starts with ${c}`);
  }
  writeFacts(data, 'phrases', out);
  return out.length;
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const W = workspace(args());
  console.log(`phrases: ${countPhrases(W.data)} facts`);
}
