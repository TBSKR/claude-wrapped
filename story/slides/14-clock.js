// 14 clock: a 24-hour dial draws itself, midnight at the top; the peak hour flares and its hour slams into the middle.
// Beat 0 lights the top block and names the person; beat 1 lights the night arc and sets the nights against the mornings.
// The dial has no hour labels: the only hour shown is the peak, and it comes from a fact.
/* @facts hour.block.top hour.block.top.pct hour.peak hour.block.night hour.block.morning hour.00 hour.01 hour.02 hour.03 hour.04 hour.05 hour.06 hour.07 hour.08 hour.09 hour.10 hour.11 hour.12 hour.13 hour.14 hour.15 hour.16 hour.17 hour.18 hour.19 hour.20 hour.21 hour.22 hour.23 */
(() => {
  const HOURS = Array.from({ length: 24 }, (_, h) => 'hour.' + String(h).padStart(2, '0'));
  // the blocks of the day, as the hour.block facts count them
  const BLOCK = { night: [0, 4], morning: [5, 11], afternoon: [12, 17], evening: [18, 23] };
  const R0 = 92, L = 58; // inner radius and longest bar, in svg units (the dial is 320 units wide)
  const T0 = 400, STEP = 36, GROW = 360; // ms in beat 0: the bars grow one hour after another
  const ARC = T0 + 23 * STEP + GROW + 150; // the top block lights up
  const NIGHT = 380, NSTEP = 90; // ms in beat 1: the night arc lights up, hour by hour
  const ang = (h) => h / 24 * Math.PI * 2;
  const tip = (h, r) => [Math.sin(ang(h)) * r, -Math.cos(ang(h)) * r];
  const inb = (h, b) => h >= b[0] && h <= b[1];
  let PEAK = 0, LEN = [], TOP = BLOCK.afternoon;

  Wrapped.slide({
    id: 'clock',
    theme: 'night',
    beats: [4300, 4600],
    field: { pal: 'night', blobs: [[195, -170, 300, 200, 1.1], [195, 870, 300, 200, 1.1], [-90, 360, 110, 220, 0.6], [480, 360, 110, 220, 0.6]], clear: { sel: '.stk', pad: [20, 18], level: 0.12 } },
    receiptNote: 'Midnight is at the top of the dial; the hours run clockwise. Each bar counts the prompts in one hour of the day, over all days of the year. The blocks of the day (night, morning, afternoon, evening) are the ones in the facts below.',
    html: ({ f, val }) => {
      const v = HOURS.map((id) => val(id)), max = Math.max(...v);
      PEAK = v.indexOf(max);
      TOP = BLOCK[val('hour.block.top')] || BLOCK.afternoon;
      LEN = v.map((x) => Math.max(2.5, x / max * L));
      const bars = HOURS.map((id, h) => {
        const [x, y] = tip(h, R0);
        const cls = ['hb', h === PEAK ? 'pk' : '', inb(h, TOP) ? 'top' : '', inb(h, BLOCK.night) ? 'ngt' : ''].filter(Boolean).join(' ');
        return `<line class="${cls}" x1="${x.toFixed(2)}" y1="${y.toFixed(2)}" x2="${x.toFixed(2)}" y2="${y.toFixed(2)}"/>`;
      }).join('');
      const dots = HOURS.map((_, h) => { const [x, y] = tip(h, R0 - 13); return `<circle class="dot" cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="${h % 6 ? 1.1 : 2}"/>`; }).join('');
      const a = /^[aeiou]/i.test(String(val('hour.block.top'))) ? 'an' : 'a';
      const WHEN = { night: 'after midnight', morning: 'before noon', afternoon: 'between noon and dinner', evening: 'after dinner' }[val('hour.block.top')] || '';
      const n = val('hour.block.night'), m = val('hour.block.morning');
      const NIGHTS = n > m ? 'Your <span class="moon">nights</span> beat your mornings.' : n >= m * 0.75 ? 'Your <span class="moon">nights</span> almost matched your mornings.' : 'Your <span class="moon">nights</span> stayed quieter than your mornings.';
      return `
      <div class="focus">
        <div class="stk">
          <div class="hd">
            <p class="t-l label" data-m="slam" data-at="${ARC + 120}" data-pulse="0.7" data-sfx="hit">You're ${a} <span class="sun">${f('hour.block.top')}</span> person.</p>
            <p class="t-s share" data-m="rise" data-at="${ARC + 620}"><b>${f('hour.block.top.pct')}%</b> of all your prompts landed ${WHEN}.</p>
          </div>
          <div class="dial">
            <svg class="dsvg" viewBox="-160 -160 320 320" aria-hidden="true"><g class="dots">${dots}</g><circle class="flare" r="0"/>${bars}</svg>
            <div class="hrw">
              <p class="t-num hr" data-m="slam" data-at="${T0 + PEAK * STEP + GROW + 60}" data-dur="360" data-pulse="1">${f('hour.peak', 'hour')}</p>
              <p class="pkl" data-m="fade" data-at="${T0 + PEAK * STEP + GROW + 360}">peak hour</p>
            </div>
          </div>
          <div class="nb">
            <p class="t-m nl" data-m="rise" data-b="1" data-at="${NIGHT + 5 * NSTEP + 120}">${NIGHTS}</p>
            <p class="t-s nc" data-m="rise" data-b="1" data-at="${NIGHT + 5 * NSTEP + 520}"><b>${f('hour.block.night')}</b> after midnight, <b>${f('hour.block.morning')}</b> in the morning.</p>
          </div>
        </div>
      </div>`;
    },
    layout(el, sys) {
      // the hour fits inside the ring of dots, at any dial size
      const ds = el.querySelector('.dial').offsetWidth / sys.unit(el);
      sys.fit(el.querySelector('.hr'), ds * 0.4, 64);
    },
    frame(el, sys) {
      const st = el._ck || (el._ck = { bars: [...el.querySelectorAll('.hb')], flare: el.querySelector('.flare'), stk: el.querySelector('.stk'), nb: el.querySelector('.nb'), hit: false, nit: false });
      const t = sys.bt(0), t1 = sys.bt(1), reduce = Wrapped.api.reduce, fin = sys.final;
      // the bars grow one hour after another, clockwise from midnight; the peak flares when it lands
      st.bars.forEach((b, h) => {
        const k = fin ? 1 : reduce ? (t < T0 ? 0 : 1) : sys.clamp((t - T0 - h * STEP) / GROW);
        const e = k <= 0 ? 0 : 1 - Math.pow(1 - k, 3) + Math.sin(k * Math.PI) * 0.08;
        const [x, y] = tip(h, R0 + LEN[h] * e);
        b.setAttribute('x2', x.toFixed(2)); b.setAttribute('y2', y.toFixed(2));
        b.style.opacity = k > 0 ? '1' : '0';
        // the night arc lights hour by hour in beat 1
        const nk = !b.classList.contains('ngt') || t1 < 0 ? 0 : fin || reduce ? 1 : sys.clamp((t1 - NIGHT - h * NSTEP) / 260);
        b.classList.toggle('on', nk > 0);
      });
      const tp = t - T0 - PEAK * STEP - GROW;
      const [fx, fy] = tip(PEAK, R0 + LEN[PEAK]);
      st.flare.setAttribute('cx', fx.toFixed(2)); st.flare.setAttribute('cy', fy.toFixed(2));
      const fk = fin || reduce ? 1 : sys.clamp(tp / 900);
      st.flare.setAttribute('r', (6 + 34 * sys.eo3(fk)).toFixed(2));
      st.flare.style.opacity = fin || reduce ? '0' : tp < 0 ? '0' : (0.9 * (1 - fk)).toFixed(3);
      el.classList.toggle('lit', fin || tp >= 0);
      // beat 0: the top block glows; beat 1 lights the night and keeps the top block softer
      el.classList.toggle('arc', (fin || t >= ARC) && t1 < 0);
      el.classList.toggle('night', t1 >= 0);
      if (tp >= 0 && !st.hit && !fin) { st.hit = true; sys.Field.kick(0.7); }
      if (t1 >= NIGHT && !st.nit && !fin) { st.nit = true; sys.Field.kick(0.5); }
      if (t < 0) st.hit = false;
      if (t1 < 0) st.nit = false;
      // beat 0 keeps the label and the dial centered; beat 1 slides them up to make room for the night line
      const shift = (st.nb.offsetHeight + parseFloat(getComputedStyle(st.nb).marginTop)) / 2;
      const k = fin || reduce ? (t1 >= 0 ? 1 : 0) : sys.eio(t1 / 620);
      const tr = `0 ${(t1 < 0 ? shift : shift * (1 - k)).toFixed(1)}px`;
      if (st.stk.style.translate !== tr) st.stk.style.translate = tr;
    },
  });
})();
