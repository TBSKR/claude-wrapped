// Cards (from options/05-cards): collectible cards. Contour fields in holo hues (mint, gold, pink), Mona Sans wide, Martian Mono for typed text.
(() => {
  const mint = { base: '#050508', c: ['#062a30', '#0f6f78', '#4fc9bb', '#bff3e6', '#e6f6e4'] };
  const gold = { base: '#060508', c: ['#1c1250', '#4c38c4', '#ee8a66', '#ffc98a', '#ffe3a6'] };
  const pink = { base: '#070508', c: ['#320a32', '#952276', '#ff6a82', '#ffb0c4', '#ffe0d2'] };
  const holo = { base: '#050508', c: ['#14205a', '#3a5ad8', '#7ad8e8', '#d9c4ff', '#fff0c8'] };
  Wrapped.look({
    name: 'cards', label: 'Cards', order: 5,
    fonts: ['400 20px "Martian Mono"'],
    pal: { key: holo, night: mint, coral: pink, growth: gold, mint: mint, pool: mint, ember: pink, listen: gold, fleet: mint, citrus: gold, berry: pink },
    card: { key: { name: 'Holo', acc: '#d9ccff', soft: '#a49ac4' }, night: { name: 'Mint', acc: '#9ff0e4', soft: '#7fb3aa' }, growth: { name: 'Gold', acc: '#ffd68a', soft: '#c4a676' } },
    field: { el: [0.35, 0.95, 0.75, 0.5], band: 0.7, white: 0.7, grain: 0.07 },
  });
})();
