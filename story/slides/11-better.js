// 11 better: the person's standards. The hero count of "better", then a wall of other verdict words, each with the
// number of prompts that hold it. The end beat: the pen inserts "never" into "You were done."
// It needs "better" in five prompts or more; a tile shows only a word with a count above zero.
/* @facts phrase.better */
/* @need phrase.better>=5 */
/* @optional phrase.* */
(() => {
  const F = Wrapped.FACTS;
  // [fact id, the word]; the order is the count, high to low
  const TILES = [['phrase.wayBetter', 'way better'], ['phrase.perfect', 'perfect'], ['phrase.again', 'again'], ['phrase.wrong', 'wrong'], ['phrase.fix', 'fix'], ['phrase.simpler', 'simpler']]
    .filter(([id]) => id in F && F[id].value > 0).sort((a, b) => F[b[0]].value - F[a[0]].value);
  Wrapped.slide({
    id: 'better',
    theme: 'berry',
    beats: [2700, 3400, 3600],
    field: { pal: 'berry', blobs: [[-60, -30, 150, 150, 1.05, '.big'], [450, 10, 140, 160, 1.0, '.big'], [195, 840, 320, 150, 1.1], [430, -280, 160, 100, 0.8, '.big'], [-30, -280, 140, 100, 0.7, '.big']], clear: { sel: ['.setup, .big, .lbl', '.setup, .big, .lbl, .tiles', '.focus > *'], pad: [14, 14], level: 0.14 } },
    receiptNote: 'Each count is a number of prompts that hold the word at least once, not how often the word was typed. way better also counts much, far, significantly and a lot before the word. perfect also counts perfectly. fix also counts fixes and fixed. simpler also counts simplify. Only English words count.',
    html: ({ f }) => `
      <div class="focus">
        <p class="t-m setup" data-m="rise" data-at="80">You wrote “better” in</p>
        <p class="t-num big" data-m="count" data-at="420" data-dur="1300" data-pulse="0.9">${f('phrase.better')}</p>
        <p class="t-l lbl" data-m="slam" data-at="1500">prompts.</p>
        <div class="tiles">
          ${TILES.map(([id, word], i) => `<div class="tile t${i}" data-m="slam" data-b="1" data-at="${120 + i * 150}" data-dur="260"${i === 0 ? ' data-sfx="tap" data-pulse="0.5"' : ''}><span class="w">“${word}”</span><span class="v">${f(id)}</span><span class="k">prompts</span></div>`).join('')}
        </div>
        <p class="t-l last" data-m="rise" data-b="2" data-at="120">You were <span class="gap"></span>done.</p>
      </div>`,
    layout(el, sys) {
      sys.fit(el.querySelector('.big'), 300, 150, 80);
      // a count of five digits must stay inside its tile: all tiles take the size of the longest one
      const vs = [...el.querySelectorAll('.tile .v')];
      const size = Math.min(36, ...vs.map((v) => sys.fit(v, 88, 36, 14)));
      for (const v of vs) v.style.fontSize = (size * sys.unit(el)).toFixed(2) + 'px';
    },
    pen(el, sys) {
      // one gesture: the editor's caret puts "never" into the gap between "were" and "done"
      const u = sys.unit(el), g = sys.box(el, '.last .gap'), l = sys.box(el, '.last');
      const x = g.cx, y = l.b - 2 * u;
      return [
        { strokes: [[[x - 12 * u, y + 4 * u], [x - 5 * u, y - 8 * u], [x, y - 15 * u], [x + 5 * u, y - 8 * u], [x + 12 * u, y + 4 * u]]], b: 2, at: 900, dur: 260, w: 6.5, seed: 91 },
        { k: 'note', text: 'never', x: x - 50 * u, y: l.y - 46 * u, rot: -6, size: 50, b: 2, at: 1200, dur: 460, seed: 14 },
      ];
    },
  });
})();
