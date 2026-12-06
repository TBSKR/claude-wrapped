// 4 climb: twelve columns of light rise month by month and the count runs with them, up to the total of the year.
// The peak month is the one hero column: it lights up and its name and count land on top of it.
// A month with no data (before the first prompt, or still to come) stays an empty slot.
/* @facts meta.year month.peak prompts.total */
/* @optional month.* */
(() => {
  const F = Wrapped.FACTS, Y = String(F['meta.year'].value);
  const MONTHS = Array.from({ length: 12 }, (_, i) => `month.${Y}-${String(i + 1).padStart(2, '0')}`);
  const PART = 'month.partial' in F ? MONTHS.indexOf('month.' + F['month.partial'].value) : -1;
  const PEAK = MONTHS.indexOf('month.' + F['month.peak'].value);
  const WHERE = PEAK >= 8 ? 'near the end' : PEAK <= 3 ? 'early' : 'in the middle of the year';
  const LETTERS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
  const T0 = 900, STEP = 150, RISE = 520;
  Wrapped.slide({
    id: 'climb',
    theme: 'growth',
    beats: [5600],
    field: { pal: 'growth', blobs: [[40, 790, 230, 140, 1.15], [350, 800, 230, 150, 1.15], [405, 0, 150, 95, 0.8], [-20, 20, 110, 75, 0.45], [195, 880, 360, 120, 0.9]], clear: { sel: '.focus > *', pad: [10, 16], level: 0.18 } },
    receiptNote: PART >= 0 ? 'The year is not over: the last month holds only the days so far, so its column is drawn as an outline.' : 'Each column counts the prompts of one month.',
    html: ({ f, val }) => {
      const vals = MONTHS.map((id) => (id in F ? val(id) : 0));
      const max = Math.max(1, ...vals);
      const bars = MONTHS.map((id, i) => {
        const h = Math.max(0.025, vals[i] / max), peak = i === PEAK;
        const hero = peak ? `<div class="hero${PEAK < 6 ? ' early' : ''}" data-m="slam" data-at="2950" data-dur="320" data-pulse="0.7" data-sfx="hit"><span class="hm">${f('month.peak', 'month')}</span><span class="hv">${f(id)}</span></div>` : '';
        return `<div class="col${peak ? ' peak' : ''}${i === PART ? ' part' : ''}${id in F ? '' : ' none'}" style="--h:${h.toFixed(4)}">${hero}<div class="bar"><i></i></div><span class="bm" aria-hidden="true">${LETTERS[i]}</span></div>`;
      }).join('');
      return `
      <div class="focus">
        <p class="t-m" data-m="rise" data-at="100">You sent</p>
        <p class="t-num total"><span class="run">${f('prompts.total')}</span></p>
        <p class="t-l unit" data-m="slam" data-at="380">prompts.</p>
        <div class="chart" aria-label="Prompts per month, January to December">${bars}</div>
        <p class="t-m meaning" data-m="rise" data-at="3600">Your biggest month came ${WHERE}.${PART >= 0 && PART !== PEAK ? ` ${f('month.partial', 'month')} so far: ${f(MONTHS[PART])}.` : ''}</p>
      </div>`;
    },
    layout(el, sys) { sys.fit(el.querySelector('.total'), 330, 104); },
    frame(el, sys) {
      // the bars rise one month at a time; the total counts the months that have risen so far
      const t = sys.bt(0);
      const st = el._climb || (el._climb = { bars: [...el.querySelectorAll('.col')], run: el.querySelector('.run'), total: el.querySelector('.run').textContent, vals: MONTHS.map((id) => (id in F ? Wrapped.api.val(id) : 0)), riser: false });
      let sum = 0, all = true;
      st.bars.forEach((b, i) => {
        const k = sys.final ? 1 : Wrapped.api.reduce ? (t < 0 ? 0 : 1) : sys.clamp((t - T0 - i * STEP) / RISE);
        const e = k <= 0 ? 0 : 1 - Math.pow(1 - k, 3) + Math.sin(k * Math.PI) * 0.06;
        b.style.setProperty('--k', e.toFixed(4));
        b.classList.toggle('in', k > 0.85);
        sum += st.vals[i] * sys.clamp(k);
        if (k < 1) all = false;
      });
      if (t >= T0 && !st.riser && !sys.final) { st.riser = true; Wrapped.api.Sound.sfx('riser', 0.4); }
      if (t < 0) st.riser = false;
      const txt = all ? st.total : sys.nf.format(Math.round(sum));
      if (st.run.textContent !== txt) st.run.textContent = txt;
      st.run.parentElement.style.opacity = t < 0 ? 0 : sys.eo3(t / 300);
      // when all columns stand, the peak month lights up
      el.classList.toggle('lit', sys.final || t >= 2900);
    },
  });
})();
