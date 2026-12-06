// Clock (from options/06-clock): every page is a sky at some hour. Soft sky gradients, Unbounded for big type, Figtree for small text.
(() => {
  const night = { base: '#030410', c: ['#0a1038', '#1e2a70', '#4a56b8', '#8f98e8', '#c8d0ff'] };
  const evening = { base: '#04040f', c: ['#151448', '#3a3290', '#7a62d0', '#b4a4f0', '#e0d6ff'] };
  const dawn = { base: '#06040c', c: ['#2a1450', '#8a3a7a', '#f08a5a', '#ffc27a', '#ffe1a8'] };
  const dusk = { base: '#06050a', c: ['#3a2048', '#b85a6e', '#ffa868', '#ffd29a', '#fff0c8'] };
  const morning = { base: '#04070d', c: ['#123a6a', '#3d88cc', '#a6d6f2', '#e6f2fa', '#fff4da'] };
  const noon = { base: '#03070e', c: ['#0d4a86', '#47a8ea', '#c4e8ff', '#eef8ff', '#ffffff'] };
  Wrapped.look({
    name: 'clock', label: 'Clock', order: 6,
    fonts: ['800 40px "Unbounded"', '500 16px "Figtree"'],
    pal: { key: evening, night, coral: dusk, growth: dawn, mint: morning, pool: noon, ember: dusk, listen: evening, fleet: noon, citrus: dawn, berry: dusk },
    card: { key: { name: 'Evening', acc: '#d8ccff', soft: '#a49cc8' }, night: { name: 'Night', acc: '#c8d0ff', soft: '#8f98c8' }, growth: { name: 'Dawn', acc: '#ffd9a0', soft: '#c9a882' } },
    field: { band: 0.1, el: [0.04, 0.08, 0.06, 0.04], white: 0.25, core: 0.12, grain: 0.05, warp: 150, speed: 0.7 },
  });
})();
