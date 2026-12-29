// The free services that give this computer's game a public link. None needs an account, and nothing here opens anything:
// tunnel.ts does. In the order to try them, by how they did on 29 Dec 2026, when Peter and James first played online.

export type Service = {
  name: string
  program: string
  args(port: number): string[]
  env?: Record<string, string>
  /** What a public link looks like in what the program prints. */
  address: RegExp
  /** After this long the service itself ends the link. */
  minutes: number | null
  /** What someone opening the link should know. */
  note: string | null
  /** What to do if the program isn't on this computer. */
  missing: string
}

// ssh may not stop at a question, since nobody may be looking. A host it hasn't met is trusted the first time, and one
// that has changed is refused. Neither service has passwords, but ssh can ask for one anyway, and the answer is an empty
// line: a program that isn't there answers just that. No keys are offered, as neither needs to know who you are.
const NOTHING = 'no-password-needed'
const QUIETLY = { SSH_ASKPASS: NOTHING, SSH_ASKPASS_REQUIRE: 'force' }
const SSH = [
  '-T',
  '-o', 'StrictHostKeyChecking=accept-new',
  '-o', 'PubkeyAuthentication=no',
  '-o', 'NumberOfPasswordPrompts=1',
  '-o', 'ConnectTimeout=15',
  '-o', 'ServerAliveInterval=30',
  '-o', 'ServerAliveCountMax=2',
]
const NO_SSH = 'ssh comes with Windows and Macs. On Windows, add "OpenSSH Client" under Optional features'

export const SERVICES: readonly Service[] = [
  {
    name: 'Pinggy',
    program: 'ssh',
    args: (port) => ['-p', '443', ...SSH, `-R0:127.0.0.1:${port}`, 'a.pinggy.io'],
    env: QUIETLY,
    // it has used several names, and may give two at once
    address: /https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:pinggy|pinggy-free)\.(?:link|net|online)(?!\.?[a-z0-9-])/g,
    minutes: 60,
    note: 'Pinggy shows a page of caution first. That is expected: press its button to go on to the game.',
    missing: NO_SSH,
  },
  {
    name: 'localhost.run',
    program: 'ssh',
    args: (port) => [...SSH, '-R', `80:127.0.0.1:${port}`, 'nokey@localhost.run'],
    env: QUIETLY,
    address: /https:\/\/[a-z0-9-]+\.lhr\.(?:life|rocks|pro)(?!\.?[a-z0-9-])/g,
    minutes: null,
    note: null,
    missing: NO_SSH,
  },
  {
    name: 'Cloudflare',
    program: 'cloudflared',
    args: (port) => ['tunnel', '--no-autoupdate', '--url', `http://127.0.0.1:${port}`],
    address: /https:\/\/[a-z0-9]+-[a-z0-9-]+\.trycloudflare\.com(?!\.?[a-z0-9-])/g,
    minutes: null,
    note: null,
    missing: 'to have it as a spare, install cloudflared (on a Mac: brew install cloudflared)',
  },
]
