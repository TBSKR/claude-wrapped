// 16 tokens: a stack of paper grows sheet by sheet, and the count rides up on top of it.
// The count comes from the source with the longest period: the Helmsman daybook, else the transcripts.
/* @facts tokens.output tokens.source */
(() => {
  const N = 46, T0 = 650, STEP = 34, DROP = 260; // sheets; ms in the beat
  const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
  Wrapped.slide({
    id: 'tokens',
    theme: 'growth',
    beats: [5600],
    field: { pal: 'growth', blobs: [[-50, 60, 190, 120, 0.95], [440, 90, 170, 130, 0.85], [195, 800, 340, 150, 1.1], [-80, 560, 120, 140, 0.6], [470, 520, 120, 150, 0.6]], clear: { sel: '.stk', pad: [22, 18], level: 0.12 } },
    receiptNote: 'Output tokens are the tokens that Claude wrote. The count covers only the period in the row below: the source does not reach further back.',
    html: ({ f }) => {
      const r = Wrapped.sys.rng(16);
      const sheets = Array.from({ length: N }, (_, i) => `<i class="sh" style="--x:${((r() - 0.5) * 9).toFixed(1)};--r:${((r() - 0.5) * 2.4).toFixed(2)};--w:${(0.94 + r() * 0.06).toFixed(3)}"></i>`).join('');
      return `
      <div class="focus">
        <div class="stk">
          <p class="t-m setup" data-m="rise" data-at="100">Since ${f('tokens.output', 'periodMonth')}, Claude wrote</p>
          <div class="ride">
            <p class="t-num big"><span class="run">${f('tokens.output', 'compact')}</span></p>
            <p class="t-l unit">tokens for you.</p>
          </div>
          <div class="pile" aria-hidden="true"><i class="page"></i>${sheets}</div>
          <p class="t-s meaning" data-m="rise" data-at="${T0 + N * STEP + 500}">All ${f('tokens.output')} of them, per ${f('tokens.source')}.</p>
        </div>
      </div>`;
    },
    layout(el, sys) {
      // the count passes through wider strings than its final one (371.7M before 4.3B): fit the widest
      const big = el.querySelector('.big'), run = el.querySelector('.run .fact'), keep = run.textContent;
      const v = Wrapped.api.val('tokens.output');
      const tries = [keep, ...[[1e3, 'K'], [1e6, 'M'], [1e9, 'B'], [1e12, 'T']].filter(([n]) => v >= n).map(([, u]) => '888.8' + u)];
      let size = 132;
      for (const t of tries) { run.textContent = t; size = Math.min(size, sys.fit(big, 320, 132)); }
      run.textContent = keep;
      big.style.fontSize = (size * sys.unit(el)).toFixed(2) + 'px';
    },
    frame(el, sys) {
      // the sheets land one by one from the bottom; the count and its line ride on the top sheet
      const st = el._tk || (el._tk = { sh: [...el.querySelectorAll('.sh')], ride: el.querySelector('.ride'), page: el.querySelector('.page'), pile: el.querySelector('.pile'), run: el.querySelector('.run .fact'), final: el.querySelector('.run .fact').textContent, v: Wrapped.api.val('tokens.output'), hit: 0 });
      const t = sys.bt(0), u = sys.unit(el), reduce = Wrapped.api.reduce;
      let on = 0;
      st.sh.forEach((s, i) => {
        const k = sys.final ? 1 : reduce ? (t < T0 ? 0 : 1) : sys.clamp((t - T0 - i * STEP) / DROP);
        if (k > 0) on = i + 1;
        s.style.opacity = sys.clamp(k * 2.5).toFixed(3);
        s.style.translate = `0 ${((1 - sys.eo3(k)) * -16 * u).toFixed(1)}px`;
      });
      const kk = sys.final ? 1 : on / N;
      const H = st.pile.offsetHeight;
      st.ride.style.transform = `translateY(${((1 - kk) * H).toFixed(1)}px)`;
      st.page.style.translate = `0 ${((1 - kk) * H).toFixed(1)}px`;
      st.page.style.opacity = on > 0 ? '1' : '0';
      st.ride.style.opacity = t < 0 && !sys.final ? '0' : sys.clamp((t - 300) / 300).toFixed(3);
      const c = st.v * Math.pow(kk, 1.6);
      const txt = kk >= 1 ? st.final : compact.format(Math.round(c));
      if (st.run.textContent !== txt) st.run.textContent = txt;
      // a soft tick every few sheets
      if (!sys.final && on > st.hit && on % 8 === 0) { st.hit = on; sys.Field.kick(0.22); }
      if (on === 1 && st.hit > 1) st.hit = 0;
      if (t < 0) st.hit = 0;
      if (on === 1 && !st.started && !sys.final) { st.started = true; Wrapped.api.Sound.sfx('riser', 0.35); }
      if (t < 0) st.started = false;
    },
  });
})();
