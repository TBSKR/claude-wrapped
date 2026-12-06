// Cells (from options/09-cells): a living colony of thermal tiles. Indigo to violet to red to orange heat, Mona Sans wide, Departure Mono for typed text.
(() => {
  const colony = { base: '#0e0e10', c: ['#1c0f4a', '#612edb', '#e0245e', '#ff5619', '#ffb033'] };
  const ember = { base: '#0e0e10', c: ['#2a0e5e', '#7a2fd6', '#ff3a5c', '#ff7a2a', '#ffd27a'] };
  const bone = { base: '#0e0e10', c: ['#140a3a', '#4a24b0', '#c42a7a', '#ff5619', '#fff1d6'] };
  Wrapped.look({
    name: 'cells', label: 'Cells', order: 9,
    fonts: ['400 20px "Departure Mono"'],
    pal: { key: colony, night: bone, coral: ember, growth: colony, mint: ember, pool: bone, ember: colony, listen: bone, fleet: colony, citrus: ember, berry: bone },
    card: { key: { name: 'Colony', acc: '#ffb033', soft: '#c49a6a' }, night: { name: 'Bone', acc: '#fff8ec', soft: '#aaa49a' }, growth: { name: 'Ember', acc: '#ff8a4a', soft: '#c48a6a' } },
    field: { band: 0.5, el: [0.18, 0.4, 0.32, 0.2], white: 0.45, grain: 0.07 },
  });
})();
