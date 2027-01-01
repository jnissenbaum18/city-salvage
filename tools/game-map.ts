// Everything in the game on one page, dated, for reading and for sending: npm run game-map
// It's one file that opens in any browser, with the game's own pictures and numbers in it (tools/game-map/page.ts).
//
// npm run game-map -- 2027-01-05   gives it another date than today's.

import { buildSync } from 'esbuild'
import { mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('../', import.meta.url))
const now = new Date()
const today = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((part) => String(part).padStart(2, '0')).join('-')
const date = process.argv[2] ?? today
if (!/^\d{4}-\d\d-\d\d$/.test(date)) {
  console.log('npm run game-map -- [a date, like 2027-01-05]')
  process.exit(1)
}

const { outputFiles } = buildSync({
  entryPoints: [`${ROOT}tools/game-map/page.ts`],
  bundle: true, minify: true, write: false, format: 'iife', target: 'es2022',
  define: { MADE_ON: JSON.stringify(date) },
})
// so that nothing in the code can end the script it's in
const code = outputFiles[0]!.text.replaceAll('</script', '<\\/script')
const file = `docs/game-map/${date}.html`
mkdirSync(`${ROOT}docs/game-map`, { recursive: true })
writeFileSync(ROOT + file, `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Hero, Army, Factory: the game map, ${date}</title>
</head>
<body>
<script>${code}</script>
</body>
</html>
`)
console.log(`Made ${file}. Open it in a browser.`)
