// 2 day one: the first prompt of the year, typed out. When the session picked a second line of that day,
// it lands big in a second beat, and the pen loops the word that the session marked.
/* @facts q.first prompt.first.local */
/* @optional q.dayone2 q.dayone2.word day1.gapMinutes */
(() => {
  const F = Wrapped.FACTS, TWO = 'q.dayone2' in F;
  // the second line in rows of words: at most four rows, the first rows hold the extra words
  const rows = (n) => { const k = Math.min(4, n), b = Math.floor(n / k); return Array.from({ length: k }, (_, i) => b + (i < n % k ? 1 : 0)); };
  const later = () => ('day1.gapMinutes' in F ? `${Wrapped.api.f('day1.gapMinutes', 'Words')} minutes later, you wrote:` : 'Later that day, you wrote:');
  Wrapped.slide({
    id: 'dayone',
    theme: 'night',
    beats: TWO ? [4300, 5600] : [4800],
    field: { pal: 'night', blobs: [[195, -150, 290, 210, 1.15], [195, 850, 290, 210, 1.15], [430, 340, 60, 130, 0.3]], clear: { sel: ['.a > *', '.b > *'], pad: [16, 22], level: 0.12 }, ripple: 1, rings: 3 },
    receiptNote: TWO ? 'Both lines are exact quotes. Nothing in them is corrected.' : 'The line is an exact quote. Nothing in it is corrected.',
    html: ({ f, val }) => `
      <div class="focus a">
        <p class="t-m" data-m="rise" data-at="100" data-out="1">Your year with Claude started on</p>
        <p class="t-l day" data-m="slam" data-at="420" data-pulse="0.5" data-out="1">${f('prompt.first.local', 'day')}</p>
        <p class="t-num time" data-m="slam" data-at="640" data-pulse="0.8" data-out="1">${f('prompt.first.local', 'time')}</p>
        <div class="typedbox" data-m="fade" data-at="1050" data-out="1">
          <span class="chev" aria-hidden="true">&gt;</span>
          <span class="tline" data-m="type" data-at="1150" data-step="19" data-sfx="keys">${Wrapped.sys.typed('q.first')}</span><span class="caret"></span>
        </div>
      </div>
      ${TWO ? `<div class="focus b">
        <p class="t-m setup" data-m="rise" data-b="1" data-at="260">${later()}</p>
        <p class="t-quote big" data-m="words" data-b="1" data-at="900">${Wrapped.sys.words('q.dayone2', rows(String(F['q.dayone2'].value).split(' ').length))}</p>
      </div>` : ''}`,
    layout(el, sys) {
      // the early rows condensed and smaller, the last rows extended and huge
      const lines = [...el.querySelectorAll('.big .ln')], n = lines.length;
      lines.forEach((ln, i) => {
        const small = n > 2 && i < n / 2;
        ln.style.fontStretch = small ? '82%' : '125%';
        ln.style.letterSpacing = small ? '-.025em' : '-.04em';
        sys.fit(ln, 318, small ? 56 : 100);
      });
      sys.fit(el.querySelector('.time'), 300, 116);
    },
    pen(el, sys) {
      // one gesture: a heavy loop around the word that the session marked, with clear room around its letters
      if (!TWO || !('q.dayone2.word' in F)) return [];
      const u = sys.unit(el), word = String(F['q.dayone2.word'].value);
      const host = [...el.querySelectorAll('.big .wd')].find((w) => w.textContent.includes(word.split(' ')[0])) || el.querySelector('.big');
      const fk = sys.textBox(el, host, word.split(' ')[0]);
      if (!fk) return [];
      return [
        { strokes: sys.G.loop(fk, Math.max(4 * u, Math.min(16 * u, 176 * u - fk.w / 2)), 12 * u, 11, 1.1, -0.02, 5), b: 1, at: 2400, dur: 620, w: 9, seed: 11 },
      ];
    },
  });
})();
