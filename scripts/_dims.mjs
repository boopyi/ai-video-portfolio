import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';
async function walk(d){ let o=[]; for(const f of fs.readdirSync(d)){ const p=path.join(d,f); const s=fs.statSync(p); if(s.isDirectory()) o.push(...await walk(p)); else o.push(p);} return o; }
for (const f of (await walk('src/assets/archive')).sort()) { const m = await sharp(f).metadata(); console.log(path.relative('src/assets/archive', f).replace(/\\/g,'/'), `${m.width}x${m.height}`); }
