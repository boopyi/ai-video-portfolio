import sharp from 'sharp';
const tiles = [];
for (const [i, key] of ['god','robot'].entries()) {
  const m = await sharp(`src/assets/hero/${key}.png`).resize({ width: 560, height: 330, fit: 'inside' }).png().toBuffer({ resolveWithObject: true });
  tiles.push({ input: m.data, left: i === 0 ? 30 : 620, top: 30 });
}
await sharp({ create: { width: 1210, height: 390, channels: 3, background: '#efede6' } }).composite(tiles).jpeg({ quality: 90 }).toFile('_ref/cutout-preview.jpg');
console.log('ok');
