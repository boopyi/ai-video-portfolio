// Generates the raster brand assets: favicon-32.png, apple-touch-icon.png, og.jpg.
// Run with: node scripts/make-brand-assets.mjs
// The palette and ASCII renderer mirror src/scripts/ascii.ts so the share card
// looks like the first screen of the site (paper stage, two hands in ASCII).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { chromium } from 'playwright';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pub = path.join(root, 'public');
const fonts = path.join(root, 'src', 'assets', 'fonts');
// The single ASCII artwork: the owner's drawing of a robot hand and a human hand reaching.
const hands = path.join(root, 'src', 'assets', 'hero', 'hands.webp');

/* ---- Icons: blue tile, paper star, red full stop ------------------------- */
const iconSvg = (rounded) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180">
  <rect width="180" height="180" ${rounded ? 'rx="34"' : ''} fill="#0000ff"/>
  <path d="M90 34c4.1 30.4 18.5 44.8 48.9 48.9v12.2c-30.4 4.1-44.8 18.5-48.9 48.9h-1.8c-4.1-30.4-18.5-44.8-48.9-48.9v-12.2c30.4-4.1 44.8-18.5 48.9-48.9Z" fill="#f2f1ec"/>
  <circle cx="143" cy="143" r="16" fill="#ff3932"/>
</svg>`;

await sharp(Buffer.from(iconSvg(true))).resize(32, 32).png().toFile(path.join(pub, 'favicon-32.png'));
await sharp(Buffer.from(iconSvg(false))).resize(180, 180).png().toFile(path.join(pub, 'apple-touch-icon.png'));
console.log('icons written');

/* ---- Two hands in ASCII for the OG card ---------------------------------- */
// Same alpha-aware sampling as src/scripts/ascii.ts (light variant):
// transparent ground is skipped, coverage is alpha x (1 - lum), the robot hand
// stays blue / ink and the warm human hand stays red.
const RAMP = ' .:-=+*#%@';
const CLASSES = ['b', 'w', 'k', 'w2'];

async function asciiMarkup(file, cols, rows) {
  const buf = await sharp(file)
    .resize(cols, rows, { fit: 'cover', position: 'centre' })
    .ensureAlpha()
    .raw()
    .toBuffer();
  let out = '';
  for (let r = 0; r < rows; r++) {
    let line = '';
    for (let c = 0; c < cols; c++) {
      const i = (r * cols + c) * 4;
      const a = buf[i + 3] / 255;
      if (a < 0.2) {
        line += ' ';
        continue;
      }
      const R = buf[i];
      const G = buf[i + 1];
      const B = buf[i + 2];
      const lum = (0.2126 * R + 0.7152 * G + 0.0722 * B) / 255;
      const raw = a * (1 - lum);
      let v = Math.min(1, Math.max(0, (raw - 0.1) / 0.74));
      v = Math.pow(v, 0.9);
      const k = v < 0.06 ? 0 : Math.min(9, Math.max(1, Math.round(v * 9)));
      if (!k) {
        line += ' ';
        continue;
      }
      const warm = a > 0.5 && R > 55 && R > G * 1.16 && R > B * 1.2;
      const ci = warm ? (k >= 7 ? 3 : 1) : k >= 9 ? 2 : 0;
      line += `<i class="${CLASSES[ci]}">${RAMP[k]}</i>`;
    }
    out += line.replace(/\s+$/, '') + '\n';
  }
  return out;
}

const COLS = 150;
const ROWS = 30;
const art = await asciiMarkup(hands, COLS, ROWS);

/* ---- OG poster (1200 x 630) ---------------------------------------------- */
const f = (name) => pathToFileURL(path.join(fonts, name)).href;

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><style>
@font-face{font-family:"Archivo";src:url("${f('archivo-var.woff2')}") format("woff2");font-weight:100 900;font-style:normal}
@font-face{font-family:"JB";src:url("${f('jetbrains-mono-var.woff2')}") format("woff2");font-weight:100 800;font-style:normal}
@font-face{font-family:"Bodoni";src:url("${f('bodoni-moda-italic.woff2')}") format("woff2");font-weight:400 600;font-style:italic}
*{box-sizing:border-box;margin:0}
html,body{width:1200px;height:630px;overflow:hidden}
body{position:relative;background:#f2f1ec;color:#08080a;font-family:"Archivo",sans-serif;padding:24px 38px 26px;display:flex;flex-direction:column;-webkit-font-smoothing:antialiased}
.meta{display:flex;justify-content:space-between;gap:20px;font-family:"JB",monospace;font-size:11px;font-weight:600;line-height:1;text-transform:uppercase;letter-spacing:.03em;color:#25242b;padding-bottom:12px;border-bottom:1px solid rgba(8,8,10,.5)}
.copy{display:grid;grid-template-columns:minmax(0,1fr) 336px;column-gap:34px;align-items:end;margin-top:16px;flex:none}
.kicker{display:flex;align-items:center;gap:9px;font-family:"JB",monospace;font-size:11px;font-weight:600;line-height:1;text-transform:uppercase;letter-spacing:.03em;color:#55545a;margin-bottom:9px}
.kicker::before{content:"";width:8px;height:8px;background:#ff3932;flex:none}
h1{font-weight:900;font-size:62px;line-height:.84;letter-spacing:-.056em}
h1 .b{color:#0000ff}
h1 .r{color:#ff3932}
.blurb{font-size:15px;line-height:1.5;color:#25242b;margin-bottom:11px}
.figs{font-family:"JB",monospace;font-size:11px;font-weight:600;line-height:1;letter-spacing:.02em;text-transform:uppercase;color:#55545a}
.panel{position:relative;flex:none;height:340px;margin-top:16px;background:#fbfaf6;border-top:1px solid rgba(8,8,10,.5);border-bottom:1px solid rgba(8,8,10,.5);overflow:hidden}
.art{margin:0;padding:9px 0 0;font-family:"JB",monospace;font-size:12.49px;line-height:.86;letter-spacing:0;white-space:pre;color:#0000ff}
.art i{font-style:normal}
.art .b{color:#0000ff}
.art .w{color:#ff3932}
.art .w2{color:#c41c16}
.art .k{color:#08080a}
.tag{position:absolute;font-family:"JB",monospace;font-size:10px;font-weight:600;line-height:1;text-transform:uppercase;letter-spacing:.03em;background:#fbfaf6;border:1px solid rgba(8,8,10,.16);padding:6px 8px 5px;color:#25242b}
.tag.l{left:14px;top:14px}
.tag.r{right:14px;bottom:14px}
</style></head><body>
<div class="meta"><span>Boop / AI cinematographer &amp; prompt engineer</span><span>Character Studies / 2026</span></div>
<div class="copy">
  <div>
    <div class="kicker">Every picture was a sentence first</div>
    <h1>Every frame<br>starts as<br><span class="b">text</span><span class="r">.</span></h1>
  </div>
  <div>
    <p class="blurb">I write the prompt, direct the model and keep shooting until the frame has a pulse. The pictures are what survived. What they came from was a sentence.</p>
    <p class="figs">02 films / 40 stills / 01 eye</p>
  </div>
</div>
<div class="panel">
  <pre class="art">${art}</pre>
  <span class="tag l">ASCII / Two hands</span>
  <span class="tag r">Move the cursor through the glyphs</span>
</div>
</body></html>`;

const tmp = path.join(root, 'scripts', '.og.tmp.html');
fs.writeFileSync(tmp, html);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await page.goto(pathToFileURL(tmp).href, { waitUntil: 'load' });
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(250);
await page.screenshot({ path: path.join(pub, 'og.jpg'), type: 'jpeg', quality: 92, clip: { x: 0, y: 0, width: 1200, height: 630 } });
await browser.close();
fs.rmSync(tmp, { force: true });
console.log('og.jpg written');
