#!/usr/bin/env node
// Step 2: collect the year of one person from local sources only. No network call.
// It streams each large file and keeps counts. It never loads a whole transcript.
// A missing source prints "absent" and does not fail the run.
// Usage: node collect.mjs --ws <workspace> [--skip-transcripts]
// Output (in the workspace): data/facts.json, data/agg/*.json, data/prompts/YYYY-MM.jsonl
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { args, workspace, HOME, expand, lines, localDay, localMonth, localMinute, pad, writeFacts, inClaudeDirs } from './lib.mjs';
import { countPhrases } from './phrases.mjs';
import { derive } from './derive.mjs';

const a = args();
const W = workspace(a);
const { data, config } = W;
const YEAR = String(config.year);
const Y0 = new Date(`${YEAR}-01-01T00:00:00`).getTime();
const Y1 = new Date(`${Number(YEAR) + 1}-01-01T00:00:00`).getTime();
const SKIP_TRANSCRIPTS = !!a['skip-transcripts'];
for (const d of ['agg', 'prompts', 'cache']) fs.mkdirSync(path.join(data, d), { recursive: true });

const facts = [];
const fact = (id, value, source, period, how) => facts.push({ id, value, source, period, how });
const rows = [];
const row = (name, records, first, last, note = '') => rows.push({ name, records, first, last, note });
const absent = (name, why) => rows.push({ name, absent: why });
const writeAgg = (name, obj) => fs.writeFileSync(path.join(data, 'agg', name + '.json'), JSON.stringify(obj, null, 1));

// ---------- 1. prompt history ----------
async function collectHistory() {
  const files = inClaudeDirs(config, 'history.jsonl');
  if (!files.length) { absent('prompt history (history.jsonl)', 'no history.jsonl in a Claude folder'); return; }
  let all = 0, first = Infinity, last = -Infinity;
  const seen = new Set(), y = [];
  for (const file of files) {
    for await (const l of lines(file)) {
      let o;
      try { o = JSON.parse(l); } catch { continue; }
      if (!Number.isFinite(o.timestamp)) continue;
      const key = o.timestamp + '|' + (o.display || '');
      if (seen.has(key)) continue;
      seen.add(key);
      all++;
      first = Math.min(first, o.timestamp);
      last = Math.max(last, o.timestamp);
      if (o.timestamp >= Y0 && o.timestamp < Y1) y.push(o);
    }
  }
  y.sort((p, q) => p.timestamp - q.timestamp);
  row(`prompt history (${files.length} history.jsonl)`, all, all ? localDay(first) : '-', all ? localDay(last) : '-');
  // clear the month files of an earlier run, so a removed prompt does not stay
  for (const f of fs.readdirSync(path.join(data, 'prompts'))) fs.rmSync(path.join(data, 'prompts', f));
  if (!y.length) { absent(`prompts in ${YEAR}`, 'the history holds no prompt in this year'); return; }
  const kind = (d) => (d.startsWith('/') ? 'slash' : d.startsWith('[RELAY') ? 'relay' : 'typed');
  const byMonth = {}, byHour = Array(24).fill(0), byWeekday = Array(7).fill(0), byDay = {}, byProject = {}, slash = {};
  const monthFiles = {};
  let typed = 0, slashN = 0, relay = 0, pastes = 0, chars = 0, empty = 0;
  for (const o of y) {
    const d = (o.display || '').trim();
    if (!d) { empty++; continue; }
    const k = kind(d);
    if (k === 'relay') { relay++; continue; }
    const t = o.timestamp, dt = new Date(t);
    const m = localMonth(t), day = localDay(t);
    byMonth[m] = (byMonth[m] || 0) + 1;
    byHour[dt.getHours()]++;
    byWeekday[dt.getDay()]++;
    byDay[day] = (byDay[day] || 0) + 1;
    const p = path.basename(o.project || '');
    byProject[p] = (byProject[p] || 0) + 1;
    if (k === 'slash') { slashN++; const c = d.split(/\s/)[0].toLowerCase(); slash[c] = (slash[c] || 0) + 1; }
    else { typed++; chars += d.length; }
    if (/\[Pasted text/.test(d) || (o.pastedContents && Object.keys(o.pastedContents).length)) pastes++;
    (monthFiles[m] ||= []).push(JSON.stringify({ ts: t, iso: new Date(t).toISOString(), local: localMinute(t), project: p, text: d }));
  }
  for (const [m, r] of Object.entries(monthFiles)) fs.writeFileSync(path.join(data, 'prompts', m + '.jsonl'), r.join('\n') + '\n');
  const total = typed + slashN;
  const days = Object.keys(byDay).sort();
  if (!days.length) { absent(`prompts in ${YEAR}`, 'no typed prompt in this year'); return; }
  // the longest run of consecutive active days
  let best = 0, run = 0, prev = null, bestEnd = null;
  for (const d of days) {
    const cur = new Date(d + 'T12:00:00').getTime();
    run = prev && cur - prev < 36 * 3600e3 ? run + 1 : 1;
    if (run > best) { best = run; bestEnd = d; }
    prev = cur;
  }
  const bestStart = localDay(new Date(bestEnd + 'T12:00:00').getTime() - (best - 1) * 86400e3);
  const topDay = Object.entries(byDay).sort((p, q) => q[1] - p[1])[0];
  const peakHour = byHour.indexOf(Math.max(...byHour));
  const peakMonth = Object.entries(byMonth).sort((p, q) => q[1] - p[1])[0];
  const period = `${days[0]}..${days[days.length - 1]}`;
  const src = 'history.jsonl';
  fact('prompts.total', total, src, period, `entries in ${YEAR}${relay ? `, minus ${relay} lines that an agent relayed` : ''}${empty ? `, minus ${empty} empty lines` : ''}`);
  fact('prompts.typed', typed, src, period, 'entries that do not start with "/"');
  fact('prompts.slash', slashN, src, period, 'entries that start with "/"');
  fact('prompts.pastes', pastes, src, period, 'entries with pasted content');
  if (typed) fact('prompts.avgChars', Math.round(chars / typed), src, period, 'mean characters of a typed prompt');
  fact('days.active', days.length, src, period, 'local calendar days with at least one prompt');
  fact('days.streak', best, src, `${bestStart}..${bestEnd}`, 'longest run of consecutive active days');
  fact('day.top.date', topDay[0], src, period, 'local day with most prompts');
  fact('day.top.count', topDay[1], src, topDay[0], 'prompts on that day');
  fact('hour.peak', peakHour, src, period, 'local hour of day with most prompts');
  fact('hour.peak.count', byHour[peakHour], src, period, 'prompts in that hour, all days');
  fact('month.peak', peakMonth[0], src, period, 'month with most prompts');
  fact('month.peak.count', peakMonth[1], src, peakMonth[0], 'prompts in that month');
  for (const [m, n] of Object.entries(byMonth)) fact(`month.${m}`, n, src, m, 'prompts in the month');
  const firstTyped = y.find((o) => (o.display || '').trim() && kind((o.display || '').trim()) === 'typed');
  if (firstTyped) fact('prompt.first.local', localMinute(firstTyped.timestamp), src, YEAR, `local time of the first typed prompt of ${YEAR}`);
  writeAgg('history', { period, total, typed, slash: slashN, pastes, byMonth, byHour, byWeekday, byDay, byProject, slashCommands: slash, streak: { best, bestStart, bestEnd } });
}

// ---------- 2. transcripts (often only the last weeks: Claude Code deletes old ones) ----------
async function collectTranscripts() {
  const roots = inClaudeDirs(config, 'projects');
  if (!roots.length) { absent('transcripts (projects/**/*.jsonl)', 'no projects folder in a Claude folder'); return; }
  const files = [];
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith('.jsonl')) files.push(p);
    }
  };
  roots.forEach(walk);
  const cacheFile = path.join(data, 'cache', 'transcripts.json');
  const cache = fs.existsSync(cacheFile) ? JSON.parse(fs.readFileSync(cacheFile, 'utf8')) : {};
  const next = {};
  let scanned = 0;
  for (const f of files) {
    const st = fs.statSync(f);
    const key = `${st.size}:${st.mtimeMs}`;
    if (cache[f] && (cache[f].key === key || SKIP_TRANSCRIPTS)) { next[f] = cache[f]; continue; }
    if (SKIP_TRANSCRIPTS) continue;
    const r = { key, records: 0, first: null, last: null, sidechain: f.includes('/subagents/'), byDayModel: {}, tools: {}, agentSpawns: 0, msgIds: 0, sessions: [] };
    const seen = new Set(), sess = new Set();
    for await (const l of lines(f)) {
      if (!l.includes('"timestamp"')) continue;
      const isAsst = l.includes('"type":"assistant"');
      let o;
      if (isAsst) { try { o = JSON.parse(l); } catch { continue; } }
      else { const m = l.match(/"timestamp":"([^"]+)"/); if (!m) continue; o = { timestamp: m[1] }; }
      const t = Date.parse(o.timestamp);
      if (!Number.isFinite(t) || t < Y0 || t >= Y1) continue;
      r.records++;
      if (!r.first || t < r.first) r.first = t;
      if (!r.last || t > r.last) r.last = t;
      if (!isAsst || !o.message) continue;
      if (o.sessionId) sess.add(o.sessionId);
      const msg = o.message;
      for (const c of Array.isArray(msg.content) ? msg.content : []) {
        if (c.type === 'tool_use') {
          r.tools[c.name] = (r.tools[c.name] || 0) + 1;
          if (c.name === 'Agent' || c.name === 'Task') r.agentSpawns++;
        }
      }
      if (!msg.id || seen.has(msg.id) || !msg.usage || !msg.model || msg.model === '<synthetic>') continue;
      seen.add(msg.id);
      r.msgIds++;
      const u = msg.usage, k = localDay(t) + '|' + msg.model;
      const x = (r.byDayModel[k] ||= { i: 0, o: 0, cr: 0, cw: 0, n: 0 });
      x.i += u.input_tokens || 0; x.o += u.output_tokens || 0; x.cr += u.cache_read_input_tokens || 0; x.cw += u.cache_creation_input_tokens || 0; x.n++;
    }
    r.sessions = [...sess];
    next[f] = r;
    scanned++;
  }
  fs.writeFileSync(cacheFile, JSON.stringify(next));
  let records = 0, first = Infinity, last = -Infinity, agentSpawns = 0, msgs = 0, subFiles = 0;
  const byDay = {}, byModel = {}, tools = {}, sessions = new Set();
  for (const r of Object.values(next)) {
    records += r.records;
    if (r.first) first = Math.min(first, r.first);
    if (r.last) last = Math.max(last, r.last);
    agentSpawns += r.agentSpawns; msgs += r.msgIds;
    if (r.sidechain) subFiles++;
    for (const s of r.sessions) sessions.add(s);
    for (const [k, x] of Object.entries(r.byDayModel)) {
      const [day, model] = k.split('|');
      const d = (byDay[day] ||= { i: 0, o: 0, cr: 0, cw: 0, n: 0 }), m = (byModel[model] ||= { i: 0, o: 0, cr: 0, cw: 0, n: 0 });
      for (const z of ['i', 'o', 'cr', 'cw', 'n']) { d[z] += x[z]; m[z] += x[z]; }
    }
    for (const [n, c] of Object.entries(r.tools)) tools[n] = (tools[n] || 0) + c;
  }
  if (!msgs) { row(`transcripts (${files.length} files)`, records, records ? localDay(first) : '-', records ? localDay(last) : '-', `no assistant message of ${YEAR}`); return; }
  const period = `${localDay(first)}..${localDay(last)}`;
  row(`transcripts (${files.length} files)`, records, localDay(first), localDay(last), `${subFiles} sub-agent files, ${scanned} scanned this run`);
  const sum = (k) => Object.values(byModel).reduce((s, b) => s + b[k], 0);
  const src = 'transcripts';
  fact('tx.files', files.length, src, period, 'transcript files on disk');
  fact('tx.sessions', sessions.size, src, period, 'distinct sessionId values in assistant lines');
  fact('tx.assistantMessages', msgs, src, period, 'distinct assistant message ids with usage');
  fact('tx.agentSpawns', agentSpawns, src, period, 'tool_use blocks named Agent or Task');
  fact('tx.tokens.output', sum('o'), src, period, 'sum of output_tokens, one count per message id');
  fact('tx.tokens.input', sum('i'), src, period, 'sum of input_tokens');
  fact('tx.tokens.cacheRead', sum('cr'), src, period, 'sum of cache_read_input_tokens');
  fact('tx.toolCalls', Object.values(tools).reduce((s, b) => s + b, 0), src, period, 'tool_use blocks');
  fact('tx.days', Object.keys(byDay).length, src, period, 'days with assistant usage');
  writeAgg('transcripts', { period, byDay, byModel, tools, agentSpawns, sessions: sessions.size, files: files.length, subFiles });
}

// ---------- 3. Claude stats cache ----------
function collectStatsCache() {
  const files = inClaudeDirs(config, 'stats-cache.json');
  if (!files.length) { absent('stats cache (stats-cache.json)', 'no stats-cache.json in a Claude folder'); return; }
  let s;
  try { s = JSON.parse(fs.readFileSync(files[0], 'utf8')); } catch { absent('stats cache (stats-cache.json)', 'the file does not parse'); return; }
  const inYear = (d) => String(d || '').startsWith(YEAR);
  const act = (s.dailyActivity || []).filter((d) => inYear(d.date));
  const tok = (s.dailyModelTokens || []).filter((d) => inYear(d.date));
  if (!act.length && !tok.length) { row('stats cache (stats-cache.json)', 0, '-', '-', `no day in ${YEAR}`); return; }
  const days = [...new Set([...act.map((d) => d.date), ...tok.map((d) => d.date)])].sort();
  const period = `${days[0]}..${days[days.length - 1]}`;
  row('stats cache (stats-cache.json)', days.length, days[0], days[days.length - 1], `${act.length} activity days, ${tok.length} token days in ${YEAR}`);
  const src = 'stats-cache.json';
  if (act.length) {
    fact('sc.messages', act.reduce((x, d) => x + (d.messageCount || 0), 0), src, period, 'sum of dailyActivity.messageCount in the year');
    fact('sc.sessions', act.reduce((x, d) => x + (d.sessionCount || 0), 0), src, period, 'sum of dailyActivity.sessionCount in the year');
    fact('sc.toolCalls', act.reduce((x, d) => x + (d.toolCallCount || 0), 0), src, period, 'sum of dailyActivity.toolCallCount in the year');
  }
  const byModel = {};
  for (const d of tok) for (const [m, n] of Object.entries(d.tokensByModel || {})) byModel[m] = (byModel[m] || 0) + (n || 0);
  writeAgg('statscache', { period, byModel, tokenDays: tok.length, activityDays: act.length });
}

// ---------- 4. Helmsman (optional: only on a Mac with the Helmsman app) ----------
async function collectHelmsman() {
  const H = path.join(HOME, 'Library', 'Application Support', 'helmsman');
  const dbFile = path.join(H, 'token-daybook.json');
  if (fs.existsSync(dbFile)) {
    try {
      const td = JSON.parse(fs.readFileSync(dbFile, 'utf8'));
      const byDay = {};
      for (const [d, v] of Object.entries(td.sealed || {})) if (d.startsWith(YEAR)) byDay[d] = { ...v, how: 'sealed' };
      for (const f of Object.values(td.files || {})) {
        for (const [d, v] of Object.entries(f.days || {})) {
          if (!d.startsWith(YEAR) || (byDay[d] && byDay[d].how === 'sealed')) continue;
          const x = (byDay[d] ||= { i: 0, o: 0, cw: 0, cr: 0, how: 'files' });
          for (const k of ['i', 'o', 'cw', 'cr']) x[k] += v[k] || 0;
        }
      }
      const days = Object.keys(byDay).sort();
      if (days.length) {
        const period = `${days[0]}..${days[days.length - 1]}`;
        row('Helmsman token daybook', days.length, days[0], days[days.length - 1]);
        const src = 'helmsman/token-daybook.json';
        fact('db.tokens.output', days.reduce((x, d) => x + (byDay[d].o || 0), 0), src, period, 'sum of o (output tokens) per day');
        fact('db.days', days.length, src, period, 'days with a token row');
        writeAgg('daybook', { period, byDay });
      } else row('Helmsman token daybook', 0, '-', '-', `no day in ${YEAR}`);
    } catch { absent('Helmsman token daybook', 'the file does not parse'); }
  } else absent('Helmsman token daybook', 'no Helmsman app data');

  const lf = path.join(H, 'stats-ledger.jsonl');
  if (!fs.existsSync(lf)) { absent('Helmsman cell ledger', 'no Helmsman app data'); return; }
  let n = 0, first = Infinity, last = -Infinity, maxConc = 0, maxConcAt = null;
  const cellsByDay = {};
  let opened = 0;
  for await (const l of lines(lf)) {
    let o;
    try { o = JSON.parse(l); } catch { continue; }
    if (!(o.at >= Y0 && o.at < Y1)) continue;
    n++;
    first = Math.min(first, o.at); last = Math.max(last, o.at);
    if (o.t === 'agent-open') {
      opened++;
      const d = localDay(o.at);
      cellsByDay[d] = (cellsByDay[d] || 0) + 1;
      if ((o.concurrent || 0) > maxConc) { maxConc = o.concurrent; maxConcAt = o.at; }
    }
  }
  if (!opened) { row('Helmsman cell ledger', n, '-', '-', `no cell opened in ${YEAR}`); return; }
  const period = `${localDay(first)}..${localDay(last)}`;
  row('Helmsman cell ledger', n, localDay(first), localDay(last));
  const src = 'helmsman/stats-ledger.jsonl';
  fact('hm.cellsOpened', opened, src, period, 'events with t = agent-open');
  if (maxConc) {
    fact('hm.maxConcurrent', maxConc, src, period, 'highest "concurrent" value on an agent-open event');
    fact('hm.maxConcurrent.day', localDay(maxConcAt), src, period, 'day of the first event with that value');
    fact('hm.maxConcurrent.time', `${pad(new Date(maxConcAt).getHours())}:${pad(new Date(maxConcAt).getMinutes())}`, src, period, 'local time of the first event with that value');
  }
  fact('hm.cells.firstDay', Object.keys(cellsByDay).sort()[0], src, period, 'first day with an agent-open event');
}

// ---------- 5. git: commits of the year by the person, in the repos under the roots they named ----------
function collectGit() {
  const roots = (config.gitRoots || []).map(expand).filter((r) => fs.existsSync(r));
  if (!roots.length) { absent('git', 'no git root, or the roots do not exist'); return; }
  const git = (argv) => { try { return execFileSync('git', argv, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return ''; } };
  const names = new Set([git(['config', '--global', 'user.name']), ...(config.gitNames || [])].filter(Boolean));
  const emails = new Set([git(['config', '--global', 'user.email']), ...(config.gitEmails || [])].filter(Boolean).map((e) => e.toLowerCase()));
  if (!names.size && !emails.size) { absent('git', 'no git user.name or user.email (set gitNames or gitEmails in config.json)'); return; }
  const dirs = new Set();
  const isRepo = (p) => fs.existsSync(path.join(p, '.git'));
  const kids = (p) => { try { return fs.readdirSync(p, { withFileTypes: true }).filter((e) => e.isDirectory() && !e.name.startsWith('.') && e.name !== 'node_modules').map((e) => path.join(p, e.name)); } catch { return []; } };
  for (const r of roots) {
    if (isRepo(r)) dirs.add(r);
    for (const c of kids(r)) { if (isRepo(c)) dirs.add(c); else for (const g of kids(c)) if (isRepo(g)) dirs.add(g); }
  }
  const seen = new Map(), others = {};
  let repos = 0, timedOut = 0;
  for (const d of dirs) {
    let out;
    try {
      // a repo in a cloud folder whose files are not on this Mac can block git; give each repo 20 s
      out = execFileSync('git', ['-C', d, 'log', '--all', `--since=${YEAR}-01-01`, '--format=%H%x1f%an%x1f%ae%x1f%at%x1f%b%x1e'], { maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'], timeout: 20000, killSignal: 'SIGKILL' }).toString();
    } catch (e) { if (e.code === 'ETIMEDOUT' || e.signal === 'SIGKILL') timedOut++; continue; }
    repos++;
    for (const rec of out.split('\x1e')) {
      const [h, an, ae, at, body] = rec.trim().split('\x1f');
      if (!h || !at) continue;
      const t = Number(at) * 1000;
      const mine = names.has(an) || emails.has((ae || '').toLowerCase());
      if (!mine) { const k = `${an}\x1f${(ae || '').toLowerCase()}`; others[k] = (others[k] || 0) + 1; continue; }
      if (seen.has(h) || t < Y0 || t >= Y1) continue;
      seen.set(h, { t, repo: path.basename(d), claude: /co-authored-by:\s*claude/i.test(body || '') });
    }
  }
  // other authors feed the privacy list (step 3); they stay in the workspace
  writeAgg('git-authors', Object.entries(others).map(([k, n]) => { const [name, email] = k.split('\x1f'); return { name, email, commits: n }; }));
  const cs = [...seen.values()].sort((p, q) => p.t - q.t);
  if (!cs.length) { row(`git (${dirs.size} repos)`, 0, '-', '-', `${repos} read, ${timedOut} timed out, no commit by you in ${YEAR}`); return; }
  const period = `${localDay(cs[0].t)}..${localDay(cs[cs.length - 1].t)}`;
  row(`git (${dirs.size} repos)`, cs.length, localDay(cs[0].t), localDay(cs[cs.length - 1].t), `${repos} read, ${timedOut} timed out, deduped by hash`);
  const byMonth = {}, byRepo = {}, byDay = {};
  let claude = 0;
  for (const c of cs) {
    byMonth[localMonth(c.t)] = (byMonth[localMonth(c.t)] || 0) + 1;
    byRepo[c.repo] = (byRepo[c.repo] || 0) + 1;
    byDay[localDay(c.t)] = (byDay[localDay(c.t)] || 0) + 1;
    if (c.claude) claude++;
  }
  const src = 'git log --all';
  fact('git.commits', cs.length, src, period, `commits of ${YEAR} with you as the author, deduped by hash across the ${repos} repos that git could read${timedOut ? ` (${timedOut} repos timed out and are not counted)` : ''}`);
  fact('git.commits.claude', claude, src, period, 'of those, commits with a Co-Authored-By: Claude line');
  fact('git.repos', Object.keys(byRepo).length, src, period, 'repos with at least one such commit');
  const topDay = Object.entries(byDay).sort((p, q) => q[1] - p[1])[0];
  fact('git.topDay', topDay[0], src, period, 'day with most commits');
  fact('git.topDay.commits', topDay[1], src, topDay[0], 'commits on that day');
  writeAgg('git', { period, byMonth, byRepo, byDay, claude });
}

const t0 = Date.now();
await collectHistory();
await collectTranscripts();
collectStatsCache();
await collectHelmsman();
collectGit();
writeFacts(data, 'collect', facts);
const ph = countPhrases(data);
const dv = derive(data, config);

console.log('SOURCE'.padEnd(46), 'RECORDS'.padStart(9), ' FIRST       LAST        NOTE');
for (const r of rows) {
  if (r.absent) console.log(r.name.padEnd(46), 'absent'.padStart(9), '', r.absent);
  else console.log(r.name.padEnd(46), String(r.records).padStart(9), '', String(r.first).padEnd(10), '', String(r.last).padEnd(10), '', r.note);
}
console.log(`\nfacts: ${facts.length} from the sources, ${ph} from phrases, ${dv} derived. ${((Date.now() - t0) / 1000).toFixed(0)} s`);
console.log(`next: node ${path.join(path.dirname(new URL(import.meta.url).pathname), 'privacy.mjs')} --ws "${W.ws}"`);
