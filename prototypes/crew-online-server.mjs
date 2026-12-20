// PROTOTYPE, throwaway: hosts crew-online.html for a few friends on one team. (Open that file directly to play alone.)
//
//   node prototypes/crew-online-server.mjs            play on this computer only
//   node prototypes/crew-online-server.mjs --online   also open a temporary public link (needs cloudflared)
//
// The match runs here. Browsers send input and orders, and get the whole match back 15 times a second.
// It only listens on this computer: friends come in through the tunnel, and need the code in the link.

import { spawn } from 'node:child_process';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { WebSocketServer } from 'ws';

const PORT = Number(process.env.PORT ?? 8090);
const CODE = process.env.CREW_CODE ?? randomBytes(5).toString('hex');
const MAX_PLAYERS = 5;

// The rules live in the page, so there's only one copy of them.
const html = readFileSync(new URL('./crew-online.html', import.meta.url), 'utf8');
const rules = html.slice(html.indexOf('const Sim = (() => {'), html.indexOf('const COL = '));
const { Sim, BASE, PRESETS, RULES, KNOBS, CHECKS } = new Function(`${rules}; return { Sim, BASE, PRESETS, RULES, KNOBS, CHECKS };`)();

const clients = new Map(); // player id -> { ws, name, lastInput }
let state, match = 0, paused = false;

function newMatch(preset, config, scenario) {
  state = Sim.createState(config, scenario);
  Object.assign(state, { match: ++match, preset });
  paused = false;
  for (const [id, c] of clients) Sim.addPlayer(state, id, c.name);
}
newMatch('phases', BASE, 'full');

// --- checking what browsers send ---
const num = (v, max) => (Number.isFinite(v) ? Math.max(0, Math.min(max, v)) : 0);
const sign = v => (v > 0 ? 1 : v < 0 ? -1 : 0);
const text = v => (typeof v === 'string' ? v.slice(0, 40) : null);
const cleanName = v => (typeof v === 'string' ? v.replace(/[^\p{L}\p{N} _.-]/gu, '').trim().slice(0, 16) : '') || 'Player';

function cleanConfig(raw) {
  const c = { ...Sim.defaultConfig, ...BASE };
  if (!raw || typeof raw !== 'object') return c;
  for (const [k, , min, max] of KNOBS) if (Number.isFinite(raw[k])) c[k] = Math.max(min, Math.min(max, raw[k]));
  for (const [k] of CHECKS) if (typeof raw[k] === 'boolean') c[k] = raw[k];
  for (const [k, , options] of RULES) if (options.some(([v]) => v === raw[k])) c[k] = raw[k];
  if (Number.isFinite(raw.personal)) c.personal = Math.max(0, Math.min(0.5, raw.personal));
  return c;
}

const ORDERS = new Set(['leaveSeat', 'takeSeat', 'askTurn', 'changeSuit', 'buyGun', 'buyPlate', 'grab', 'ability', 'module', 'trade', 'barracks', 'train', 'cancelTrain', 'rally', 'amove', 'attack', 'scan', 'explore', 'defence', 'work', 'fab', 'cancelFab', 'research', 'rocket', 'outpost', 'truckTo', 'move', 'gather', 'stop', 'hold', 'returnCargo', 'ping', 'answer']);
function cleanOrder(raw, pid) {
  if (!raw || typeof raw !== 'object' || !ORDERS.has(raw.type)) return null;
  const o = { type: raw.type, team: 'blue', by: 'you', pid, x: num(raw.x, Sim.W), y: num(raw.y, Sim.H) };
  if (raw.type === 'leaveSeat' || raw.type === 'changeSuit') { if (!Object.hasOwn(Sim.SUITS, raw.suit)) return null; o.suit = raw.suit; }
  if (raw.type === 'fab') { if (!Object.hasOwn(Sim.UNITS, raw.kind)) return null; o.kind = raw.kind; }
  if (raw.type === 'research') { if (!Object.hasOwn(Sim.RESEARCH, raw.key)) return null; o.key = raw.key; }
  if (raw.type === 'train') { if (!Object.hasOwn(Sim.UNITS, raw.kind)) return null; o.kind = raw.kind; }
  if (raw.type === 'cancelTrain') { if (!Number.isInteger(raw.index) || raw.index < 0) return null; o.index = raw.index; }
  if (raw.type === 'work') { if (!Object.hasOwn(Sim.WORKS, raw.kind)) return null; o.kind = raw.kind; o.a = num(raw.a, 10); }
  if (raw.type === 'module') { if (!Object.hasOwn(Sim.MODULES, raw.key)) return null; o.key = raw.key; }
  if (raw.type === 'cancelFab') { if (!Number.isInteger(raw.index) || raw.index < 0) return null; o.index = raw.index; }
  if (Array.isArray(raw.ids)) o.ids = [...new Set(raw.ids.slice(0, 60).filter(id => typeof id === 'string'))];
  o.targetId = text(raw.targetId); o.wreckId = text(raw.wreckId); o.id = text(raw.id);
  o.yes = raw.yes === true; o.truck = raw.truck === true;
  return o;
}

// --- serving the page and carrying messages ---
const http = createServer((req, res) => {
  if (new URL(req.url ?? '/', 'http://x').pathname !== '/') { res.writeHead(404).end('Not found'); return; }
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }).end(html);
});
const wss = new WebSocketServer({ server: http, path: '/ws', maxPayload: 16 * 1024, perMessageDeflate: { threshold: 512 } });
const rightCode = given => { const a = Buffer.from(given ?? ''), b = Buffer.from(CODE); return a.length === b.length && timingSafeEqual(a, b); };

wss.on('connection', (ws, req) => {
  ws.on('error', () => {});
  let fromHere = false;
  try { fromHere = new URL(req.headers.origin ?? '').host === req.headers.host; } catch { /* no usable origin */ }
  if (!fromHere || !rightCode(new URL(req.url, 'http://x').searchParams.get('code'))) { ws.close(4001, "That link isn't right. Ask the host for a new one."); return; }
  let me = null;
  ws.on('message', data => {
    let m; try { m = JSON.parse(String(data)); } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (!me) {
      if (m.t !== 'join' || typeof m.id !== 'string' || !/^[0-9a-f]{16}$/.test(m.id)) return;
      const before = clients.get(m.id);
      if (!before && clients.size >= MAX_PLAYERS) { ws.close(4002, 'The team is full.'); return; }
      if (before) { clients.delete(m.id); Sim.removePlayer(state, m.id); before.ws.close(4003, 'You joined from another tab.'); }
      me = m.id;
      clients.set(me, { ws, name: cleanName(m.name), lastInput: Date.now() });
      Sim.addPlayer(state, me, clients.get(me).name);
      console.log(`${clients.get(me).name} joined (${clients.size} playing)`);
      return;
    }
    const c = clients.get(me); if (!c || c.ws !== ws) return;
    if (m.t === 'in') {
      const input = state.players[me].input;
      c.lastInput = Date.now();
      Object.assign(input, { dx: sign(m.dx), dy: sign(m.dy), aim: { x: num(m.x, Sim.W), y: num(m.y, Sim.H) }, fire: m.fire === true, tap: input.tap || (m.tap === true && !paused) });
    } else if (m.t === 'order') {
      const o = cleanOrder(m.o, me); if (!o || paused) { if (paused) ws.send(JSON.stringify({ t: 'reply', msg: 'The match is paused.' })); return; }
      const { msg } = Sim.order(state, o);
      if (msg) ws.send(JSON.stringify({ t: 'reply', msg }));
    } else if (m.t === 'pause') paused = m.on === true;
    else if (m.t === 'new') {
      const preset = PRESETS.some(p => p[0] === m.preset) ? m.preset : 'own';
      newMatch(preset, cleanConfig(m.config), ['phase2', 'phase3'].includes(m.scenario) ? m.scenario : 'full');
    }
  });
  ws.on('close', () => {
    const c = me && clients.get(me); if (!c || c.ws !== ws) return;
    clients.delete(me); Sim.removePlayer(state, me);
    console.log(`${c.name} left (${clients.size} playing)`);
  });
});

// --- the clock: 30 steps a second, 15 updates a second ---
const round = (k, v) => (typeof v === 'number' && !Number.isInteger(v) && Number.isFinite(v) ? Math.round(v * 100) / 100 : v);
function snapshot() {
  const players = Object.fromEntries(Object.entries(state.players).map(([id, { input, ...p }]) => [id, p]));
  const { blue, red } = state.teams, teams = { blue: { ...blue, map: blue.map.join('') }, red: { ...red, map: '' } };
  return JSON.stringify({ t: 'state', s: { ...state, teams, players, paused, log: state.log.slice(0, 40) } }, round);
}
let last = performance.now(), owed = 0, steps = 0;
setInterval(() => {
  const now = performance.now(); owed = Math.min(0.25, owed + (now - last) / 1000); last = now;
  while (owed >= 1 / 30) {
    owed -= 1 / 30; steps++;
    if (clients.size && !paused) {
      for (const [id, c] of clients) if (Date.now() - c.lastInput > 1000) Object.assign(state.players[id].input, { dx: 0, dy: 0, fire: false, tap: false }); // their page went quiet
      Sim.step(state, 1 / 30);
    }
    if (steps % 2 === 0 && clients.size) {
      const s = snapshot();
      for (const { ws } of clients.values()) if (ws.readyState === 1 && ws.bufferedAmount < 200_000) ws.send(s);
    }
  }
}, 1000 / 60);

http.on('error', e => { console.error(e.code === 'EADDRINUSE' ? `Port ${PORT} is already in use. Is the demo already running?` : e.message); process.exit(1); });
http.listen(PORT, '127.0.0.1', () => {
  console.log(`\n  You play here:  http://localhost:${PORT}/?code=${CODE}\n`);
  if (process.argv.includes('--online')) openTunnel();
});

function openTunnel() {
  console.log('  Opening a public link, which can take a minute…');
  const tunnel = spawn('cloudflared', ['tunnel', '--no-autoupdate', '--url', `http://127.0.0.1:${PORT}`], { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
  let address = null;
  const watch = data => {
    const found = /https:\/\/[a-z0-9-]+\.trycloudflare\.com/.exec(String(data));
    if (address || !found) return;
    address = found[0];
    console.log(`\n  Send this to your friend:  ${address}/?code=${CODE}`);
    console.log('  If it says the site is not found, wait a minute and reload. Ctrl+C stops hosting, and the link stops working.\n');
  };
  tunnel.stdout.on('data', watch); tunnel.stderr.on('data', watch);
  tunnel.on('error', () => console.log("\n  cloudflared isn't installed (or this window was open before you installed it), so only this computer can play.\n"));
  tunnel.on('exit', code => { if (code !== null) console.log(`  The public link stopped (${code}). Restart this to get a new one.`); });
  process.on('SIGINT', () => { tunnel.kill(); process.exit(0); });
  process.on('exit', () => tunnel.kill());
}
