// Wraps the original Hero, Army, Factory demo as a Windows app.  node prototypes/desktop/build.mjs
// The Rust build cache lives outside Dropbox, so Dropbox doesn't sync gigabytes of it.
import { copyFileSync, mkdirSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
mkdirSync(join(here, 'dist'), { recursive: true });
copyFileSync(join(here, '..', 'hero-army-factory.html'), join(here, 'dist', 'index.html'));
const target = join(homedir(), '.cargo-targets', 'city-salvage-desktop');
execSync('cargo build --release', { cwd: here, stdio: 'inherit', env: { ...process.env, CARGO_TARGET_DIR: target } });
mkdirSync(join(here, 'out'), { recursive: true });
const out = join(here, 'out', 'Hero Army Factory.exe');
copyFileSync(join(target, 'release', 'city-salvage-demo.exe'), out);
console.log('wrote', out);
