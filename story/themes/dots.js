// Dots (from options/03-dots): one ultramarine accent on graphite, soft blue bands with heavy grain, white type.
(() => {
  const ultra = { base: '#0b0c10', c: ['#14185c', '#2834d6', '#4c62ff', '#a0b0ff', '#eef1ff'] };
  const violet = { base: '#0c0b12', c: ['#1d1460', '#3a2fd0', '#6a5cff', '#b9b0ff', '#f1efff'] };
  const azure = { base: '#0a0c12', c: ['#0f2060', '#2050d8', '#3f86ff', '#9cc8ff', '#eef6ff'] };
  Wrapped.look({
    name: 'dots', label: 'Dots', order: 3,
    pal: { key: ultra, night: azure, coral: violet, growth: ultra, mint: azure, pool: azure, ember: violet, listen: ultra, fleet: ultra, citrus: azure, berry: violet },
    card: { key: { name: 'Ultramarine', acc: '#c4ccff', soft: '#8e95b8' }, night: { name: 'Azure', acc: '#c6dcff', soft: '#8ea0b8' }, growth: { name: 'Violet', acc: '#d2ccff', soft: '#9c95c0' } },
    field: { band: 0.2, el: [0.08, 0.12, 0.1, 0.08], white: 0.3, grain: 0.13, core: 0.03 },
  });
})();
