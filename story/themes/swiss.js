// Swiss (from options/07-swiss): posters in signal primaries. Flat color fields with hard steps, Roboto Flex, white type.
(() => {
  const cobalt = { base: '#0b0b0c', c: ['#0a1340', '#12299a', '#1b42e2', '#2e57ff', '#5576ff'] };
  const yellow = { base: '#0b0b0c', c: ['#2a1e02', '#8a6300', '#e0a800', '#ffd21a', '#ffe98a'] };
  const green = { base: '#0b0b0c', c: ['#052a12', '#0a6b2e', '#11a84a', '#2fd46a', '#9ff0b8'] };
  Wrapped.look({
    name: 'swiss', label: 'Swiss', order: 7,
    fonts: ['900 40px "Roboto Flex"'],
    pal: { key: cobalt, night: cobalt, coral: yellow, growth: yellow, mint: green, pool: cobalt, ember: yellow, listen: cobalt, fleet: green, citrus: yellow, berry: cobalt },
    card: { key: { name: 'Cobalt', acc: '#dfe6ff', soft: '#a3aed6' }, night: { name: 'Blue', acc: '#dfe6ff', soft: '#a3aed6' }, growth: { name: 'Yellow', acc: '#ffe98a', soft: '#c9b76a' } },
    field: { th: [0.16, 0.36, 0.62], el: [0, 0, 0], tw: 0.012, band: 1, white: 0, core: 0, grain: 0.05 },
  });
})();
