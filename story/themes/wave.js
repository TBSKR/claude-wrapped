// Wave (from options/08-wave): the year as a signal. A black to red to warm white heat ramp, Saira heavy and wide, warm white type.
(() => {
  const red = { base: '#0d0c0b', c: ['#2b0805', '#6b1009', '#be1f10', '#e8341f', '#f5b59a'] };
  const deep = { base: '#0d0b0b', c: ['#1e0604', '#4a0c07', '#8f1709', '#d22a16', '#f08a5a'] };
  const warm = { base: '#0d0c0b', c: ['#2b0f05', '#7a2a0a', '#d0561a', '#f59a4a', '#fbd9b8'] };
  Wrapped.look({
    name: 'wave', label: 'Wave', order: 8,
    fonts: ['800 40px "Saira"'],
    pal: { key: red, night: deep, coral: warm, growth: red, mint: warm, pool: deep, ember: red, listen: deep, fleet: warm, citrus: red, berry: deep },
    card: { key: { name: 'Signal', acc: '#f5b59a', soft: '#b89a8a' }, night: { name: 'Deep', acc: '#f2ede4', soft: '#a8a197' }, growth: { name: 'Warm', acc: '#fbd9b8', soft: '#c0a48a' } },
    field: { band: 0.4, el: [0.12, 0.3, 0.22, 0.14], white: 0.35, grain: 0.08 },
  });
})();
