// 17 commits: dots rain into a grid, column by column; then the Claude share lights up from the left.
// Each dot is one part in DOTS of the commits of the year; the lit dots are the share with a Claude co-author line.
// It needs git: the repos under the roots that the person named, and their git name or email.
/* @facts git.commits git.commits.claude git.repos git.topDay git.topDay.commits meta.year */
/* @need git.commits>=1 */
(() => {
  const COLS = 20, ROWS = 10, DOTS = COLS * ROWS;
  const T0 = 700, CSTEP = 34, FALL = 420, LIT = 2050, LSTEP = 9;
  Wrapped.slide({
    id: 'commits',
    theme: 'fleet',
    beats: [6000],
    field: { pal: 'fleet', blobs: [[-70, 90, 170, 150, 0.95], [460, 60, 170, 140, 0.9], [195, 830, 330, 160, 1.1], [-60, 600, 120, 150, 0.65], [450, 640, 120, 150, 0.65]], clear: { sel: '.stk', pad: [20, 18], level: 0.12 } },
    receiptNote: 'Commits of the year with you as the author, across the repos on this Mac. Claude helped means the commit message carries a Co-Authored-By: Claude line. Each dot is a two-hundredth of the commits.',
    html: ({ f, val }) => {
      const lit = Math.round(val('git.commits.claude') / val('git.commits') * DOTS);
      // column by column from the left, top to bottom, so the lit share reads as one block
      const dots = Array.from({ length: DOTS }, (_, k) => {
        const c = k % COLS, r = Math.floor(k / COLS), order = c * ROWS + r;
        return `<i class="d${order < lit ? ' cl' : ''}" style="--c:${c};--r:${r};--o:${order}"></i>`;
      }).join('');
      return `
      <div class="focus">
        <div class="stk">
          <p class="t-m setup" data-m="rise" data-at="100">You shipped</p>
          <p class="t-num big" data-m="count" data-at="380" data-dur="1300" data-pulse="0.8">${f('git.commits')}</p>
          <p class="t-l unit" data-m="slam" data-at="560" data-pulse="0.3">commits in ${f('meta.year', 'raw')}.</p>
          <div class="dots" aria-hidden="true">${dots}</div>
          <p class="t-m claude" data-m="rise" data-at="${LIT + 200}"><b data-m="count" data-at="${LIT + 200}" data-dur="1100">${f('git.commits.claude')}</b> of them say Claude helped.</p>
          <p class="t-s more" data-m="rise" data-at="${LIT + 1300}">Across ${f('git.repos')} repos.<br>Biggest day: ${f('git.topDay', 'day')}, ${f('git.topDay.commits')} commits.</p>
        </div>
      </div>`;
    },
    layout(el, sys) { sys.fit(el.querySelector('.big'), 300, 150); },
    frame(el, sys) {
      // the columns fall in from the left with a small bounce; then the Claude share lights up in order
      const st = el._cm || (el._cm = { d: [...el.querySelectorAll('.d')].map((n) => ({ n, c: +n.style.getPropertyValue('--c'), r: +n.style.getPropertyValue('--r'), o: +n.style.getPropertyValue('--o'), cl: n.classList.contains('cl') })), hit: -1 });
      const t = sys.bt(0), u = sys.unit(el), reduce = Wrapped.api.reduce;
      for (const x of st.d) {
        const k = sys.final ? 1 : reduce ? (t < T0 ? 0 : 1) : sys.clamp((t - T0 - x.c * CSTEP - (ROWS - 1 - x.r) * 16) / FALL);
        const e = k <= 0 ? 0 : k < 0.72 ? Math.pow(k / 0.72, 2) : 1 - Math.sin((k - 0.72) / 0.28 * Math.PI) * 0.12;
        x.n.style.translate = `0 ${((1 - e) * -(56 + x.r * 5) * u).toFixed(1)}px`;
        x.n.style.opacity = sys.clamp(k * 2.2).toFixed(3);
        if (x.cl) x.n.classList.toggle('on', sys.final || t - LIT - x.o * LSTEP >= 0);
      }
      const col = Math.floor((t - T0) / CSTEP);
      if (!sys.final && col > st.hit && col >= 0 && col < COLS && col % 4 === 0) { st.hit = col; sys.Field.kick(0.25); }
      if (t < 0) st.hit = -1;
      if (t >= LIT && !st.lit && !sys.final) { st.lit = true; sys.Field.kick(0.7); Wrapped.api.Sound.sfx('shimmer', 0.4); }
      if (t < 0) st.lit = false;
    },
  });
})();
