// PROTOTYPE, throwaway: hosts hero-army-factory.html so a few friends can play on one team. (Open that file directly to play alone.)
//
//   node prototypes/hero-online.mjs            play on this computer only, for example in two browser windows
//   node prototypes/hero-online.mjs --online   also open a temporary public link (needs cloudflared)
//
// Every page plays the same match from the same orders. This program runs the lobby, and passes everybody's orders round
// ten times a second. It only listens on this computer: friends come in through the tunnel, and need the code in the link.

import { spawn } from 'node:child_process';
import { randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { WebSocketServer } from 'ws';

const PORT = Number(process.env.PORT ?? 8091);
const CODE = process.env.HERO_CODE ?? randomBytes(5).toString('hex');
const TICKS = 3, MAX_PEOPLE = 8; // 3 match steps a turn, 30 steps a second

// The lobby's rules live in the page, so there's only one copy of them.
const html = readFileSync(new URL('./hero-army-factory.html', import.meta.url), 'utf8');
const shared = html.slice(html.indexOf('const TUNE = {'), html.indexOf('// ---- end of the shared part'));
const { Lobby } = new Function(`${shared}; return { Lobby };`)();

const people = new Map(); // id -> { ws, name }, in the order they came. The first one is the host
let lobby = null, match = null, count = 0;
const hostId = () => people.keys().next().value;
const send = (ws, m) => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); };
const all = m => { const text = JSON.stringify(m); for (const { ws } of people.values()) if (ws.readyState === 1) ws.send(text); };
const tellLobby = () => { for (const [id, { ws }] of people) send(ws, { t: 'lobby', lobby, you: id, host: id === hostId(), playing: !!match }); };
const seated = id => lobby.seats.some(q => q.id === id);
function seatWaiting() { for (const [id, { name }] of people) if (!seated(id) && !Lobby.sit(lobby, id, name)) break; }

function newHost() { // the host always has the first place
  const id = hostId(); if (!id) { lobby = null; return; }
  if (!lobby) { lobby = Lobby.create(people.get(id).name, id); Lobby.change(lobby, { seat: 1, k: 'open' }); return; }
  if (lobby.seats[0].id === id) return;
  Lobby.stand(lobby, id); lobby.seats[0] = { k: 'human', id, name: people.get(id).name, lean: 'random' };
}

function start() {
  const { teams, ids } = Lobby.setup(lobby), seed = randomInt(1_000_000);
  match = { ids, n: 0, orders: [], paused: false, sums: new Map(), apart: false };
  for (const [id, { ws }] of people) if (id in ids) send(ws, { t: 'start', level: lobby.level, seed, teams, who: ids[id] });
  console.log(`Match started: ${teams[0].length} against ${teams[1].length}`);
}

// --- checking what browsers send ---
const ORDERS = new Set(['move', 'amove', 'attack', 'stop', 'work', 'build', 'line', 'scrap', 'train', 'untrain', 'rally', 'point', 'gear', 'cast', 'gift']);
const word = v => typeof v === 'string' && /^\w{1,12}$/.test(v), whole = v => Number.isInteger(v) && Math.abs(v) < 10_000;
function cleanOrder(raw) {
  if (!raw || typeof raw !== 'object' || !ORDERS.has(raw.t)) return null; const o = { t: raw.t };
  for (const k of ['id', 'at', 'kind', 'tree', 'k']) if (raw[k] !== undefined) { if (!word(raw[k])) return null; o[k] = raw[k]; }
  for (const k of ['cx', 'cy', 'i', 'pick', 'to', 'n']) if (raw[k] !== undefined) { if (!whole(raw[k])) return null; o[k] = raw[k]; }
  for (const k of ['x', 'y']) if (raw[k] !== undefined) { if (!Number.isFinite(raw[k])) return null; o[k] = Math.max(0, Math.min(k === 'x' ? 3200 : 2000, raw[k])); }
  if (raw.ids !== undefined) { if (!Array.isArray(raw.ids) || raw.ids.length > 300 || !raw.ids.every(word)) return null; o.ids = [...new Set(raw.ids)]; }
  if (raw.path !== undefined) { if (!Array.isArray(raw.path) || raw.path.length > 400 || !raw.path.every(p => Array.isArray(p) && p.length === 2 && whole(p[0]) && whole(p[1]) && p[0] >= 0 && p[0] < 80 && p[1] >= 0 && p[1] < 50)) return null; o.path = raw.path; }
  const needs = { move: ['ids', 'x', 'y'], amove: ['ids', 'x', 'y'], attack: ['ids', 'id'], stop: ['ids'], work: ['id'], scrap: ['id'], build: ['kind', 'cx', 'cy'], line: ['kind', 'path'], train: ['kind'], untrain: ['id', 'i'], rally: ['x', 'y'], point: ['tree'], gear: ['kind'], cast: ['k', 'x', 'y'], gift: ['to', 'n'] }[o.t];
  if (!needs.every(k => o[k] !== undefined)) return null;
  const oneOf = { build: ['kind', BUILDINGS], line: ['kind', ['belt', 'wall']], train: ['kind', ['grunt', 'archer', 'giant', 'builder']], point: ['tree', ['hero', 'army', 'eng']], gear: ['kind', ['weapon', 'armor']], cast: ['k', ['q', 'w', 'e', 'r']] }[o.t];
  return oneOf && !oneOf[1].includes(o[oneOf[0]]) ? null : o;
}
const BUILDINGS = ['gmine', 'barracks', 'house', 'tower', 'wall', 'splitter', 'quarry', 'lumber', 'masonry', 'sawmill', 'storage', 'forge'];

// --- serving the page and carrying messages ---
const http = createServer((req, res) => {
  if (new URL(req.url ?? '/', 'http://x').pathname !== '/') { res.writeHead(404).end('Not found'); return; }
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }).end(html);
});
const wss = new WebSocketServer({ server: http, path: '/ws', maxPayload: 16 * 1024 });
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
      if (m.t !== 'join') return;
      if (people.size >= MAX_PEOPLE) { ws.close(4002, 'Too many people are here already.'); return; }
      me = 'h' + ++count; people.set(me, { ws, name: Lobby.clean(m.name) || 'Player' });
      if (people.size === 1) lobby = null;
      newHost(); if (!match) seatWaiting(); tellLobby(); console.log(`${people.get(me).name} joined (${people.size} here)`);
      return;
    }
    const host = me === hostId(), who = match && match.ids[me];
    if (m.t === 'name' && !match) { const name = Lobby.clean(m.name) || 'Player'; people.get(me).name = name; const q = lobby.seats.find(q => q.id === me); if (q) q.name = name; tellLobby(); }
    else if (m.t === 'set' && host && !match) { if (Lobby.change(lobby, m.m)) { seatWaiting(); tellLobby(); } }
    else if (m.t === 'start' && host) { if (match) { match = null; tellLobby(); seatWaiting(); } start(); }
    else if (m.t === 'lobby' && host) { match = null; seatWaiting(); tellLobby(); }
    else if (who === undefined || who === null) return;
    else if (m.t === 'order') { const o = cleanOrder(m.o); if (o && match.orders.length < 500) match.orders.push([who, o]); }
    else if (m.t === 'pause') { match.paused = m.on === true; all({ t: 'paused', on: match.paused, by: people.get(me).name }); }
    else if (m.t === 'over') match.over = true;
    else if (m.t === 'sum' && whole(m.n) && Number.isInteger(m.h)) { // do all pages still see the same match?
      const known = match.sums.get(m.n); if (known === undefined) { match.sums.set(m.n, m.h); if (match.sums.size > 50) match.sums.delete(match.sums.keys().next().value); }
      else if (known !== m.h && !match.apart) { match.apart = true; console.log(`The matches differ at turn ${m.n}`); all({ t: 'apart' }); }
    }
  });
  ws.on('close', () => {
    if (!me) return; const { name } = people.get(me); people.delete(me);
    if (match && me in match.ids) { match.orders.push([match.ids[me], { t: 'leave' }]); delete match.ids[me]; if (!Object.keys(match.ids).length) match = null; }
    if (lobby) { Lobby.stand(lobby, me); newHost(); if (lobby && !match) seatWaiting(); if (lobby) tellLobby(); }
    console.log(`${name} left (${people.size} here)`);
  });
});

// --- the clock: ten turns a second ---
const TURN = TICKS / 30 * 1000; let next = performance.now();
setInterval(() => {
  const now = performance.now(); if (now - next > 1000) next = now; // this computer was asleep
  while (now >= next) {
    next += TURN; if (!match || match.paused || match.over) continue;
    const text = JSON.stringify({ t: 'turn', n: ++match.n, ticks: TICKS, o: match.orders }); match.orders = [];
    for (const id of Object.keys(match.ids)) { const { ws } = people.get(id); if (ws.readyState !== 1) continue; if (ws.bufferedAmount > 2_000_000) ws.close(4004, 'Your connection is too slow.'); else ws.send(text); }
  }
}, 15);

http.on('error', e => { console.error(e.code === 'EADDRINUSE' ? `Port ${PORT} is already in use. Is the demo already running?` : e.message); process.exit(1); });
http.listen(PORT, '127.0.0.1', () => {
  console.log(`\n  You play here:  http://localhost:${PORT}/?code=${CODE}\n`);
  if (process.argv.includes('--online')) openTunnel(); else console.log('  Only this computer can join. Add --online to get a link for friends.\n');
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
