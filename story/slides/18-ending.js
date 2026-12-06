// 18 ending: a prompt that the session picked types out (best the one that asked for this Wrapped); the pen marks
// the word that the session chose. Then the answer lands under it. The field mirrors day one.
/* @facts q.ending */
/* @optional q.ending.word */
(() => {
  const TYPE = 950, STEPMS = 44;
  const F = Wrapped.FACTS, WORD = 'q.ending.word' in F ? String(F['q.ending.word'].value) : null;
  Wrapped.slide({
    id: 'ending',
    theme: 'night',
    beats: [5200, 4400],
    field: { pal: 'night', blobs: [[195, -150, 290, 210, 1.15], [195, 850, 290, 210, 1.15], [-40, 340, 60, 130, 0.3]], clear: { sel: '.stk', pad: [16, 18], level: 0.16 }, ripple: 1, rings: 3 },
    receiptNote: 'The line is an exact quote, typos included.',
    html: ({ f }) => `
      <div class="focus">
        <div class="stk">
          <div class="a">
            <p class="t-m when" data-m="rise" data-at="100">${f('q.ending', 'periodDay')}, ${f('q.ending', 'periodTime')}.</p>
            <p class="t-l setup" data-m="slam" data-at="400" data-pulse="0.5">${/\bwrapped\b/i.test(String(F['q.ending'].value)) ? 'You asked for this:' : 'You typed:'}</p>
            <div class="typedbox" data-m="fade" data-at="760">
              <span class="chev" aria-hidden="true">&gt;</span>
              <span class="tline" data-m="type" data-at="${TYPE}" data-step="${STEPMS}" data-sfx="keys">${Wrapped.sys.typed('q.ending')}</span><span class="caret"></span>
            </div>
          </div>
          <div class="b">
            <p class="t-m so" data-m="rise" data-b="1" data-at="300">So here it is.</p>
            <p class="t-quote big" data-m="words" data-b="1" data-at="700" data-steps="0,300"><span class="ln"><span class="wd">Your</span> <span class="wd">year,</span></span> <span class="ln"><span class="wd">wrapped.</span></span></p>
          </div>
        </div>
      </div>`,
    layout(el, sys) {
      const lns = [...el.querySelectorAll('.big .ln')], size = Math.min(...lns.map((ln) => sys.fit(ln, 318, 92)));
      for (const ln of lns) ln.style.fontSize = (size * sys.unit(el)).toFixed(2) + 'px';
    },
    pen(el, sys) {
      if (!WORD) return [];
      // the typed quote holds one span per word; the mark sits behind the first word of the pick
      const tw = [...el.querySelectorAll('.typed .tw')].find((n) => n.textContent.includes(WORD.split(/\s+/)[0]));
      if (!tw) return [];
      const u = sys.unit(el), g = sys.box(el, tw);
      const done = TYPE + String(Wrapped.api.val('q.ending')).length * STEPMS;
      return [
        // the marked word: a highlighter swipe on the box, behind the letters. A circle would cut the next word
        { strokes: sys.G.swipe(g, 181), host: '.typedbox', nib: 'marker', at: done + 350, dur: 320, w: (g.h / u) * 0.62, alpha: 0.9, seed: 181 },
      ];
    },
    frame(el, sys) {
      // beat 0 shows the top half centered; beat 1 slides it up to make room for the answer. The circle moves with it.
      const st = el._en || (el._en = { stk: el.querySelector('.stk'), b: el.querySelector('.b') });
      const shift = (st.b.offsetHeight + parseFloat(getComputedStyle(st.b).marginTop)) / 2;
      const k = sys.final || Wrapped.api.reduce ? (sys.bt(1) >= 0 ? 1 : 0) : sys.eio(sys.bt(1) / 640);
      const dy = sys.bt(1) < 0 ? shift : shift * (1 - k);
      const tr = `0 ${dy.toFixed(1)}px`;
      for (const n of [st.stk, el.querySelector('svg.pen')]) if (n && n.style.translate !== tr) n.style.translate = tr;
    },
  });
})();
