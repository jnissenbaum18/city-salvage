// Wraps one demo as a Windows app.  node prototypes/desktop/build.mjs [operator|soldier|hero]
// The Rust build cache lives outside Dropbox, so Dropbox doesn't sync gigabytes of it.
import { copyFileSync, mkdirSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const demo = process.argv[2] || 'operator';
const names = { operator: 'City Salvage RTS', soldier: 'City Salvage Soldier', hero: 'Hero Army Factory' };
if (!names[demo]) throw new Error('demo must be operator, soldier or hero');
mkdirSync(join(here, 'dist'), { recursive: true });
copyFileSync(join(here, '..', demo === 'hero' ? 'hero-army-factory.html' : `${demo}-only.html`), join(here, 'dist', 'index.html'));
const target = join(homedir(), '.cargo-targets', 'city-salvage-desktop');
execSync('cargo build --release', { cwd: here, stdio: 'inherit', env: { ...process.env, CARGO_TARGET_DIR: target } });
mkdirSync(join(here, 'out'), { recursive: true });
const out = join(here, 'out', `${names[demo]}.exe`);
copyFileSync(join(target, 'release', 'city-salvage-demo.exe'), out);
console.log('wrote', out);
