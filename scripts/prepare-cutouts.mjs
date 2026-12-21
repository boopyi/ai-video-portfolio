// Cleans the two hero cutouts (removes stray specks, trims, finds the fingertip), writes PNGs + data JSON.
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const jobs = [
  { key: 'god', src: '_ref/all/29.webp', dir: 'left', minArea: 120 },
  { key: 'robot', src: '_ref/all/30.webp', dir: 'right', minArea: 60 },
];

async function process(job) {
  const { data, info } = await sharp(path.join(root, job.src)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const alpha = (x, y) => data[(y * w + x) * 4 + 3];

  // 1) connected components on alpha > 18 (8-connectivity), kill small islands (background-removal dirt)
  const seen = new Uint8Array(w * h);
  let removed = 0, kept = 0;
  const stack = new Int32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    if (seen[i] || data[i * 4 + 3] <= 18) continue;
    let sp = 0; stack[sp++] = i; seen[i] = 1;
    const comp = [];
    while (sp) {
      const p = stack[--sp]; comp.push(p);
      const x = p % w, y = (p / w) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const q = ny * w + nx;
        if (seen[q] || data[q * 4 + 3] <= 18) continue;
        seen[q] = 1; stack[sp++] = q;
      }
    }
    if (comp.length < job.minArea) { for (const p of comp) { data[p * 4 + 3] = 0; } removed++; }
    else kept++;
  }

  // 2) soft-clean faint haze
  for (let i = 0; i < w * h; i++) if (data[i * 4 + 3] < 26) data[i * 4 + 3] = 0;

  // 3) bounding box of alpha > 26
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (data[(y * w + x) * 4 + 3] > 26) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  const pad = 6;
  x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(w - 1, x1 + pad); y1 = Math.min(h - 1, y1 + pad);
  const cw = x1 - x0 + 1, ch = y1 - y0 + 1;

  // 4) fingertip: extreme column with solid pixels (alpha > 170), averaged over 5 columns.
  //    The robot's toes reach further right than its hand, so its hand is searched in the upper 62%.
  const yn0 = 0, yn1 = job.key === 'robot' ? Math.floor(ch * 0.62) : ch;
  let fxPix, fyPix;
  if (job.dir === 'left') {
    for (let x = 0; x < cw; x++) {
      let hit = false;
      for (let y = yn0; y < yn1 && !hit; y++) if (alpha(x0 + x, y0 + y) > 170) { fxPix = x; hit = true; }
      if (hit) break;
    }
    const ys = [];
    for (let x = fxPix; x < fxPix + 6; x++) for (let y = yn0; y < yn1; y++) if (alpha(x0 + x, y0 + y) > 170) ys.push(y);
    ys.sort((a, b) => a - b); fyPix = ys[Math.floor(ys.length / 2)]; fxPix += 2;
  } else {
    for (let x = cw - 1; x >= 0; x--) {
      let hit = false;
      for (let y = yn0; y < yn1 && !hit; y++) if (alpha(x0 + x, y0 + y) > 170) { fxPix = x; hit = true; }
      if (hit) break;
    }
    const ys = [];
    for (let x = fxPix - 5; x <= fxPix; x++) for (let y = yn0; y < yn1; y++) if (alpha(x0 + x, y0 + y) > 170) ys.push(y);
    ys.sort((a, b) => a - b); fyPix = ys[Math.floor(ys.length / 2)]; fxPix -= 2;
  }

  const out = path.join(root, 'src/assets/hero', `${job.key}.png`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  await sharp(data, { raw: { width: w, height: h, channels: 4 } })
    .extract({ left: x0, top: y0, width: cw, height: ch })
    .png({ compressionLevel: 9, palette: false })
    .toFile(out);

  const meta = { w: cw, h: ch, fx: +(fxPix / cw).toFixed(4), fy: +(fyPix / ch).toFixed(4), fxPix, fyPix };
  console.log(job.key, { srcW: w, srcH: h, removedIslands: removed, kept, bbox: [x0, y0, cw, ch], ...meta, bytes: fs.statSync(out).size });
  return meta;
}

const result = {};
for (const job of jobs) result[job.key] = await process(job);
fs.mkdirSync('src/data', { recursive: true });
fs.writeFileSync('src/data/cutouts.json', JSON.stringify(result, null, 2));

// preview over the paper ground
const preview = [];
for (const [i, key] of Object.keys(result).entries()) {
  const m = await sharp(`src/assets/hero/${key}.png`).resize({ width: 560, height: 330, fit: 'inside' }).png().toBuffer({ resolveWithObject: true });
  preview.push({ input: m.data, left: i === 0 ? 30 : 620, top: 30 });
}
await sharp({ create: { width: 1210, height: 390, channels: 3, background: '#efede6' } }).composite(preview).jpeg({ quality: 90 }).toFile('_ref/cutout-preview.jpg');
console.log('preview -> _ref/cutout-preview.jpg');
