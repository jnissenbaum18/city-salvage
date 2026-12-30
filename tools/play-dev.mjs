// What play-dev-windows.cmd runs: installs what's missing, builds, starts the game in dev mode on this computer only, and
// opens the lobby in the browser. On ports of its own, so that it can run beside a normal game.
//
// Plain JavaScript, so that it can say when Node is too old. --no-open leaves the browser alone.

import { spawn, spawnSync } from 'node:child_process'
import { existsSync, statSync } from 'node:fs'
import { createServer } from 'node:net'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))
const FIRST_PORT = Number(process.env.PORT || 8090)
const PORTS_TO_TRY = 10
const NEEDS = [22, 18]
const windows = process.platform === 'win32'

const stopWith = (text) => {
  console.error(`\n${text}\n`)
  process.exit(1)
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

  let port = FIRST_PORT
  while (port < FIRST_PORT + PORTS_TO_TRY && !(await isFree(port))) port++
  if (port === FIRST_PORT + PORTS_TO_TRY) stopWith(`Other programs are using ports ${FIRST_PORT} to ${port - 1}. Close some, then open this again.`)

  if (!isInstalled()) {
    console.log('Getting what the game needs. This only happens the first time, and after some updates…')
    npm(['ci', '--no-fund', '--no-audit'], "That didn't work. Check that you're online, then open this again.")
  }
  npm(['run', '--silent', 'build'], "The game couldn't be built. The reason is above.")

  process.env.PORT = String(port)
  delete process.env.HOST // this computer only
  process.argv.push('--dev')
  await import('../src/server/main.ts')
  console.log('\nThe game is open in your browser. Keep this window open: closing it ends the game.')
  openInBrowser(`http://localhost:${port}/`)
}

play().catch((error) => stopWith(`The game couldn't start: ${error.message}`))
