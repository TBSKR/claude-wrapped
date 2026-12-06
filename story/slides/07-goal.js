// 7 habit: the built-in command used most, typed in a terminal at the minute of its first use.
// Then the count lands like a rubber stamp. Only built-in commands count: a custom one can carry a private name.
/* @facts slash.top slash.top.count slash.top.first */
(() => {
  const CMD = String(Wrapped.api.val('slash.top'));
  const MEANING = CMD === '/goal' ? 'You stopped asking. You started setting goals.' : 'Then it became a habit.';
  Wrapped.slide({
    id: 'goal',
    theme: 'ember',
    beats: [2700, 3600],
    field: { pal: 'ember', blobs: [[-50, -40, 150, 150, 1.05, '.stamp'], [440, 20, 140, 160, 1.0, '.stamp'], [195, 820, 330, 150, 1.1], [420, -300, 170, 110, 0.8, '.term'], [-30, -300, 140, 100, 0.7, '.term']], clear: { sel: ['.setup, .term', '.focus > *'], pad: [14, 14], level: 0.14 } },
    receiptNote: `The terminal line shows the first prompt that starts with ${CMD}. The stamp counts every prompt that starts with ${CMD}. Only built-in commands take part.`,
    html: ({ f, esc }) => `
      <div class="focus">
        <p class="t-m setup" data-m="rise" data-at="80">On ${f('slash.top.first', 'day')}, at ${f('slash.top.first', 'time')}, you typed</p>
        <div class="term" data-m="rise" data-at="420">
          <p class="tbar" aria-hidden="true"><i></i><i></i><i></i></p>
          <p class="cmd"><span class="pr" aria-hidden="true">&gt;</span><span class="tline" data-m="type" data-at="1000" data-step="120" data-sfx="keys"><span class="tw">${[...CMD].map((c) => `<i>${esc(c)}</i>`).join('')}</span></span><span class="caret"></span></p>
        </div>
        <div class="stamp" data-m="slam" data-b="1" data-at="260" data-dur="300" data-pulse="1" data-sfx="hit">
          <div class="sb"><span class="t-num n">${f('slash.top.count')}</span><span class="sl">times since then</span></div>
        </div>
        <p class="t-m meaning" data-m="rise" data-b="1" data-at="1300">${MEANING}</p>
      </div>`,
  });
})();
