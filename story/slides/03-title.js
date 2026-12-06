// 3 title: the year as a book. Its title is a line of the person's own, picked by the session.
// The cover swings shut on the title and the months tick down the spine.
/* @facts q.title history.firstDay history.lastDay */
(() => {
  const MONTHS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
  const SHUT = 1250; // ms: the cover lands
  // rise 0..1: the book comes up; shut 0..1: the cover closes; bounce: a small turn after the thud
  function pose(el, rise, shut, bounce) {
    el.querySelector('.book').style.transform = `translateY(${((1 - rise) * 30).toFixed(1)}%) rotateX(${(7 + (1 - rise) * 20).toFixed(2)}deg) rotateY(${(22 + bounce).toFixed(2)}deg)`;
    el.querySelector('.cover').style.setProperty('--open', (-150 * (1 - shut)).toFixed(2));
  }
  Wrapped.slide({
    id: 'title',
    theme: 'coral',
    beats: [5200],
    field: { pal: 'coral', blobs: [[-30, -120, 150, 120, 1.0, '.book3d'], [430, 40, 140, 150, 1.0, '.book3d'], [195, 30, 330, 60, 0.55, '.book3d'], [-20, 230, 170, 90, 0.8, '.book3d'], [420, -330, 160, 110, 0.7, '.book3d']], clear: { sel: '.setup | .meta', pad: [26, 16], level: 0.1 } },
    receiptNote: 'The title is one of your prompts, exact, from the minute in the row below. The dates are the first and the last day with a prompt.',
    html: ({ f, q }) => `
      <div class="focus">
        <p class="t-m setup" data-m="rise" data-at="80">Your year, as a book.</p>
        <div class="book3d">
          <div class="book">
            <i class="shadow" aria-hidden="true"></i>
            <div class="inside" aria-hidden="true"><span>a year with Claude</span></div>
            <div class="spine" aria-hidden="true">${MONTHS.map((m, i) => `<i style="--i:${i}">${m}</i>`).join('')}</div>
            <div class="cover">
              <div class="front">
                <span class="ed">a year with Claude</span>
                <h2 class="btitle">${q('q.title')}</h2>
                <span class="dates">${f('history.firstDay', 'dayShort')} – ${f('history.lastDay', 'dayShort')}</span>
              </div>
              <i class="back" aria-hidden="true"></i>
            </div>
          </div>
        </div>
        <p class="t-m meta" data-m="rise" data-at="2300">Title by you. Unedited.</p>
      </div>`,
    layout(el, sys) {
      // on a tall phone the book grows a little, up to 1.2 times
      const bs = sys.clamp(1 + ((sys.Field.dh || 693) - 693) / 151 * 0.2, 1, 1.2);
      el.querySelector('.book3d').style.setProperty('--bs', bs.toFixed(3));
      sys.fitBox(el.querySelector('.btitle'), 164 * bs, 176 * bs, 48 * bs, 20);
      // the clear box measures the book at rest
      pose(el, 1, 1, 0);
    },
    frame(el, sys) {
      // the book rises, the cover swings shut on the title with a thud, then the months tick down the spine
      const t = sys.bt(0), red = Wrapped.api.reduce, fin = sys.final;
      const st = el._book || (el._book = { book: el.querySelector('.book'), cover: el.querySelector('.cover'), ticks: [...el.querySelectorAll('.spine i')], thud: false });
      const rise = fin ? 1 : red ? (t < 0 ? 0 : 1) : sys.eo3((t - 150) / 700);
      const k = fin ? 1 : red ? (t < 0 ? 0 : 1) : sys.clamp((t - 380) / (SHUT - 380));
      const shut = k < 1 ? Math.pow(k, 2.2) : 1;
      const bounce = !fin && !red && t > SHUT ? Math.exp(-(t - SHUT) / 120) * Math.sin((t - SHUT) / 38) * 2.2 : 0;
      st.book.style.opacity = sys.clamp(rise * 2).toFixed(3);
      pose(el, rise, shut, bounce);
      if (t >= SHUT && !st.thud && !fin) { st.thud = true; Wrapped.api.Sound.sfx('hit', 0.5); sys.Field.kick(0.9); }
      if (t < 0) st.thud = false;
      st.ticks.forEach((n, i) => { n.style.opacity = fin || red ? (t < 0 ? 0 : 1) : sys.clamp((t - SHUT - 200 - i * 70) / 120).toFixed(3); });
    },
  });
})();
