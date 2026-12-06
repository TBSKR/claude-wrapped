// Claude Wrapped 2026: the story engine.
// A slide = { id, theme, beats: [ms | 'wait'], html(api) -> string, enter(el, beat, api), beat(el, beat, api),
//   leave(el, api), shot(el, api), receiptNote, tapResumes }. A 'wait' beat waits for api.resume(); with
//   tapResumes: true a tap, the next button or the right arrow also resumes it.
// Events for the shared system (Wrapped.on): enter(s, el, beat, final), beat(s, el, beat), back(s, el, beat), leave(s, el).
// Facts come from window.__FACTS (only the ones the story uses, inlined at build time).
(() => {
  const FACTS = window.__FACTS || {};
  const params = new URLSearchParams(location.search);
  const SHOT = params.has('shot'); // no auto-advance, no sound, for screenshots
  const VERIFY = params.has('verify'); // render all slides at once for the checks
  const STRIP = params.has('strip'); // play the beats of one slide, then hold
  const listeners = {};
  const on = (name, fn) => (listeners[name] ||= []).push(fn);
  const emit = (name, ...a) => (listeners[name] || []).forEach((fn) => fn(...a));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- looks: a theme pack changes the look, never the story ----------
  // src/themes/<name>.js registers a pack with Wrapped.look({ name, label, order, fonts, pal, card, field });
  // src/themes/<name>.css holds its fonts and colors under html[data-look="<name>"]. Voice is the system's own look.
  // The build sets the default look (THEME=<name>); ?theme=<name> in the URL wins.
  const looks = {};
  let lookName = params.get('theme') || window.__LOOK || 'voice';
  document.documentElement.dataset.look = lookName;
  function look(def) { looks[def.name] = def; }
  // the pack in use: an unknown name falls back to Voice
  function useLook() {
    if (!looks[lookName]) { console.warn(`look "${lookName}" is not in this build; Voice is used`); lookName = 'voice'; document.documentElement.dataset.look = lookName; }
    return looks[lookName] || { name: 'voice' };
  }
  const lookNames = () => Object.keys(looks).sort((a, b) => (looks[a].order ?? 99) - (looks[b].order ?? 99));

  // ---------- facts ----------
  const nf = new Intl.NumberFormat('en-US');
  function fmt(id, how) {
    const f = FACTS[id];
    if (!f) throw new Error('missing fact ' + id);
    const v = f.value;
    if (how === 'raw') return String(v);
    if (how === 'month') return new Date(v + '-01T12:00:00').toLocaleDateString('en-US', { month: 'long' });
    if (how === 'monthShort') return new Date(v + '-01T12:00:00').toLocaleDateString('en-US', { month: 'short' });
    if (how === 'day') return new Date(String(v).slice(0, 10) + 'T12:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
    if (how === 'time') return String(v).slice(11, 16);
    if (how === 'hour') return String(v).padStart(2, '0') + ':00';
    if (how === 'words') return spell(v) ?? nf.format(v);
    if (how === 'Words') { const w = fmt(id, 'words'); return w[0].toUpperCase() + w.slice(1); }
    // the fact's own period: a quote's date, or a range like "Nov 19 – Dec 6"
    const day = (d, o) => new Date(d.slice(0, 10) + 'T12:00:00').toLocaleDateString('en-US', o);
    if (how === 'periodDay') return day(f.period, { month: 'long', day: 'numeric' });
    if (how === 'periodMonth') return day(f.period, { month: 'long' });
    if (how === 'periodTime') return f.period.slice(11, 16);
    if (how === 'periodRange') { const [a, b] = f.period.split('..'); return `${day(a, { month: 'short', day: 'numeric' })} – ${day(b || a, { month: 'short', day: 'numeric' })}`; }
    if (how === 'dayShort') return day(String(v), { month: 'short', day: 'numeric' });
    if (how === 'compact') return new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(v);
    if (typeof v === 'number') return nf.format(v);
    return String(v);
  }
  // 0..99 as English words; null outside that range
  function spell(v) {
    const ones = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
    const tens = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
    if (!Number.isInteger(v) || v < 0 || v > 99) return null;
    if (v < 20) return ones[v];
    return tens[Math.floor(v / 10)] + (v % 10 ? '-' + ones[v % 10] : '');
  }
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // f(): a number or a value. q(): an exact quote. Both carry data-fact for the checks and the receipts.
  const f = (id, how = '', cls = '') => `<span class="fact ${cls}" data-fact="${id}" data-fmt="${how}">${esc(fmt(id, how))}</span>`;
  const q = (id, cls = '') => `<span class="quote ${cls}" data-fact="${id}" data-quote>${esc(FACTS[id].value)}</span>`;
  const val = (id) => FACTS[id].value;

  // ---------- sound (off at start; ElevenLabs files in ./audio) ----------
  const Sound = {
    on: false, ctx: null, buffers: {}, music: null, musicGain: null,
    files: ['tap', 'whoosh', 'hit', 'riser', 'ticker', 'flip', 'tear', 'shimmer', 'print', 'keys', 'bed', 'finale'],
    async init() {
      if (this.ctx) return;
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0;
      this.musicGain.connect(this.ctx.destination);
      // the field listens to the music through this analyser
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 512;
      this.analyser.smoothingTimeConstant = 0.6;
      this.musicGain.connect(this.analyser);
      this.bins = new Uint8Array(this.analyser.frequencyBinCount);
      await Promise.all(this.files.map(async (n) => {
        try {
          const r = await fetch(`audio/${n}.mp3`);
          this.buffers[n] = await this.ctx.decodeAudioData(await r.arrayBuffer());
        } catch { /* a missing file stays silent */ }
      }));
    },
    async toggle() {
      this.on = !this.on;
      document.documentElement.classList.toggle('sound-on', this.on);
      if (this.on) { await this.init(); this.ctx.resume(); this.playMusic(story.index >= story.slides.length - 2 ? 'finale' : 'bed'); }
      else this.stopMusic();
    },
    sfx(name, gain = 1) {
      if (!this.on || !this.ctx || !this.buffers[name]) return;
      const s = this.ctx.createBufferSource();
      const g = this.ctx.createGain();
      g.gain.value = gain;
      s.buffer = this.buffers[name];
      s.connect(g).connect(this.ctx.destination);
      s.start();
    },
    playMusic(name) {
      if (!this.on || !this.buffers[name] || this.music?.name === name) return;
      this.stopMusic(0.6);
      const s = this.ctx.createBufferSource();
      s.buffer = this.buffers[name];
      s.loop = name === 'bed';
      s.connect(this.musicGain);
      s.start();
      this.music = { name, src: s };
      const t = this.ctx.currentTime;
      this.musicGain.gain.cancelScheduledValues(t);
      this.musicGain.gain.setValueAtTime(this.musicGain.gain.value, t);
      this.musicGain.gain.linearRampToValueAtTime(0.32, t + 1.2);
    },
    // 0..1: the low-end energy of the music right now (0 when the sound is off)
    level() {
      if (!this.on || !this.analyser || !this.music) return 0;
      this.analyser.getByteFrequencyData(this.bins);
      let sum = 0;
      for (let i = 1; i < 24; i++) sum += this.bins[i];
      return Math.min(1, sum / (23 * 255) * 1.35);
    },
    stopMusic(fade = 0.4) {
      if (!this.music || !this.ctx) return;
      const { src } = this.music;
      const t = this.ctx.currentTime;
      this.musicGain.gain.cancelScheduledValues(t);
      this.musicGain.gain.setValueAtTime(this.musicGain.gain.value, t);
      this.musicGain.gain.linearRampToValueAtTime(0, t + fade);
      setTimeout(() => { try { src.stop(); } catch {} }, fade * 1000 + 50);
      this.music = null;
    },
  };

  // ---------- story ----------
  const story = {
    slides: [], index: 0, beat: 0, paused: false, timer: null, t0: 0, elapsed: 0, raf: 0,
    stage: null, track: null, bars: null,
  };
  const api = {
    f, q, fmt, val, esc, Sound, SHOT, VERIFY, STRIP, reduce, on,
    next: () => go(1), prev: () => go(-1),
    goto: (idOrIndex) => { const i = typeof idOrIndex === 'number' ? idOrIndex : story.slides.findIndex((s) => s.id === idOrIndex); if (i >= 0 && i !== story.index) { Sound.sfx('whoosh', 0.5); show(i); } },
    advanceBeat: () => advance(),
    hold: (on) => setPaused(on),
    resume: () => { if (story.slides[story.index].beats[story.beat] === 'wait') advance(); },
  };

  function slide(def) { story.slides.push(def); }

  function mount() {
    story.stage = document.getElementById('stage');
    story.track = document.getElementById('slides');
    story.bars = document.getElementById('bars');
    story.slides.forEach((s, i) => {
      const el = document.createElement('section');
      el.className = `slide slide-${s.id}`;
      el.dataset.id = s.id;
      el.dataset.index = i;
      el.setAttribute('aria-roledescription', 'slide');
      el.innerHTML = s.html(api);
      story.track.appendChild(el);
      s.el = el;
      const bar = document.createElement('i');
      bar.innerHTML = '<b></b>';
      story.bars.appendChild(bar);
    });
    if (VERIFY) { document.documentElement.classList.add('verify'); story.slides.forEach((s) => s.el.classList.add('on', 'all-beats')); return; }
    bindInput();
    const start = Math.max(0, Math.min(story.slides.length - 1, Number(params.get('s') || 1) - 1));
    story.index = -1; // no slide is on yet, so the first show has nothing to send away
    show(start, Number(params.get('beat') || 0));
  }

  function show(i, beat = 0) {
    const prev = story.slides[story.index];
    if (prev && prev.el && story.index !== i) { prev.el.classList.remove('on'); prev.leave?.(prev.el, api); emit('leave', prev, prev.el); }
    story.index = i;
    story.beat = beat;
    const s = story.slides[i];
    document.documentElement.dataset.theme = s.theme || '';
    document.documentElement.dataset.slide = s.id;
    s.el.classList.add('on');
    for (let b = 0; b <= beat; b++) s.el.classList.add('beat-' + b);
    for (let b = beat + 1; b < s.beats.length + 1; b++) s.el.classList.remove('beat-' + b);
    [...story.bars.children].forEach((bar, j) => bar.classList.toggle('done', j < i));
    story.bars.children[i].classList.remove('done');
    if (i >= story.slides.length - 2 && Sound.on) Sound.playMusic('finale');
    else if (Sound.on) Sound.playMusic('bed');
    const final = SHOT && beat === s.beats.length - 1;
    emit('enter', s, s.el, beat, final);
    s.enter?.(s.el, beat, api);
    for (let b = 1; b <= beat; b++) s.beat?.(s.el, b, api);
    if (final) s.shot?.(s.el, api);
    startBeat();
  }

  function startBeat() {
    cancelAnimationFrame(story.raf);
    story.elapsed = 0;
    story.t0 = performance.now();
    tick();
  }

  function beatProgress() {
    const s = story.slides[story.index];
    const total = s.beats.length;
    const d = s.beats[story.beat];
    const inBeat = d === 'wait' ? 0 : Math.min(1, story.elapsed / d);
    return (story.beat + inBeat) / total;
  }

  function tick() {
    const s = story.slides[story.index];
    const d = s.beats[story.beat];
    if (!story.paused) story.elapsed += performance.now() - story.t0;
    story.t0 = performance.now();
    story.bars.children[story.index].firstChild.style.transform = `scaleX(${beatProgress()})`;
    if (!SHOT && d !== 'wait' && story.elapsed >= d) { if (!(STRIP && story.beat >= s.beats.length - 1)) { advance(); return; } }
    story.raf = requestAnimationFrame(tick);
  }

  function advance() {
    const s = story.slides[story.index];
    if (STRIP && story.beat >= s.beats.length - 1) return;
    if (story.beat < s.beats.length - 1) {
      story.beat++;
      s.el.classList.add('beat-' + story.beat);
      emit('beat', s, s.el, story.beat);
      s.beat?.(s.el, story.beat, api);
      startBeat();
    } else go(1);
  }

  function go(dir) {
    const n = story.index + dir;
    if (n < 0) { show(0); return; }
    if (n >= story.slides.length) return;
    Sound.sfx(dir > 0 ? 'whoosh' : 'tap', 0.5);
    show(n);
  }

  function back() {
    const s = story.slides[story.index];
    if (story.beat > 0) {
      s.el.classList.remove('beat-' + story.beat);
      story.beat--;
      emit('back', s, s.el, story.beat);
      s.beat?.(s.el, story.beat, api);
      startBeat();
    } else go(-1);
  }

  function setPaused(on) {
    story.paused = on;
    document.documentElement.classList.toggle('paused', on);
  }

  function bindInput() {
    let downAt = 0, held = false, holdTimer = 0;
    const zones = document.getElementById('tapzones');
    zones.addEventListener('pointerdown', (e) => {
      downAt = performance.now();
      held = false;
      holdTimer = setTimeout(() => { held = true; setPaused(true); }, 220);
    });
    const up = (e) => {
      clearTimeout(holdTimer);
      if (held) { setPaused(false); held = false; return; }
      if (performance.now() - downAt > 600) return;
      const r = story.stage.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      if (x < 0.3) back(); else advanceOrWait();
    };
    zones.addEventListener('pointerup', up);
    zones.addEventListener('pointercancel', () => { clearTimeout(holdTimer); if (held) setPaused(false); });
    addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') advanceOrWait();
      else if (e.key === 'ArrowLeft') back();
      else if (e.key === ' ') { e.preventDefault(); setPaused(!story.paused); }
      else if (e.key === 'm') Sound.toggle();
      else if (e.key === 'r') toggleReceipt();
      else if (e.key === 'Escape') closeReceipt();
    });
    document.getElementById('btn-sound').addEventListener('click', (e) => { e.stopPropagation(); Sound.toggle(); });
    document.getElementById('btn-receipt').addEventListener('click', (e) => { e.stopPropagation(); toggleReceipt(); });
    document.getElementById('btn-next').addEventListener('click', (e) => { e.stopPropagation(); advanceOrWait(); });
    document.getElementById('btn-share').addEventListener('click', (e) => { e.stopPropagation(); api.goto('share'); });
    document.getElementById('receipt').addEventListener('click', (e) => { if (e.target.closest('[data-close]')) closeReceipt(); });
  }

  function advanceOrWait() {
    const s = story.slides[story.index];
    if (s.beats[story.beat] === 'wait' && !s.tapResumes) return; // an interactive beat waits for its own control
    Sound.sfx('tap', 0.35);
    advance();
  }

  // ---------- receipts: source, period and method for each fact on the slide ----------
  function toggleReceipt() {
    const sheet = document.getElementById('receipt');
    if (sheet.classList.contains('open')) return closeReceipt();
    const s = story.slides[story.index];
    const ids = [...new Set([...s.el.querySelectorAll('[data-fact]')].map((n) => n.dataset.fact))];
    const rows = ids.map((id) => {
      const x = FACTS[id];
      const isQuote = id.startsWith('q.');
      const shown = isQuote ? '“' + esc(x.value).slice(0, 60) + (x.value.length > 60 ? '…' : '') + '”' : esc(fmt(id));
      return `<li><b>${shown}</b><span>${esc(x.source)}, ${esc(x.period)}</span><em>${esc(x.how)}</em></li>`;
    }).join('');
    sheet.innerHTML = `<div class="sheet-card"><i class="grip"></i><header><strong>Receipt</strong><button data-close aria-label="Close">×</button></header>
      ${s.receiptNote ? `<p class="note">${esc(s.receiptNote)}</p>` : ''}
      <ol>${rows || '<li><em>No numbers on this page.</em></li>'}</ol>
      <p class="small">Counted by scripts on this Mac. Nothing left it.</p></div>`;
    sheet.classList.add('open');
    setPaused(true);
    Sound.sfx('print', 0.6);
  }
  function closeReceipt() {
    const sheet = document.getElementById('receipt');
    if (!sheet.classList.contains('open')) return;
    sheet.classList.remove('open');
    setPaused(false);
  }

  window.Wrapped = { slide, api, story, mount, Sound, FACTS, on, look, looks, useLook, lookNames, get lookName() { return lookName; } };
})();
