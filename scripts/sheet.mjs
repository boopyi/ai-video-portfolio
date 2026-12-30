// Usage: node scripts/sheet.mjs out.jpg cols cellW file1 file2 ...
import sharp from 'sharp';
const [out, colsArg, cellArg, ...files] = process.argv.slice(2);
const cols = +colsArg, cell = +cellArg;
const rows = Math.ceil(files.length / cols);
const tiles = [];
for (let i = 0; i < files.length; i++) {
  const buf = await sharp(files[i]).resize(cell, cell, { fit: 'contain', background: '#9a9a9a' }).jpeg({ quality: 82 }).toBuffer();
  tiles.push({ input: buf, left: (i % cols) * cell, top: Math.floor(i / cols) * cell });
}
await sharp({ create: { width: cols * cell, height: rows * cell, channels: 3, background: '#9a9a9a' } }).composite(tiles).jpeg({ quality: 84 }).toFile(out);
console.log('wrote', out, cols * cell, 'x', rows * cell, 'for', files.length, 'files');
