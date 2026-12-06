// 8 guess: a wait beat. The pen strikes a wrong pick, the answer pill lights up, then the answer slams in.
// The two wrong choices are facts too (made from the answer by a fixed rule, not data), written as words.
// It needs the Helmsman cell ledger; without it the slide drops.
(() => {
  Wrapped.slide({
    id: 'guess',
    theme: 'listen',
    beats: [1500, 'wait', 3400],
    field: { pal: 'listen', blobs: [[195, -160, 300, 200, 1.15], [195, 860, 310, 205, 1.15]], clear: { sel: '.focus > *', pad: [14, 16], level: 0.14 }, ripple: 1, rings: 3.4 },
    receiptNote: 'The two wrong choices come from the answer by a fixed rule; they are not data. The answer is the highest count of open cells in the Helmsman ledger.',
    html: ({ f }) => `
      <div class="focus">
      <div class="qwrap"><p class="t-l question" data-m="slam" data-at="120" data-pulse="0.5">At your peak, how many Claude sessions did you run at once?</p></div>
      <div class="answer">
        <p class="t-num qmark" data-m="slam" data-at="330" data-pulse="0.6" data-out="2" aria-hidden="true">?</p>
        <p class="t-num big" data-m="slam" data-b="2" data-at="520" data-dur="380" data-pulse="1" data-sfx="hit">${f('hm.maxConcurrent')}</p>
        <p class="t-m sub" data-m="rise" data-b="2" data-at="1050">sessions open at the same time.</p>
      </div>
      <p class="t-s hint" data-m="fade" data-b="1" data-at="0" data-out="2">Tap your guess.</p>
      <div class="picks" data-interactive>
        <button class="pick" data-pick="five" data-m="slam" data-at="600"><span class="pl">${f('guess.decoy.1', 'Words')}</span></button>
        <button class="pick" data-pick="answer" data-m="slam" data-at="720"><span class="pl">${f('hm.maxConcurrent', 'Words')}</span></button>
        <button class="pick" data-pick="twelve" data-m="slam" data-at="840"><span class="pl">${f('guess.decoy.2', 'Words')}</span></button>
      </div>
      </div>`,
    pen(el, sys) {
      const g = el.dataset.guess;
      if (!g) return [];
      // one gesture: his own wrong pick is struck through; a right pick gets no mark, the lit pill is enough
      if (g === 'answer') return [];
      const u = sys.unit(el), w = sys.box(el, `.pick[data-pick="${g}"] .pl`);
      // the strike draws on the pill, behind its letters
      return [{ strokes: sys.G.line(w.x - 12 * u, w.cy + 3 * u, w.r + 12 * u, w.cy - 4 * u, 31, 2 * u), host: `.pick[data-pick="${g}"]`, b: 2, at: 60, dur: 260, w: 6.5, seed: 31 }];
    },
    frame(el, sys) { el.classList.toggle('revealed', sys.bt(2) >= 0); },
    enter(el, beat, api) {
      if (beat < 2) { delete el.dataset.guess; el.querySelectorAll('.pick').forEach((p) => p.classList.remove('picked', 'wrong')); Wrapped.sys.rebuildPen(el); }
      el.querySelectorAll('.pick').forEach((p) => {
        p.onclick = (e) => {
          e.stopPropagation();
          if (el.dataset.guess || Wrapped.story.slides[Wrapped.story.index].el !== el || Wrapped.story.beat !== 1) return;
          pick(el, p.dataset.pick, api);
        };
      });
    },
    beat(el, b, api) {
      // the strip shows the whole game: it picks a wrong answer by itself
      if (b === 1 && api.STRIP) setTimeout(() => { if (!el.dataset.guess) pick(el, 'twelve', api); }, 900);
      if (b < 2 && el.dataset.guess) { delete el.dataset.guess; el.querySelectorAll('.pick').forEach((p) => p.classList.remove('picked', 'wrong')); Wrapped.sys.rebuildPen(el); }
    },
    shot(el) { setPick(el, 'twelve'); },
  });
  function setPick(el, k) {
    el.dataset.guess = k;
    el.querySelector(`.pick[data-pick="${k}"]`).classList.add('picked');
    if (k !== 'answer') el.querySelector(`.pick[data-pick="${k}"]`).classList.add('wrong');
    Wrapped.sys.rebuildPen(el);
  }
  function pick(el, k, api) {
    setPick(el, k);
    api.Sound.sfx('tap', 0.6);
    api.resume();
  }
})();
