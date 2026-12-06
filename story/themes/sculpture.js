// Sculpture (from options/10-sculpture): cast plaster in a projector light. Soft blue, violet and pink light, Archivo wide, plaster type, pink numbers.
(() => {
  const proj = { base: '#0a0a0c', c: ['#081060', '#1a6bff', '#8a48ff', '#ff3a8c', '#ffc2d1'] };
  const dusk = { base: '#0a0a0c', c: ['#0a0c3a', '#2a50d8', '#6a46e8', '#ff5aa0', '#ffd6de'] };
  const azure = { base: '#0a0a0c', c: ['#0b1a5a', '#1490ff', '#7a5cff', '#ff74a8', '#ffe0e6'] };
  Wrapped.look({
    name: 'sculpture', label: 'Sculpture', order: 10,
    fonts: ['900 40px "Archivo"'],
    pal: { key: proj, night: dusk, coral: proj, growth: azure, mint: azure, pool: dusk, ember: proj, listen: dusk, fleet: azure, citrus: proj, berry: dusk },
    card: { key: { name: 'Projector', acc: '#ffc2d1', soft: '#b89aa4' }, night: { name: 'Dusk', acc: '#d6d0ff', soft: '#a09ac0' }, growth: { name: 'Azure', acc: '#c6e0ff', soft: '#94aac4' } },
    field: { band: 0.22, el: [0.06, 0.12, 0.1, 0.06], white: 0.3, core: 0.08, grain: 0.12, warp: 140, speed: 0.6 },
  });
})();
