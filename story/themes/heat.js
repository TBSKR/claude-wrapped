// Heat (from options/01-heat): the year as a thermal image. Thin isotherm lines on a heat ramp, Archivo wide, cream type.
(() => {
  const hot = { base: '#05040a', c: ['#3a0d5c', '#a3187a', '#f0452b', '#ff9b2a', '#ffe28a'] };
  const warm = { base: '#06040a', c: ['#2a0b52', '#7a1470', '#d2287e', '#ff6a2e', '#ffc46a'] };
  const cool = { base: '#04040c', c: ['#160b3a', '#4a0f6e', '#a3187a', '#f0452b', '#ffb84a'] };
  Wrapped.look({
    name: 'heat', label: 'Heat', order: 1,
    fonts: ['800 40px "Archivo"'],
    pal: { key: hot, night: cool, coral: warm, growth: hot, mint: warm, pool: cool, ember: hot, listen: cool, fleet: warm, citrus: hot, berry: warm },
    card: { key: { name: 'Core', acc: '#ffd56a', soft: '#cdb98f' }, night: { name: 'Cool', acc: '#fff1cf', soft: '#a99cc9' }, growth: { name: 'Hot', acc: '#ffb35a', soft: '#d29a78' } },
    field: { th: [0.07, 0.12, 0.18, 0.25, 0.33, 0.42, 0.53, 0.66, 0.82], el: [0.35, 0.45, 0.5, 0.55, 0.55, 0.55, 0.5, 0.45, 0.4], tw: 0.02, ew: 0.007, band: 0.75, fill: 0.62, white: 0.42, grain: 0.07 },
  });
})();
