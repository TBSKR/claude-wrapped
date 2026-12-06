// 19 share: the card deals in. Three palettes, and Save makes a 1080x1920 PNG from the same strings as the card.
// The card holds a type, numbers and short labels only: no name, no quote, no model, only public product names.
// The type is built from facts on the card: the block of the day with the most prompts, and one number by a fixed rule.
// An optional name field adds "<name>'s year" above the title. The name is never stored and never sent.
/* @facts meta.year prompts.total days.active days.streak hour.peak hour.block.top */
/* @optional hm.maxConcurrent slash.top slash.top.count phrase.better git.commits */
(() => {
  const CARD_W = 1080, CARD_H = 1920;
  // a look can give the card its own three palettes (names and text colors); the field comes from its pal
  const LOOK = Wrapped.sys.look;
  const PALS = LOOK.card || { key: { name: 'Violet', acc: '#cfc8ff', soft: '#a39ed4' }, night: { name: 'Night', acc: '#cdd6ff', soft: '#9aa6d6' }, growth: { name: 'Lime', acc: '#dcf38a', soft: '#a9b878' } };
  const swatch = (k) => { if (!LOOK.pal) return ''; const c = Wrapped.sys.PAL[k].c; return ` style="background: conic-gradient(from 200deg, ${c[0]}, ${c[1]}, ${c[2]}, ${c[4]}, ${c[0]})"`; };
  const CARD_FIELD = { blobs: [[60, 105, 240, 85, 0.95], [335, 165, 230, 85, 0.95], [200, 200, 220, 42, 0.5], [360, -30, 180, 80, 0.75], [340, 780, 210, 110, 1.0]], clear: [-70, 262, 460, 700, 0.1] };
  const F = Wrapped.FACTS, has = (id, min = 1) => id in F && F[id].value >= min;
  const STATS = [
    ['prompts.total', '', 'prompts'], ['days.active', '', 'days with Claude'],
    ['days.streak', '', 'day streak'], ['hour.peak', 'hour', 'peak hour'],
    has('slash.top.count') && 'slash.top' in F && ['slash.top.count', '', `${F['slash.top'].value} prompts`],
    has('phrase.better') && ['phrase.better', '', 'prompts with “better”'],
    has('git.commits') && ['git.commits', '', 'commits'],
  ].filter(Boolean).slice(0, 6);
  // the second word of the type: the first rule that the data meets
  const TYPE = has('hm.maxConcurrent', 3) ? ['Conductor', 'hm.maxConcurrent', 'Claude sessions at once']
    : has('days.streak', 14) ? ['Marathoner', 'days.streak', 'days in a row']
    : has('git.commits', 100) ? ['Shipper', 'git.commits', 'commits']
    : ['Regular', 'days.active', 'days with Claude'];
  let painted = null;

  Wrapped.slide({
    id: 'share',
    theme: 'key',
    beats: [2600],
    field: { pal: 'key', blobs: [[-60, 300, 90, 200, 0.85], [450, 360, 90, 210, 0.85], [195, 860, 330, 170, 1.15], [420, -40, 120, 80, 0.55]], clear: { sel: '.focus > *', pad: [12, 14], level: 0.16 } },
    receiptNote: 'The card shows a type and the numbers from the story, and nothing else. The type rests on facts that the card shows: the part of the day with the most prompts, and one number picked by a fixed rule. Save makes the image on this Mac.',
    html: ({ f }) => `
      <div class="focus">
      <p class="t-m setup" data-m="rise" data-at="80">Your year, on one card.</p>
      <div class="cardwrap">
        <div class="card" data-card-text data-pal="key">
          <canvas class="cfield" width="${CARD_W}" height="${CARD_H}" aria-hidden="true"></canvas>
          <div class="c-lock"><span class="c-nm" data-ci hidden></span><span class="c-tl" data-ci>Claude</span><span class="c-tl" data-ci>Wrapped</span><span class="c-tl" data-ci>${f('meta.year', 'raw')}</span></div>
          <div class="c-type">
            <span class="c-k" data-ci>Your Claude type</span>
            <span class="c-p" data-ci>The ${f('hour.block.top')}</span>
            <span class="c-p" data-ci>${TYPE[0]}</span>
            <span class="c-why" data-ci>${f(TYPE[1])} ${TYPE[2]}</span>
          </div>
          <div class="c-stats">${STATS.map(([id, how, label]) => `<div class="c-stat"><span class="c-n" data-ci data-id="${id}">${f(id, how)}</span><span class="c-l" data-ci>${label}</span></div>`).join('')}</div>
          <p class="c-foot"><span data-ci>An unofficial, personal piece.</span></p>
        </div>
      </div>
      <div class="tools" data-interactive data-m="rise" data-at="1300">
        <input class="nm" type="text" maxlength="24" placeholder="Add your name" aria-label="Add your name to the card" autocomplete="off" autocapitalize="words" spellcheck="false">
        <div class="swatches">${Object.entries(PALS).map(([k, p]) => `<button class="sw sw-${k}" data-pal="${k}" aria-label="${p.name} card"${swatch(k)}></button>`).join('')}</div>
      </div>
      <button class="pill save" data-interactive data-m="rise" data-at="1450">Save image</button>
      <p class="t-s note" data-m="rise" data-at="1650">No prompt on the card. Nothing leaves this Mac.</p>
      </div>`,
    layout(el, sys) {
      const wrap = el.querySelector('.cardwrap'), card = el.querySelector('.card'), u = sys.unit(el);
      // the card takes the height that the stack leaves free, up to a width of 250 design px
      const free = el.querySelector('.focus').clientHeight / u - 176;
      wrap.style.setProperty('--cw', Math.max(170, Math.min(250, free * CARD_W / CARD_H)).toFixed(1));
      card.style.transform = `scale(${(wrap.offsetWidth / CARD_W).toFixed(5)})`;
      for (const n of card.querySelectorAll('.c-tl')) fitCard(n, 700, 250);
      // the type: both lines at one size, the largest that fits the longer line
      const ps = [...card.querySelectorAll('.c-p')];
      let pz = 132;
      ps.forEach((n) => { fitCard(n, 888, 132); pz = Math.min(pz, parseFloat(n.style.fontSize)); });
      ps.forEach((n) => { n.style.fontSize = pz + 'px'; });
      // one size for all six numbers: the largest that fits the widest in its column
      // the left column is wider, so the longest number keeps air before the right column
      const nums = [...card.querySelectorAll('.c-n')];
      let size = 104;
      nums.forEach((n, i) => { fitCard(n, i % 2 ? 300 : 430, 104); size = Math.min(size, parseFloat(n.style.fontSize)); });
      nums.forEach((n) => { n.style.fontSize = size + 'px'; });
      setName(card, el.querySelector('.nm').value);
    },
    enter(el, beat, api) {
      const card = el.querySelector('.card');
      paint(card);
      el.querySelectorAll('.sw').forEach((b) => {
        b.classList.toggle('on', b.dataset.pal === card.dataset.pal);
        b.onclick = (e) => { e.stopPropagation(); card.dataset.pal = b.dataset.pal; el.querySelectorAll('.sw').forEach((x) => x.classList.toggle('on', x === b)); paint(card); api.Sound.sfx('flip', 0.4); };
      });
      // the name lives only in this field and on the card: no storage, no request
      const nm = el.querySelector('.nm');
      nm.oninput = () => setName(card, nm.value);
      nm.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') nm.blur(); };
      el.querySelector('.save').onclick = async (e) => {
        e.stopPropagation();
        const url = await Wrapped.exportCard();
        const a = document.createElement('a');
        a.href = url; a.download = 'claude-wrapped.png';
        document.body.appendChild(a); a.click(); a.remove();
        api.Sound.sfx('print', 0.5);
      };
    },
    frame(el, sys) {
      // the card deals in with a small turn
      const t = sys.bt(0), u = sys.unit(el);
      const k = sys.final ? 1 : Wrapped.api.reduce ? (t < 0 ? 0 : 1) : sys.eo3((t - 180) / 620);
      const wrap = el.querySelector('.cardwrap');
      wrap.style.opacity = sys.clamp(k * 2.5).toFixed(3);
      wrap.style.transform = Wrapped.api.reduce ? 'none' : `translateY(${((1 - k) * 70 * u).toFixed(1)}px) rotate(${((1 - k) * -8).toFixed(2)}deg) scale(${(1 + (1 - k) * 0.06).toFixed(4)})`;
      if (t >= 180 && !el._dealt && !sys.final) { el._dealt = true; Wrapped.api.Sound.sfx('shimmer', 0.5); sys.Field.kick(0.8); }
      if (t < 0) el._dealt = false;
    },
  });

  // the name line above the title: "<name>'s year", centered in the lockup; empty means no line at all
  function setName(card, v) {
    const n = card.querySelector('.c-nm'), t = v.replace(/\s+/g, ' ').trim();
    n.textContent = t ? (/s$/i.test(t) ? `${t}’ year` : `${t}’s year`) : '';
    n.hidden = !t;
    if (!t) return;
    fitCard(n, 760, 72);
    n.style.left = ((n.parentElement.offsetWidth - n.offsetWidth) / 2).toFixed(1) + 'px';
  }
  // fit one nowrap line of the card to a width (card px)
  function fitCard(n, measure, max) {
    let lo = 20, hi = max;
    for (let i = 0; i < 16; i++) { const mid = (lo + hi) / 2; n.style.fontSize = mid + 'px'; if (n.offsetWidth > measure) hi = mid; else lo = mid; }
    n.style.fontSize = lo + 'px';
  }
  // position of a node inside the card, in card px (transforms ignored)
  function offs(n, card) {
    let x = 0, y = 0, e = n;
    while (e && e !== card) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent; }
    return { x, y };
  }
  function paint(card) {
    if (painted === card.dataset.pal) return;
    painted = card.dataset.pal;
    const cv = card.querySelector('.cfield'), ctx = cv.getContext('2d');
    Wrapped.sys.Field.paint(ctx, CARD_W, CARD_H, { ...CARD_FIELD, pal: card.dataset.pal });
    card.style.setProperty('--cacc', PALS[card.dataset.pal].acc);
    card.style.setProperty('--csoft', PALS[card.dataset.pal].soft);
  }
  const STRETCH = { '75%': 'condensed', '87.5%': 'semi-condensed', '100%': 'normal', '112.5%': 'semi-expanded', '125%': 'expanded' };
  // draw one card string where the card's own layout put it
  function drawText(ctx, n, card) {
    const cs = getComputedStyle(n), text = cs.textTransform === 'uppercase' ? n.textContent.toUpperCase() : n.textContent;
    const kw = STRETCH[cs.fontStretch] || 'normal';
    ctx.font = `${cs.fontWeight} ${kw} ${cs.fontSize} ${cs.fontFamily}`;
    ctx.fontStretch = kw;
    ctx.letterSpacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing;
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    const m = ctx.measureText(text), A = m.fontBoundingBoxAscent, D = m.fontBoundingBoxDescent;
    const o = offs(n, card), base = o.y + (n.offsetHeight - (A + D)) / 2 + A;
    ctx.save();
    const lock = n.closest('.c-lock');
    if (lock) { // the lockup leans like the cover
      const lo = offs(lock, card), cx = lo.x + lock.offsetWidth / 2, cy = lo.y + lock.offsetHeight / 2;
      ctx.translate(cx, cy); ctx.transform(1, 0, Math.tan(-9 * Math.PI / 180), 1, 0, 0); ctx.translate(-cx, -cy);
    }
    const sw = parseFloat(cs.webkitTextStrokeWidth) || 0;
    if (sw > 0) { ctx.lineWidth = sw; ctx.lineJoin = 'round'; ctx.strokeStyle = cs.webkitTextStrokeColor; ctx.strokeText(text, o.x, base); }
    ctx.fillStyle = cs.color;
    ctx.fillText(text, o.x, base);
    ctx.restore();
  }

  Wrapped.exportCard = async () => {
    await document.fonts.ready;
    const s = Wrapped.story.slides.find((x) => x.id === 'share');
    const card = s.el.querySelector('.card');
    if (!card.querySelector('.c-n').style.fontSize) s.layout(s.el, Wrapped.sys);
    paint(card);
    const cv = document.createElement('canvas');
    cv.width = CARD_W; cv.height = CARD_H;
    const ctx = cv.getContext('2d');
    ctx.drawImage(card.querySelector('.cfield'), 0, 0);
    for (const n of card.querySelectorAll('[data-ci]')) if (!n.hidden && n.textContent) drawText(ctx, n, card);
    return cv.toDataURL('image/png');
  };
})();
