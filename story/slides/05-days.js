// 5 days: the year as a grid, one row per month. A light runs through every day of the year so far,
// then the longest streak lights up and stays lit. The grid shows the calendar, not which days were active.
/* @facts days.active days.streak history.firstDay history.lastDay */
(() => {
  const LETTERS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
  const SWEEP = 700, STEP = 3.6, RUN = 2500, RUN_STEP = 30; // ms
  const iso = (y, m, d) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  Wrapped.slide({
    id: 'days',
    theme: 'mint',
    beats: [5600],
    field: { pal: 'mint', blobs: [[-60, -60, 150, 120, 1.05, '.grid'], [450, -10, 140, 130, 1.0, '.grid'], [195, 830, 320, 150, 1.1], [-40, 700, 120, 110, 0.7], [420, -330, 170, 100, 0.8, '.grid']], clear: { sel: '.focus > *', pad: [14, 14], level: 0.14 } },
    receiptNote: 'The grid is the calendar from your first to your last day with a prompt. It does not mark which days had a prompt. Only the longest run is lit.',
    html: ({ f, val }) => {
      const first = String(val('history.firstDay')), last = String(val('history.lastDay'));
      const [r0, r1] = String(Wrapped.FACTS['days.streak'].period).split('..');
      const year = +first.slice(0, 4);
      let n = 0, k = 0;
      const rows = LETTERS.map((L, m) => {
        const dm = new Date(year, m + 1, 0).getDate();
        const cells = Array.from({ length: 31 }, (_, i) => {
          if (i >= dm) return '<i class="c none"></i>';
          const d = iso(year, m, i + 1);
          if (d < first || d > last) return '<i class="c fut"></i>';
          const run = d >= r0 && d <= r1;
          return `<i class="c day${run ? ' run' : ''}" data-n="${n++}"${run ? ` data-k="${k++}" data-d="${d}"` : ''}></i>`;
        }).join('');
        return `<div class="row"><span class="ml">${L}</span>${cells}</div>`;
      }).join('');
      return `
      <div class="focus">
        <p class="t-m setup" data-m="rise" data-at="80">You showed up on</p>
        <p class="t-num big" data-m="count" data-at="300" data-dur="1100" data-pulse="0.8">${f('days.active')}</p>
        <p class="t-l lbl" data-m="slam" data-at="900">days.</p>
        <div class="grid" aria-hidden="true">${rows}</div>
        <p class="t-m meaning" data-m="rise" data-at="3700">Your longest run: <b class="n">${f('days.streak')} days</b> in a row, ${f('days.streak', 'periodRange')}.</p>
      </div>`;
    },
    frame(el, sys) {
      // one light runs through the days of the year, then the run lights up day by day and stays
      const t = sys.bt(0), fin = sys.final, red = Wrapped.api.reduce;
      const st = el._days || (el._days = { cells: [...el.querySelectorAll('.c.day')], last: [], tick: false });
      st.cells.forEach((c, i) => {
        const n = +c.dataset.n, isRun = c.dataset.k !== undefined;
        const ts = t - SWEEP - n * STEP;
        let v = fin || red ? (t < 0 ? 0 : 1) : ts < 0 ? 0 : ts < 90 ? 2 : 1;
        if (isRun) { const tr = t - RUN - +c.dataset.k * RUN_STEP; if (fin || (red && t >= 0) || tr >= 0) v = 3; }
        if (st.last[i] !== v) { st.last[i] = v; c.dataset.s = v; }
      });
      if (t >= RUN && !st.tick && !fin) { st.tick = true; Wrapped.api.Sound.sfx('riser', 0.35); sys.Field.kick(0.6); }
      if (t < 0) st.tick = false;
    },
  });
})();
