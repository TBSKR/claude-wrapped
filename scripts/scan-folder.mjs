#!/usr/bin/env node
// Check every file of a folder against term lists and for home paths. It prints counts only, never a term.
// Text files: the same term match as verify-privacy, and file names too. Binary files (fonts, audio): a plain
// byte search for each term of 5 or more letters and for a home path.
// Usage: node scan-folder.mjs --dir <folder> --terms <list.txt> [--terms <list2.txt>]
// Exit 1 when it finds a hit.
import fs from 'node:fs';
import path from 'node:path';
import { args, expand, readTerms, termRe } from './lib.mjs';

const a = args();
if (!a.dir || !a.terms) { console.error('Usage: node scan-folder.mjs --dir <folder> --terms <list.txt> [--terms <list2.txt>]'); process.exit(2); }
const dir = expand(a.dir);
const lists = [a.terms].flat().map(expand);
const terms = [...new Set(lists.flatMap(readTerms))];
const res = terms.map((t) => termRe(t));
const HOME_PATH = /\/(Users|home)\/[A-Za-z]/;
const TEXT = /\.(md|mjs|js|json|css|html|txt|svg|ya?ml|sh|py)$|LICENSE|^[^.]+$/;

const files = [];
const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (e.isFile()) files.push(p); } };
walk(dir);
let text = 0, bin = 0, termHits = 0, pathHits = 0, nameHits = 0, binHits = 0;
const hitFiles = new Set();
for (const f of files) {
  const rel = path.relative(dir, f);
  if (res.some((re) => re.test(rel))) { nameHits++; hitFiles.add(rel); }
  const buf = fs.readFileSync(f);
  if (TEXT.test(path.basename(f))) {
    text++;
    const s = buf.toString('utf8');
    const n = res.filter((re) => re.test(s)).length;
    if (n) { termHits += n; hitFiles.add(rel); }
    if (HOME_PATH.test(s)) { pathHits++; hitFiles.add(rel); }
  } else {
    bin++;
    const s = buf.toString('latin1').toLowerCase();
    const n = terms.filter((t) => t.length >= 5 && s.includes(t.toLowerCase())).length;
    if (n) { binHits += n; hitFiles.add(rel); }
    if (HOME_PATH.test(buf.toString('latin1'))) { pathHits++; hitFiles.add(rel); }
  }
}
console.log(`scan: ${files.length} files (${text} text, ${bin} binary) in ${dir}`);
console.log(`scan: ${terms.length} terms from ${lists.length} list(s)`);
console.log(`scan: term hits in text ${termHits}, in file names ${nameHits}, in binary files ${binHits}, home paths ${pathHits}`);
for (const f of [...hitFiles].sort()) console.log(`  hit in ${f}`);
const problems = termHits + nameHits + binHits + pathHits;
console.log(`scan: problems ${problems}`);
process.exit(problems ? 1 : 0);
