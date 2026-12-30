import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const distDir = path.resolve('dist');
if (!fs.existsSync(path.join(distDir, 'index.html'))) {
  throw new Error('dist/index.html not found. Run npm run build first.');
}

const remote = execFileSync('git', ['remote', 'get-url', 'origin'], { encoding: 'utf8' }).trim();
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gh-pages-'));

try {
  fs.cpSync(distDir, tmpDir, { recursive: true });
  const nojekyll = path.join(tmpDir, '.nojekyll');
  if (!fs.existsSync(nojekyll)) fs.writeFileSync(nojekyll, '');

  const run = (args) => execFileSync('git', args, { cwd: tmpDir, stdio: 'inherit' });
  run(['init', '-b', 'gh-pages']);
  run(['add', '-A']);
  run(['commit', '-m', 'Deploy built site to gh-pages']);
  run(['remote', 'add', 'origin', remote]);
  run(['push', '--force', 'origin', 'gh-pages']);
  console.log('Deployed dist/ to origin/gh-pages');
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
