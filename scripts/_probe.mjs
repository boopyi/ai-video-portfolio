import sharp from 'sharp';
const { data, info } = await sharp('_ref/all/29.webp').ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const a = []; for (let i = 0; i < data.length; i += 4) a.push(data[i + 3]);
const hist = new Array(8).fill(0); for (const v of a) hist[Math.min(7, v >> 5)]++;
console.log('alpha histogram (32-buckets):', hist.join(' '), 'size', info.width, info.height);
// count specks: pixels alpha>60 far outside main
let n = 0; for (const v of a) if (v > 60) n++; console.log('pixels alpha>60:', n, 'alpha>18:', a.filter(v => v > 18).length);
