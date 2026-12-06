// 1 cover: lines of the person's year fall past, then the title slams in on the field. Tap to start.
// The stream uses every quote that the session picked; with no quotes, the title lands on an empty field.
/* @facts meta.year prompts.total */
/* @optional q.* */
(() => {
  // **word** in a prompt shows as bold; the stars stay in the text (hidden), so the quote is still exact
  const md = (h) => h.replace(/\*\*([^*<]+)\*\*/g, '<b><i class="mk">**</i>$1<i class="mk">**</i></b>');
  const ORDER = ['q.first', 'q.chapter.', 'q.extra.', 'q.dayone2', 'q.ending', 'q.title'];
  const STREAM = Object.keys(Wrapped.FACTS).filter((id) => /^q\.[a-z0-9.]+$/.test(id) && !id.endsWith('.word'))
    .sort((a, b) => ORDER.findIndex((p) => a.startsWith(p)) - ORDER.findIndex((p) => b.startsWith(p)) || a.localeCompare(b, 'en', { numeric: true })).slice(0, 11);
  Wrapped.slide({
    id: 'cover',
    theme: 'key',
    beats: [3600, 'wait'],
    tapResumes: true,
    field: { pal: 'key', blobs: [[60, -10, 240, 100, 0.95, '.title'], [335, 55, 230, 95, 0.95, '.title'], [200, 92, 220, 46, 0.5, '.title'], [365, -250, 190, 95, 0.85, '.title'], [25, 735, 250, 130, 0.9]], clear: { sel: '.low', pad: [30, 20], level: 0.06 } },
    receiptNote: 'The lines that fall past are exact quotes from your prompts. The count covers the period in the row below.',
    html: ({ f, q }) => `
      <div class="stream" aria-hidden="true">${STREAM.map((id) => md(q(id, 'sl'))).join('')}</div>
      <div class="focus">
        <h1 class="title" aria-label="Claude Wrapped">
          <span class="tl tl-0" data-m="slam" data-at="1500" data-pulse="0.8" data-sfx="hit">Claude</span>
          <span class="tl tl-1" data-m="slam" data-at="1640" data-pulse="0.6">Wrapped</span>
          <span class="tl tl-2" data-m="slam" data-at="1780" data-pulse="1">${f('meta.year', 'raw')}</span>
        </h1>
        <div class="low">
          <p class="t-m setup" data-m="rise" data-at="2150">A year, in your own words.</p>
          <p class="t-l count" data-m="count" data-at="2450" data-dur="1000">${f('prompts.total')}</p>
          <p class="t-s" data-m="rise" data-at="2700">prompts you typed to Claude</p>
        </div>
      </div>
      <button class="pill start" data-interactive data-m="rise" data-b="1" data-at="0" aria-label="Start the story">Start</button>`,
    layout(el, sys) {
      for (const n of el.querySelectorAll('.tl')) sys.fit(n, 292, 132);
    },
    frame(el, sys) {
      // the stream: his own lines fall past, fast, and are gone when the title lands
      const t = sys.bt(0), u = sys.unit(el);
      const lines = el.querySelectorAll('.stream .sl');
      lines.forEach((n, i) => {
        const t0 = i * 115, k = (t - t0) / 1150;
        if (sys.final || t < t0 || k >= 1) { n.style.opacity = '0'; return; }
        const e = k * k * (1.6 - 0.6 * k);
        const y = -80 + e * 820;
        const x = ((i * 53) % 7 - 3) * 14;
        const sc = 0.7 + ((i * 37) % 5) * 0.12;
        n.style.opacity = (Math.sin(Math.PI * Math.min(1, k * 1.15)) * (0.55 + 0.4 * ((i * 29) % 3) / 2)).toFixed(3);
        n.style.transform = `translate(${(x * u).toFixed(1)}px, ${(y * u).toFixed(1)}px) scale(${sc.toFixed(2)})`;
        n.style.filter = `blur(${(k > 0.6 ? (k - 0.6) * 4 : 0).toFixed(1)}px)`;
      });
    },
    enter(el, beat, api) {
      el.querySelector('.start').onclick = (e) => { e.stopPropagation(); api.resume(); };
    },
  });
})();
