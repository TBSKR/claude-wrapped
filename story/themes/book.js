// Book (from options/04-book): one vivid color per page (cobalt, deep green, ochre, plum, vermilion), Archivo black, white type.
(() => {
  const verm = { base: '#0e0b0a', c: ['#40100a', '#b8250f', '#ee3b20', '#ff9466', '#ffeadb'] };
  const cobalt = { base: '#090a12', c: ['#101a62', '#1b44d6', '#4f7cff', '#b3c8ff', '#f0f4ff'] };
  const green = { base: '#07100c', c: ['#06331f', '#0b6b45', '#1d9e6e', '#a3ead0', '#effff7'] };
  const ochre = { base: '#0e0b06', c: ['#3a2606', '#8a5a08', '#d99a1a', '#ffd27a', '#fff3d6'] };
  const plum = { base: '#0d0812', c: ['#2a0c3a', '#6a1a8a', '#a83fc8', '#e0a8f2', '#fbf0ff'] };
  Wrapped.look({
    name: 'book', label: 'Book', order: 4,
    fonts: ['900 40px "Archivo"'],
    pal: { key: verm, night: cobalt, coral: verm, growth: green, mint: green, pool: cobalt, ember: ochre, listen: cobalt, fleet: green, citrus: ochre, berry: plum },
    card: { key: { name: 'Vermilion', acc: '#ffe3da', soft: '#d6aa9c' }, night: { name: 'Cobalt', acc: '#e3eaff', soft: '#9fb0d8' }, growth: { name: 'Green', acc: '#ddf7ea', soft: '#94c4ab' } },
    field: { band: 0.18, el: [0.08, 0.16, 0.12, 0.08], white: 0.3, core: 0.1, grain: 0.07 },
  });
})();
