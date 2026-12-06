#!/usr/bin/env node
// Step 3: build the privacy list from the person's own data: <workspace>/data/private-terms.txt.
// The list holds their git name and email, other git authors, project folder names and email addresses
// found in their prompts. verify-privacy fails when a slide shows one of these terms.
// The person reads the list and removes or adds terms before anything renders.
// This script prints counts only, never a term.
// Usage: node privacy.mjs --ws <workspace> [--force]   (--force rebuilds a list that exists)
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { args, workspace, readJSON, readPrompts, termRe, STORY, SKILL, HOME } from './lib.mjs';

const a = args();
const W = workspace(a);
const file = path.join(W.data, 'private-terms.txt');
const cardFile = path.join(W.data, 'share-forbidden.txt');
if (!fs.existsSync(cardFile)) fs.writeFileSync(cardFile, '# Terms that may show in the story but never on the share card. One per line.\n');
if (fs.existsSync(file) && !a.force) {
  const n = fs.readFileSync(file, 'utf8').split('\n').filter((s) => s.trim() && !s.startsWith('#')).length;
  console.log(`privacy: kept the list that exists (${n} terms): ${file}\nprivacy: run with --force to build it again from the data`);
  process.exit(0);
}

// words that the built page always holds (its code, its copy, the method lines of the facts): a term equal to
// one of them cannot be checked, so it is listed as skipped
const storyText = [];
const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (/\.(js|mjs|html|css|json)$/.test(e.name)) storyText.push(fs.readFileSync(p, 'utf8')); } };
for (const d of [STORY, path.join(SKILL, 'scripts')]) if (fs.existsSync(d)) walk(d);
const story = storyText.join('\n');
const COMMON = new Set(('january february march april may june july august september october november december jan feb mar apr jun jul aug sep sept oct nov dec ' +
  'monday tuesday wednesday thursday friday saturday sunday claude opus sonnet haiku anthropic helmsman wrapped github gitlab ' +
  'developer desktop documents downloads projects project repos repo code src dev work tmp temp test tests scratch sandbox playground app apps web site website ' +
  'api docs doc home private notes misc demo example examples lib libs packages main master server client frontend backend data scripts tools tool skills').split(' '));
const BOT = /\bbot\b|\[bot\]|dependabot|renovate|github|gitlab|actions|claude|anthropic|noreply|no-reply/i;

const sections = [];
const all = new Set();
const skipped = [];
function section(title, terms) {
  const keep = [];
  for (let t of terms) {
    t = String(t || '').trim();
    if (t.length < 3 || all.has(t.toLowerCase())) continue;
    if (COMMON.has(t.toLowerCase()) || termRe(t).test(story)) { skipped.push(t); all.add(t.toLowerCase()); continue; }
    all.add(t.toLowerCase());
    keep.push(t);
  }
  sections.push([title, keep]);
}

// 1. the person: git name and email, the login name and the name of the home folder
const git = (argv) => { try { return execFileSync('git', argv, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return ''; } };
const myName = git(['config', '--global', 'user.name']);
const me = [myName, ...myName.split(/\s+/).filter((w) => w.length >= 3), git(['config', '--global', 'user.email']), os.userInfo().username, path.basename(HOME), ...(W.config.gitNames || []), ...(W.config.gitEmails || [])];
section('your name, login and email', me);

// 2. other git authors (names, their parts, emails), bots left out
const authors = readJSON(path.join(W.data, 'agg', 'git-authors.json'), []).filter((x) => !BOT.test(`${x.name} ${x.email}`));
const others = [];
for (const x of authors) { others.push(x.name, ...String(x.name).split(/\s+/).filter((w) => w.length >= 4 && /^[A-Z]/.test(w)), x.email); }
section('other git authors', others);

// 3. project folder names: the folders of the prompts and the repos with commits
const hist = readJSON(path.join(W.data, 'agg', 'history.json'), {});
const gitAgg = readJSON(path.join(W.data, 'agg', 'git.json'), {});
const folders = [...Object.keys(hist.byProject || {}), ...Object.keys(gitAgg.byRepo || {})].filter((f) => f && f !== path.basename(HOME));
section('project folders', folders);

// 4. email addresses in the prompts
const emails = new Set();
for (const o of readPrompts(W.data)) for (const m of o.text.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) || []) emails.add(m.toLowerCase());
section('email addresses in your prompts', [...emails]);

const head = [
  '# Private terms for Claude Wrapped. One term per line. A line that starts with # is a comment.',
  '# verify-privacy fails when a slide, the share card or the built page shows one of these terms.',
  '# Remove a term that may show. Add a term that must never show: a surname, a client, a school, a street.',
];
const body = sections.flatMap(([t, terms]) => [`# --- ${t}`, ...terms]);
const tail = skipped.length ? ['# --- skipped: these words are also part of the story\'s own copy or are common words, so the check cannot use them', ...skipped.map((s) => '# ' + s)] : [];
fs.writeFileSync(file, [...head, ...body, ...tail].join('\n') + '\n');
for (const [t, terms] of sections) console.log(`privacy: ${String(terms.length).padStart(4)} terms  ${t}`);
console.log(`privacy: ${String(skipped.length).padStart(4)} skipped (common words or words of the story itself)`);
console.log(`privacy: ${String(sections.reduce((s, [, t]) => s + t.length, 0)).padStart(4)} terms in ${file}`);
console.log('privacy: show this file to the person now; they remove or add terms before anything renders');
