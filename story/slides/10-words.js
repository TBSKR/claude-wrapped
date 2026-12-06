// 10 words: the prompt typed most, word for word. It lands huge, then the runners-up print like a receipt.
/* @facts top.prompt.1 top.prompt.1.count */
/* @optional top.prompt.* */
(() => {
  const UL = 0.25; // the underline sits this far below the baseline, in em: past the tail of the g
  const F = Wrapped.FACTS;
  const RUNNERS = ['top.prompt.2', 'top.prompt.3', 'top.prompt.4', 'top.prompt.5'].filter((id) => id in F && id + '.count' in F);
  const ONE = !/\s/.test(String(F['top.prompt.1'].value).trim());
  Wrapped.slide({
    id: 'words',
    theme: 'citrus',
    beats: RUNNERS.length ? [2900, 3600] : [4200],
    field: { pal: 'citrus', blobs: [[-60, 0, 150, 150, 1.05, '.go'], [450, 40, 140, 160, 1.0, '.go'], [195, 840, 320, 150, 1.1], [430, -250, 160, 100, 0.8, '.go'], [-30, 360, 130, 110, 0.75, '.go']], clear: { sel: '.focus > *', pad: [12, 14], level: 0.16 } },
    receiptNote: 'A prompt counts here when its whole text, trimmed and in lower case, is exactly that word.',
    html: ({ f }) => `
      <div class="focus">
        <p class="t-m setup" data-m="rise" data-at="80">${ONE ? 'The prompt you typed most was one word.' : 'The prompt you typed most, word for word:'}</p>
        <p class="go" data-m="slam" data-at="650" data-dur="340" data-pulse="1" data-sfx="hit">${f('top.prompt.1')}<i class="bl" aria-hidden="true"></i></p>
        <p class="t-l times" data-m="rise" data-at="1300"><span data-m="count" data-at="1300" data-dur="900">${f('top.prompt.1.count')}</span> times.</p>
        ${RUNNERS.length ? '' : '<!--'}<div class="rcpt" data-m="fade" data-b="1" data-at="0" data-dur="200">
          <p class="rh">Runners-up</p>
          ${RUNNERS.map((id, i) => `<p class="rr" data-m="fade" data-b="1" data-at="${260 + i * 260}" data-dur="120"${i === 0 ? ' data-sfx="print"' : ''}><span class="w">${f(id)}</span><i class="dots"></i><span class="c">${f(id + '.count')}</span></p>`).join('')}
        </div>${RUNNERS.length ? '' : '-->'}
      </div>`,
    layout(el, sys) {
      sys.fit(el.querySelector('.go'), 300, 230, 24);
      // room for the pen: the count line starts below the underline, which sits below the tail of the g
      const u = sys.unit(el), go = el.querySelector('.go'), t = el.querySelector('.times');
      t.style.marginTop = '0px';
      const fs = parseFloat(getComputedStyle(go).fontSize), base = sys.box(el, '.go .bl').y;
      t.style.marginTop = Math.max(0, base + fs * UL + 16 * u - sys.box(el, t).y).toFixed(1) + 'px';
    },
    pen(el, sys) {
      // one heavy underline below the tail of the g; the marker in the word sits on the baseline
      const u = sys.unit(el), g = sys.box(el, '.go span'), bl = sys.box(el, '.go .bl');
      const y = bl.y + parseFloat(getComputedStyle(el.querySelector('.go')).fontSize) * UL;
      return [
        { strokes: sys.G.line(g.x + 2 * u, y, g.r + 4 * u, y - 4 * u, 81, 2.5 * u), at: 1900, dur: 300, w: 10, seed: 81 },
      ];
    },
  });
})();
