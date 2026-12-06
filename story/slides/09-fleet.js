// 9 fleet: the peak day. The cells open one after another until the screen is full; then the count slams on top.
// It needs the Helmsman cell ledger; without it the slide drops.
/* @facts hm.maxConcurrent hm.maxConcurrent.day hm.maxConcurrent.time hm.cellsOpened hm.cells.firstDay */
(() => {
  const T0 = 520, STEP = 34;
  Wrapped.slide({
    id: 'fleet',
    theme: 'fleet',
    beats: [5400],
    field: { pal: 'fleet', blobs: [[-75, -90, 105, 160, 1.05, '.board'], [470, 20, 95, 150, 0.95, '.board'], [195, 870, 290, 160, 1.1], [-40, 640, 110, 110, 0.7]], clear: { sel: '.focus > *', pad: [12, 14], level: 0.22 } },
    receiptNote: 'A cell is one Claude Code session in Helmsman. The count is how many were open when a new one opened, not how many worked at once.',
    html: ({ f, val }) => {
      const n = val('hm.maxConcurrent');
      const tiles = Array.from({ length: n }, (_, i) => `<i class="tile" style="--i:${i}"><b></b><s style="--w:${(38 + ((i * 37) % 50)).toFixed(0)}%"></s><s style="--w:${(22 + ((i * 53) % 44)).toFixed(0)}%"></s><s style="--w:${(30 + ((i * 29) % 40)).toFixed(0)}%"></s></i>`).join('');
      return `
      <div class="focus">
        <p class="t-m setup" data-m="rise" data-at="100">${f('hm.maxConcurrent.day', 'day')}, ${f('hm.maxConcurrent.time')}.</p>
        <div class="board">
          <div class="grid" aria-hidden="true">${tiles}</div>
          <div class="over">
            <p class="t-num big" data-m="slam" data-at="2050" data-dur="360" data-pulse="1" data-sfx="hit">${f('hm.maxConcurrent')}</p>
            <p class="t-l lbl" data-m="slam" data-at="2400" data-pulse="0.4">cells open at once.</p>
          </div>
        </div>
        <p class="t-m meaning" data-m="rise" data-at="3000">You opened <b class="n">${f('hm.cellsOpened')}</b> of them in Helmsman since ${f('hm.cells.firstDay', 'day')}.</p>
      </div>`;
    },
    frame(el, sys) {
      // each cell opens with a small pop; the field ticks with them; then they step back behind the count
      const t = sys.bt(0);
      const st = el._fleet || (el._fleet = { tiles: [...el.querySelectorAll('.tile')], last: -1 });
      const dim = sys.final ? 1 : sys.eo3((t - 1950) / 400);
      st.tiles.forEach((tile, i) => {
        const k = sys.final ? 1 : Wrapped.api.reduce ? (t < T0 ? 0 : 1) : sys.clamp((t - T0 - i * STEP) / 260);
        const s = k <= 0 ? 0.6 : sys.slamScale(k) * (0.92 + 0.08 * Math.min(1, k * 2));
        tile.style.opacity = (sys.clamp(k * 3) * (1 - 0.5 * Math.max(0, dim))).toFixed(3);
        tile.style.transform = `scale(${s.toFixed(4)})`;
        tile.classList.toggle('lit', k > 0 && k < 0.7);
      });
      const opened = Math.floor((t - T0) / STEP);
      if (!sys.final && opened > st.last && opened >= 0 && opened < st.tiles.length && opened % 5 === 0) Wrapped.sys.Field.kick(0.25);
      st.last = t < 0 ? -1 : opened;
    },
  });
})();
