// 15 models: a foil pack waits; a tap tears it open, and the top model comes out as one big holo card and flips.
// The rest of the lineup follows as a ranked list under it, like a top-artist reveal.
// The idea of the cards option (pack and holo card), drawn in the Voice system: CSS foil and the field behind. No pen: no typed words here.
// It needs the transcripts; the other models and the line from the stats cache show only when they exist.
/* @facts tx.model.1 tx.model.1.messages tx.model.1.pct meta.year */
/* @optional tx.model.* sc.model.* */
(() => {
  const F = Wrapped.FACTS;
  const IDS = ['tx.model.1', 'tx.model.2', 'tx.model.3', 'tx.model.4'].filter((id) => id in F && `${id}.messages` in F && `${id}.pct` in F);
  const SC = 'sc.model.1' in F && F['sc.model.1'].value !== F['tx.model.1'].value;
  const RISE = 260, FLIP = 760, FDUR = 560; // ms in beat 2: the card rises out of the pack, then flips
  const ROW = 1500, RSTEP = 170, BAR = 520; // ms in beat 2: the ranked rows come in, then their bars grow
  // a crimped edge: a zigzag along the top or bottom of a box, as a polygon in percent
  const crimp = (n, d, top, bottom) => {
    const pts = [];
    for (let i = 0; i <= n; i++) pts.push(`${(i / n * 100).toFixed(2)}% ${top && i % 2 ? d : 0}%`);
    for (let i = n; i >= 0; i--) pts.push(`${(i / n * 100).toFixed(2)}% ${bottom && i % 2 ? 100 - d : 100}%`);
    return `polygon(${pts.join(',')})`;
  };
  // the model name as one fact, split into family and version for the card
  const name = (api, id) => {
    const v = api.fmt(id), i = v.indexOf(' ');
    const fam = i < 0 ? v : v.slice(0, i), ver = i < 0 ? '' : v.slice(i + 1);
    return `<span class="fact mname" data-fact="${id}" data-fmt=""><b class="fam">${api.esc(fam)}</b>${ver ? ` <i class="ver">${api.esc(ver)}</i>` : ''}</span>`;
  };
  const initial = (api, id) => api.esc(api.fmt(id).trim()[0] || '');

  Wrapped.slide({
    id: 'models',
    theme: 'listen',
    beats: [1500, 'wait', 4400],
    tapResumes: true,
    field: { pal: 'listen', blobs: [[-95, 330, 125, 270, 0.95], [485, 330, 125, 270, 0.95], [195, 880, 320, 170, 1.1], [195, -175, 270, 150, 0.8]], clear: { sel: '.stk', pad: [10, 16], level: 0.1 } },
    receiptNote: 'The top model counts Claude\'s replies (assistant messages) per model in the Claude Code transcripts that are still on this Mac. The transcripts on disk begin with the period shown, so the lineup covers only those weeks. The line for the start of the year comes from the stats cache, which ranks models by tokens.',
    html: (api) => {
      const { f, val } = api;
      const top = val('tx.model.1.messages');
      const rows = IDS.slice(1).map((id, i) => {
        // a share that rounds to zero shows its count instead
        const v = val(id + '.pct') >= 1 ? `${f(id + '.pct')}%` : `${f(id + '.messages')} <small>replies</small>`;
        return `
            <li class="row" data-m="rise" data-b="2" data-at="${ROW + i * RSTEP}">
              <span class="chip" aria-hidden="true">${initial(api, id)}</span>
              <span class="rn">${f(id)}</span>
              <span class="rb"><i style="--w:${(val(id + '.messages') / top).toFixed(4)}"></i></span>
              <span class="rv">${v}</span>
            </li>`;
      }).join('');
      return `
      <div class="focus">
        <div class="stk">
          <p class="t-l setup" data-m="rise" data-at="100">Your top model</p>
          <p class="t-s per" data-m="rise" data-at="260">${f('tx.model.1', 'periodRange')}, as far back as your transcripts go.</p>
          <div class="table">
            <div class="card">
              <div class="flip">
                <div class="face back"><i class="lat"></i><span class="emb">${f('meta.year', 'raw')}</span></div>
                <div class="face front">
                  <div class="band"><span>Claude Wrapped ${f('meta.year', 'raw')}</span></div>
                  <span class="mono" aria-hidden="true">${initial(api, 'tx.model.1')}</span>
                  <p class="mn">${name(api, 'tx.model.1')}</p>
                  <div class="ms">
                    <p class="st"><span class="sv">${f('tx.model.1.pct')}%</span><span class="sl">of Claude's replies</span></p>
                    <p class="st"><span class="sv">${f('tx.model.1.messages')}</span><span class="sl">replies</span></p>
                  </div>
                </div>
              </div>
            </div>
            <div class="pack" data-interactive aria-label="Open the pack" role="button">
              <div class="pbody" style="clip-path:${crimp(22, 2.2, false, true)}">
                <p class="pk-t"><span>Claude</span><span>models</span></p>
                <p class="pk-s">Booster pack · ${f('meta.year', 'raw')}</p>
                <p class="pk-f">Sealed.</p>
              </div>
              <div class="ptop" style="clip-path:${crimp(22, 16, true, false)}"><span>tear here</span></div>
            </div>
          </div>
          <div class="after">
            <p class="t-s hint" data-m="fade" data-b="1" data-at="200" data-out="2">Tap to open the pack.</p>
            <ol class="rest">${rows}
            </ol>
            ${SC ? `<p class="t-s then" data-m="rise" data-b="2" data-at="${ROW + 3 * RSTEP + 450}">${f('sc.model.1', 'periodRange')}, your top model was <b>${f('sc.model.1')}</b>.</p>` : ''}
          </div>
        </div>
      </div>`;
    },
    layout(el, sys) {
      // the card shrinks a little on a short stage, so the list still fits under it
      const u = sys.unit(el), cs = sys.clamp((el.offsetHeight / u - 400) / 344, 0.84, 1);
      el.style.setProperty('--cs', cs.toFixed(3));
      sys.fit(el.querySelector('.mname'), 170 * cs, 46 * cs, 16);
    },
    enter(el, beat, api) {
      el._md = null;
      el.querySelector('.pack').onclick = (e) => { e.stopPropagation(); if (Wrapped.story.slides[Wrapped.story.index].el === el && Wrapped.story.beat === 1) api.resume(); };
    },
    beat(el, b, api) {
      // the strip opens the pack by itself
      if (b === 1 && api.STRIP) setTimeout(() => api.resume(), 700);
      if (b === 2 && !Wrapped.sys.final) api.Sound.sfx('tear', 0.6);
    },
    frame(el, sys) {
      const u = sys.unit(el), reduce = Wrapped.api.reduce, now = performance.now(), fin = sys.final;
      const st = el._md || (el._md = {
        pack: el.querySelector('.pack'), top: el.querySelector('.ptop'), body: el.querySelector('.pbody'), stk: el.querySelector('.stk'), after: el.querySelector('.after'),
        card: el.querySelector('.card'), flip: el.querySelector('.flip'), bars: [...el.querySelectorAll('.rb i')], torn: false, fired: false,
      });
      // the foil catches a slow light
      el.style.setProperty('--hx', (50 + 45 * Math.sin(now / 1900)).toFixed(1) + '%');
      el.style.setProperty('--hy', (50 + 45 * Math.cos(now / 2600)).toFixed(1) + '%');
      el.style.setProperty('--g', (38 + 28 * Math.sin(now / 1400)).toFixed(1) + '%');
      const t0 = sys.bt(0), t2 = sys.bt(2);
      // the pack drops in, then floats while it waits
      const kd = fin ? 1 : reduce ? (t0 < 0 ? 0 : 1) : sys.clamp((t0 - 250) / 650);
      const drop = kd <= 0 ? 0 : 1 - Math.pow(1 - kd, 3) + Math.sin(kd * Math.PI) * 0.05;
      const fl = reduce ? 0 : Math.sin(now / 620);
      const py = (1 - drop) * -460 * u + fl * 3 * u, pr = (1 - drop) * -14 - 2.5 + Math.sin(now / 930) * 1.2;
      // the tear: the strip flies off, the body falls away
      const tt = fin ? 1e5 : t2;
      const kt = tt < 0 ? 0 : reduce ? 1 : sys.eo3(tt / 460);
      const kb = tt < 0 ? 0 : reduce ? 1 : sys.eio((tt - 200) / 620);
      const jolt = tt > 0 && tt < 260 && !reduce ? Math.sin(tt / 18) * (1 - tt / 260) * 3 : 0;
      st.top.style.transform = `translate(${(kt * 70 * u).toFixed(1)}px, ${(kt * -120 * u).toFixed(1)}px) rotate(${(kt * 24).toFixed(2)}deg)`;
      st.top.style.opacity = (1 - sys.sstep(0.45, 1, kt)).toFixed(3);
      st.body.style.transform = `translateY(${(kb * 300 * u).toFixed(1)}px) rotate(${(kb * 7).toFixed(2)}deg)`;
      st.body.style.opacity = (1 - sys.sstep(0.3, 1, kb)).toFixed(3);
      st.pack.style.transform = `translate(${jolt.toFixed(1)}px, ${py.toFixed(1)}px) rotate(${pr.toFixed(2)}deg)`;
      st.pack.style.opacity = kd > 0 ? 1 : 0;
      st.pack.style.pointerEvents = tt >= 0 ? 'none' : '';
      if (tt >= 0 && !st.torn && !fin) { st.torn = true; sys.Field.kick(0.9); }
      if (tt < 0) st.torn = false;
      // the card: it rises out of the pack face down, then flips to its face with a small pop
      const rise = tt < 0 ? 0 : reduce ? 1 : sys.eo3((tt - RISE) / 420);
      const m = tt < 0 ? 0 : reduce ? 1 : sys.clamp((tt - FLIP) / FDUR);
      const lift = (1 - rise) * 40 * u + Math.sin(m * Math.PI) * -18 * u;
      const sc = (0.9 + 0.1 * rise) * (1 + Math.sin(m * Math.PI) * 0.08);
      st.card.style.transform = `translateY(${lift.toFixed(1)}px) rotate(${((1 - sys.eo3(m)) * -3).toFixed(2)}deg) scale(${sc.toFixed(4)})`;
      st.card.style.opacity = tt < 0 ? '0' : sys.clamp(rise * 3).toFixed(3);
      st.flip.style.transform = `rotateY(${(reduce ? 0 : 180 * (1 - sys.sstep(0.1, 0.95, m))).toFixed(1)}deg)`;
      if (m > 0.55 && !st.fired && !fin) { st.fired = true; Wrapped.api.Sound.sfx('flip', 0.5); sys.Field.kick(0.6); }
      if (m <= 0) st.fired = false;
      // the bars of the ranked rows grow after their rows land
      st.bars.forEach((b, i) => {
        const k = fin ? 1 : tt < 0 ? 0 : reduce ? 1 : sys.eo3((tt - ROW - i * RSTEP - 200) / BAR);
        b.style.scale = `${k.toFixed(4)} 1`;
      });
      // before the tear the pack sits in the middle of the screen; the stack slides up as the list comes in
      const shift = (st.after.offsetHeight + parseFloat(getComputedStyle(st.after).marginTop)) / 2;
      const ks = tt < 0 ? 0 : fin || reduce ? 1 : sys.eio((tt - 300) / 900);
      const tr = `0 ${(shift * (1 - ks)).toFixed(1)}px`;
      if (st.stk.style.translate !== tr) st.stk.style.translate = tr;
    },
  });
})();
