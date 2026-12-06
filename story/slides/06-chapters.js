// 6 chapters: a tear-off pad of months. Each page is one exact prompt with its date and minute.
// One beat per page: the page lifts off over the top and the next month is under it. Every language stays as typed.
// The pages are the chapter quotes that the session picked (three to eight), in time order.
/* @facts q.chapter.1 q.chapter.2 q.chapter.3 */
/* @optional q.chapter.* */
(() => {
  // [quote id, the key word on that page that the session marked: the pen highlights it]
  const F = Wrapped.FACTS;
  const PAGES = [];
  for (let i = 1; i <= 8 && F['q.chapter.' + i]; i++) PAGES.push(['q.chapter.' + i, F[`q.chapter.${i}.word`] ? String(F[`q.chapter.${i}.word`].value) : null]);
  const FLIP = 460; // ms: a page lifts off
  // a page stays long enough to read it: more letters, more time
  const read = (id) => Math.round(Math.min(4200, Math.max(1900, 1300 + String(Wrapped.FACTS[id].value).length * 26)));
  const beats = PAGES.map(([id], i) => read(id) + (i === 0 ? 900 : 0));
  Wrapped.slide({
    id: 'chapters',
    theme: 'pool',
    beats,
    field: { pal: 'pool', blobs: [[-40, -150, 160, 130, 1.05, '.pad'], [440, -60, 150, 150, 1.0, '.pad'], [195, 250, 330, 70, 0.7, '.pad'], [-30, 170, 140, 110, 0.8, '.pad'], [430, 220, 150, 100, 0.85, '.pad']], clear: { sel: '.setup', pad: [26, 16], level: 0.1 } },
    receiptNote: 'Each page is an exact part of one prompt, with the minute it was typed. The words stay in the language they were typed in. A month with no page is not missing data. The pages were picked from samples of your prompts.',
    html: ({ f, q }) => `
      <div class="focus">
        <p class="t-m setup" data-m="rise" data-at="80">The year, page by page.</p>
        <div class="pad">
          <i class="lf l3" aria-hidden="true"></i><i class="lf l2" aria-hidden="true"></i><i class="lf l1" aria-hidden="true"></i>
          ${PAGES.map(([id], i) => `
          <div class="pg" style="z-index:${20 - i}">
            <p class="mo">${f(id, 'periodMonth')}</p>
            <div class="qa"><p class="qt">“${Wrapped.sys.md(q(id))}”</p></div>
            <p class="dt">${f(id, 'periodDay')} <i>·</i> ${f(id, 'periodTime')}</p>
          </div>`).join('')}
          <i class="bind" aria-hidden="true">${'<b></b>'.repeat(9)}</i>
        </div>
      </div>`,
    layout(el, sys) {
      el.querySelectorAll('.qt').forEach((n) => sys.fitBox(n, 250, 206, 44, 17));
    },
    pen(el, sys) {
      const u = sys.unit(el), pages = [...el.querySelectorAll('.pg')], marks = [];
      // one gesture per page: a highlighter swipe behind his key word, drawn on the paper under the type.
      // The words sit mid-line with tight neighbors, so a circle would cross their letters
      PAGES.forEach(([, word], i) => {
        if (!word) return;
        const w = sys.textBox(el, pages[i].querySelector('.qt'), word);
        if (!w) return;
        const b = i, out = i < PAGES.length - 1 ? i + 1 : null, at = i === 0 ? 1900 : 900, seed = 40 + i * 3;
        marks.push({ strokes: sys.G.swipe(w, seed), host: pages[i], nib: 'marker', b, at, dur: 380, w: (w.h / u) * 0.6, alpha: 0.42, seed, out });
      });
      return marks;
    },
    frame(el, sys) {
      // page i lifts off over the binding when beat i + 1 starts; the first page rises in with the slide
      const fin = sys.final, red = Wrapped.api.reduce;
      const st = el._pad || (el._pad = { pages: [...el.querySelectorAll('.pg')], last: [], pad: el.querySelector('.pad'), swish: [] });
      const t0 = sys.bt(0), rise = fin ? 1 : red ? (t0 < 0 ? 0 : 1) : sys.eo3((t0 - 300) / 650);
      st.pad.style.opacity = sys.clamp(rise * 1.6).toFixed(3);
      st.pad.style.transform = `translateY(${((1 - rise) * 26).toFixed(1)}px)`;
      st.pages.forEach((p, i) => {
        const tb = i < st.pages.length - 1 ? sys.bt(i + 1) : -1;
        const k = tb < 0 ? 0 : fin || red ? 1 : sys.clamp(tb / FLIP);
        if (tb >= 0 && !st.swish[i] && !fin) { st.swish[i] = true; Wrapped.api.Sound.sfx('flip', 0.4); }
        if (tb < 0) st.swish[i] = false;
        const e = k * k * (3 - 2 * k), key = e.toFixed(3);
        if (st.last[i] === key) return;
        st.last[i] = key;
        p.style.visibility = e >= 0.999 ? 'hidden' : '';
        p.style.transform = e === 0 ? '' : `rotateX(${(e * 118).toFixed(2)}deg) translateY(${(-e * 4).toFixed(2)}%)`;
        p.style.filter = e === 0 ? '' : `brightness(${(1 - e * 0.25).toFixed(3)})`;
      });
    },
  });
})();
