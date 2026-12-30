// What play-windows.cmd and play-mac.command run: installs what's missing, builds, starts the game on this computer
// only, and opens the lobby in the browser. If the game is already running, it opens that one.
//
// Plain JavaScript, and nothing newer than old versions of Node know, so that it can say when Node is too old.
// --no-open leaves the browser alone.

import { spawn, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, statSync } from 'node:fs'
import { createServer } from 'node:net'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))
/** As src/server/web.ts writes it, from the same folder with a separator at its end. */
const RUNNING = `hero-army-factory ${createHash('sha256').update(fileURLToPath(new URL('../', import.meta.url))).digest('hex').slice(0, 16)}`
const FIRST_PORT = Number(process.env.PORT || 8080)
const PORTS_TO_TRY = 10
const NEEDS = [22, 18]
const windows = process.platform === 'win32'

const stopWith = (text) => {
  console.error(`\n${text}\n`)
  process.exit(1)
}

/** Whether this very copy of the game is what answers there (RUNNING, in src/server/web.ts). Another folder's may be older. */
async function isOurs(port) {
  try {
    const answer = await fetch(`http://127.0.0.1:${port}/running`, { signal: AbortSignal.timeout(1000) })
    return (await answer.text()) === RUNNING
  } catch {
    return false
  }
}

const isFree = (port) => new Promise((resolve) => {
  const server = createServer()
  server.once('error', () => resolve(false))
  server.listen(port, '127.0.0.1', () => server.close(() => resolve(true)))
})

function openInBrowser(url) {
  if (process.argv.includes('--no-open')) return
  const [program, args] = windows ? ['rundll32', ['url.dll,FileProtocolHandler', url]] : [process.platform === 'darwin' ? 'open' : 'xdg-open', [url]]
  const opener = spawn(program, args, { stdio: 'ignore', detached: true })
  opener.on('error', () => console.log(`Open this in your browser: ${url}`))
  opener.unref()
}

function npm(args, problem) {
  const { status } = spawnSync('npm', args, { cwd: ROOT, stdio: 'inherit', shell: windows })
  if (status !== 0) stopWith(problem)
}

/** npm leaves its own list when it finishes, so half an install, or one from before an update, doesn't count. */
function isInstalled() {
  const done = join(ROOT, 'node_modules', '.package-lock.json')
  return existsSync(done) && statSync(done).mtimeMs >= statSync(join(ROOT, 'package-lock.json')).mtimeMs
}

async function play() {
  const [major, minor] = process.versions.node.split('.').map(Number)
  if (major < NEEDS[0] || (major === NEEDS[0] && minor < NEEDS[1]))
    stopWith(`The game needs Node ${NEEDS.join('.')} or later, and this computer has ${process.versions.node}. Get the newest from https://nodejs.org, then open this again.`)

  const ports = Array.from({ length: PORTS_TO_TRY }, (_, i) => FIRST_PORT + i)
  const ours = await Promise.all(ports.map(isOurs))
  const running = ports[ours.indexOf(true)]
  if (running !== undefined) {
    console.log('The game is already running in another window, so this opens that one. After an update, close that window first.')
    openInBrowser(`http://localhost:${running}/`)
    return
  }
  let port
  for (const it of ports) {
    if (!(await isFree(it))) continue
    port = it
    break
  }
  if (port === undefined) stopWith(`Other programs are using ports ${ports[0]} to ${ports[ports.length - 1]}. Close some, then open this again.`)

  if (!isInstalled()) {
    console.log('Getting what the game needs. This only happens the first time, and after some updates…')
    npm(['ci', '--no-fund', '--no-audit'], "That didn't work. Check that you're online, then open this again.")
  }
  npm(['run', '--silent', 'build'], "The game couldn't be built. The reason is above.")

  process.env.PORT = String(port)
  delete process.env.HOST // this computer only
  await import('../src/server/main.ts')
  console.log('\nThe game is open in your browser. Keep this window open: closing it ends the game, and any link you shared.')
  openInBrowser(`http://localhost:${port}/`)
}

play().catch((error) => stopWith(`The game couldn't start: ${error.message}`))
