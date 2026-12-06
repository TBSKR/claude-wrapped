// 13 manners: two bars rise side by side, please and thanks. The last line reads the gap between them.
/* @facts phrase.please phrase.thanks */
/* @need phrase.please>=1 */
(() => {
  const COLS = [['phrase.please', 'please'], ['phrase.thanks', 'thanks']];
  const P = Wrapped.api.val('phrase.please'), T = Wrapped.api.val('phrase.thanks');
  const VERDICT = T * 3 < P ? 'Manners:<br>on a budget.' : T > P * 1.5 ? 'Thanks first,<br>please later.' : 'Manners:<br>intact.';
  const T0 = 900, RISE = 1500; // ms: the bars start, and how long the tall one takes
  Wrapped.slide({
    id: 'manners',
    theme: 'fleet',
    beats: [5600],
    field: { pal: 'fleet', blobs: [[-60, 120, 150, 170, 1.0], [450, 90, 140, 150, 0.9], [195, 820, 320, 160, 1.1], [470, 560, 110, 150, 0.6], [-40, 640, 130, 120, 0.7]], clear: { sel: '.stk', pad: [24, 20], level: 0.14 } },
    receiptNote: 'please also counts pls and plz. thanks also counts thank you and thx. A prompt counts once, however often it says the word. Only English words count.',
    html: ({ f, val }) => {
      const max = Math.max(...COLS.map(([id]) => val(id)));
      const cols = COLS.map(([id, word], i) => `
          <div class="col c${i}" style="--h:${Math.max(0.045, val(id) / max).toFixed(4)}">
            <p class="cn"><span class="run">${f(id)}</span></p>
            <div class="bar"><i></i></div>
            <p class="cw" data-m="rise" data-at="${560 + i * 90}">${word}</p>
          </div>`).join('');
      return `
      <div class="focus">
        <div class="stk">
          <p class="t-m setup" data-m="rise" data-at="100">How polite were you?</p>
          <div class="podium">${cols}</div>
          <p class="t-l meaning" data-m="slam" data-at="${T0 + RISE + 500}" data-pulse="0.7" data-sfx="hit">${VERDICT}</p>
        </div>
      </div>`;
    },
    layout(el, sys) {
      // both counts share one size, small enough that neither runs into the other column or off the screen
      const cns = [...el.querySelectorAll('.cn')];
      const size = Math.min(96, ...cns.map((n) => sys.fit(n, 150, 96, 30)));
      for (const n of cns) n.style.fontSize = (size * sys.unit(el)).toFixed(2) + 'px';
    },
    frame(el, sys) {
      // the bars rise at the same speed; each count runs with its bar and rides on its top
      const st = el._mn || (el._mn = { cols: [...el.querySelectorAll('.col')].map((c) => ({ c, bar: c.querySelector('.bar i'), cn: c.querySelector('.cn'), run: c.querySelector('.run .fact'), final: c.querySelector('.run .fact').textContent, v: Wrapped.api.val(c.querySelector('.run .fact').dataset.fact) })), hit: false });
      const max = Math.max(...st.cols.map((x) => x.v)), t = sys.bt(0) - T0, u = sys.unit(el);
      for (const x of st.cols) {
        const h = x.c.querySelector('.bar').offsetHeight;
        const c = sys.final || Wrapped.api.reduce ? (t < 0 ? 0 : x.v) : t < 0 ? 0 : Math.min(x.v, max * sys.eo3(Math.min(1, t / RISE)));
        const k = x.v ? Math.max(c / x.v, 0) : (t < 0 && !sys.final ? 0 : 1);
        x.bar.style.transform = `scaleY(${k.toFixed(4)})`;
        x.cn.style.transform = `translateY(${((1 - k) * h).toFixed(1)}px)`;
        x.cn.style.opacity = t < 0 && !sys.final ? '0' : '1';
        const txt = c >= x.v ? x.final : sys.nf.format(Math.round(c));
        if (x.run.textContent !== txt) x.run.textContent = txt;
        x.c.classList.toggle('done', c >= x.v);
      }
      if (t >= 0 && !st.hit && !sys.final) { st.hit = true; Wrapped.api.Sound.sfx('riser', 0.3); }
      if (t < 0) st.hit = false;
    },
  });
})();
