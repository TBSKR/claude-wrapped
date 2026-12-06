#!/usr/bin/env node
// Facts that come from other counts: hours of the day, blocks, months, model ranks, the token source.
// Every value here is computed from data/agg/* and data/facts.json. Collect and quotes run this; it also runs alone.
import fs from 'node:fs';
import path from 'node:path';
import { readJSON, writeFacts, args, workspace } from './lib.mjs';

export function derive(data, config) {
  const agg = (n) => readJSON(path.join(data, 'agg', n + '.json'), null);
  const facts = readJSON(path.join(data, 'facts.json'), []).filter((f) => f.owner !== 'derive');
  const byId = new Map(facts.map((f) => [f.id, f]));
  const out = [];
  const add = (id, value, source, period, how) => out.push({ id, value, source, period, how });
  const YEAR = String(config.year);

  const h = agg('history');
  if (h && byId.has('prompts.total')) {
    h.byHour.forEach((n, i) => add(`hour.${String(i).padStart(2, '0')}`, n, 'history.jsonl', h.period, `prompts with a local time in ${String(i).padStart(2, '0')}:00-${String(i).padStart(2, '0')}:59, all days`));
    const blocks = { night: [0, 4], morning: [5, 11], afternoon: [12, 17], evening: [18, 23] };
    const sum = {};
    for (const [k, [a, b]] of Object.entries(blocks)) {
      sum[k] = h.byHour.slice(a, b + 1).reduce((x, y) => x + y, 0);
      add(`hour.block.${k}`, sum[k], 'history.jsonl', h.period, `prompts with a local time in ${String(a).padStart(2, '0')}:00-${String(b).padStart(2, '0')}:59, all days`);
    }
    const top = Object.entries(sum).sort((x, y) => y[1] - x[1])[0][0];
    add('hour.block.top', top, 'history.jsonl', h.period, 'the block of the day (night 00-04, morning 05-11, afternoon 12-17, evening 18-23) with the most prompts');
    const all = h.byHour.reduce((x, y) => x + y, 0);
    if (all) add('hour.block.top.pct', Math.round(100 * sum[top] / all), 'history.jsonl', h.period, 'percent of all prompts in that block, rounded');
    const [d0, d1] = h.period.split('..');
    add('history.firstDay', d0, 'history.jsonl', h.period, `first local day with a prompt in ${YEAR}`);
    add('history.lastDay', d1, 'history.jsonl', h.period, 'last local day with a prompt in the data (the day of the last collect, or the end of the year)');
    // months inside the period with no prompt count as 0, so the chart has no hole
    for (let m = Number(d0.slice(5, 7)); m <= Number(d1.slice(5, 7)); m++) {
      const id = `month.${YEAR}-${String(m).padStart(2, '0')}`;
      if (!byId.has(id)) add(id, 0, 'history.jsonl', id.slice(6), 'prompts in the month');
    }
    // the year is not over when the last day falls in the month of the collect run
    const now = new Date();
    if (Number(YEAR) === now.getFullYear() && Number(d1.slice(5, 7)) === now.getMonth() + 1 && now.getDate() < new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()) {
      add('month.partial', d1.slice(0, 7), 'history.jsonl', d1.slice(0, 7), 'the month of the last collect run; the year is not over, so this month holds only the days so far');
    }
  }

  // models: the leader in the transcripts (messages) and in the stats cache (tokens)
  const pretty = (m) => m.replace(/^claude-/, '').replace(/-\d{8}$/, '').replace(/^(\w+)-(\d+)-(\d+)$/, (_, a, b, c) => `${a[0].toUpperCase()}${a.slice(1)} ${b}.${c}`).replace(/^(\w+)-(\d+)$/, (_, a, b) => `${a[0].toUpperCase()}${a.slice(1)} ${b}`);
  const tx = agg('transcripts');
  const txAll = byId.get('tx.assistantMessages');
  if (tx && txAll) {
    Object.entries(tx.byModel).filter(([m]) => m.startsWith('claude-')).sort((a, b) => b[1].n - a[1].n).slice(0, 4).forEach(([m, x], i) => {
      add(`tx.model.${i + 1}`, pretty(m), 'transcripts', tx.period, 'models ranked by assistant messages in the transcripts on disk');
      add(`tx.model.${i + 1}.messages`, x.n, 'transcripts', tx.period, 'assistant messages (distinct ids) of that model');
      add(`tx.model.${i + 1}.pct`, Math.round(100 * x.n / txAll.value), 'transcripts', tx.period, `percent of all assistant messages from tx.model.${i + 1}, rounded`);
    });
  }
  const sc = agg('statscache');
  if (sc && Object.keys(sc.byModel || {}).length) {
    const [m, n] = Object.entries(sc.byModel).filter(([k]) => k.startsWith('claude-')).sort((a, b) => b[1] - a[1])[0] || [];
    if (m) {
      add('sc.model.1', pretty(m), 'stats-cache.json', sc.period, 'the model with the most tokens in dailyModelTokens of the year');
      add('sc.model.1.tokens', n, 'stats-cache.json', sc.period, 'tokens of that model');
    }
  }

  // output tokens: the source with the longest period wins (the Helmsman daybook, else the transcripts)
  const days = (p) => { const [a, b] = String(p).split('..'); return (Date.parse(b) - Date.parse(a)) / 864e5; };
  const cands = [['db.tokens.output', 'the Helmsman daybook'], ['tx.tokens.output', 'your Claude Code transcripts']].map(([id, label]) => [byId.get(id), label]).filter(([f]) => f && f.value > 0);
  cands.sort((a, b) => days(b[0].period) - days(a[0].period));
  if (cands.length) {
    const [f, label] = cands[0];
    add('tokens.output', f.value, f.source, f.period, `${f.how} (${f.id})`);
    add('tokens.source', label, f.source, f.period, 'the source with the longest period that counts output tokens');
  }

  // day one: minutes between the first prompt and the second line of that day, when the person picked one
  const q1 = byId.get('q.first'), q2 = byId.get('q.dayone2');
  if (q1 && q2 && q1.ms && q2.ms && q2.ms >= q1.ms && q1.period.slice(0, 10) === q2.period.slice(0, 10)) {
    add('day1.gapMinutes', Math.round((q2.ms - q1.ms) / 60000), 'history.jsonl', q1.period.slice(0, 10), 'minutes between the prompt of q.first and the prompt of q.dayone2');
  }

  // the guess game: two wrong choices, made from the answer by a fixed rule (not data)
  const ans = byId.get('hm.maxConcurrent');
  if (ans && ans.value >= 2 && ans.value <= 60) {
    const lo = Math.max(1, Math.round(ans.value * 0.4)), hi = Math.round(ans.value * 1.8) + 1;
    if (lo !== ans.value && hi !== ans.value && hi <= 99) {
      add('guess.decoy.1', lo, 'definition', YEAR, 'a wrong choice in the guess game: 0.4 times the answer, rounded; not data');
      add('guess.decoy.2', hi, 'definition', YEAR, 'a wrong choice in the guess game: 1.8 times the answer plus one, rounded; not data');
    }
  }
  writeFacts(data, 'derive', out);
  return out.length;
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const W = workspace(args());
  console.log(`derive: ${derive(W.data, W.config)} facts`);
}
