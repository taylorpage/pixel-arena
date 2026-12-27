// Two bots fight through the real server, using the same netcode as the browser.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { after, before, test } from 'node:test';
import { NetGame } from '../src/client/net.js';
import type { FightEvent } from '../src/shared/fight.js';
import { DIRS, type Input, type Loadout } from '../src/shared/rules.js';

const PORT = 2599, URL = `ws://localhost:${PORT}`;
let server: ReturnType<typeof spawn>;
before(async () => {
  server = spawn(process.execPath, ['--import', 'tsx', 'src/server/index.ts'], { env: { ...process.env, PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise<void>(ok => server.stdout!.on('data', d => { if (String(d).includes('ready')) ok(); }));
});
after(() => { server.kill(); });

function brain(n: NetGame): Input {
  const m = n.mine!, f = n.foe, idle = { x: 0, y: 0, attack: false, block: false };
  if (!f) return idle;
  const x = f.x - m.x, y = f.y - m.y, d = Math.hypot(x, y), t = Math.floor(performance.now() / 16);
  const go = Math.abs(x) > Math.abs(y) ? { x: Math.sign(x), y: 0 } : { x: 0, y: Math.sign(y) };
  const facing = DIRS[m.face][0] === go.x && DIRS[m.face][1] === go.y;
  if (d > 20 || !facing) return { ...idle, ...go };
  return Math.floor(t / 50) % 3 === n.slot ? { ...idle, block: true } : { ...idle, attack: t % 6 < 3 };
}

async function fight(lag: number, jitter: number, loadouts: Loadout[]) {
  const nets = [new NetGame(), new NetGame()], seen: Record<string, number> = {};
  nets[0].onEvent = (e: FightEvent) => { seen[e.type] = (seen[e.type] ?? 0) + 1; };
  for (const [i, n] of nets.entries()) { n.lag = lag; n.jitter = jitter; await n.connect(URL, loadouts[i]); }
  const loop = setInterval(() => nets.forEach(n => n.update(() => brain(n))), 16);
  const end = Date.now() + 60000;
  while (nets[0].snap?.phase !== 'over' && Date.now() < end) await new Promise(r => setTimeout(r, 50));
  clearInterval(loop);
  const r = { lag, jitter, ping: Math.round(nets[0].ping), phase: nets[0].snap?.phase, winnerLevel: loadouts[nets.findIndex(n => n.slot === nets[0].snap!.winner)]?.level, seen, corrections: nets.map(n => `${n.corrections.count} (worst ${n.corrections.worst.toFixed(1)}px)`) };
  await Promise.all(nets.map(n => n.leave()));
  console.log(JSON.stringify(r));
  return r;
}
const same = [{ level: 1, shield: true }, { level: 1, shield: true }];
for (const [lag, jitter] of [[0, 0], [100, 0], [200, 30]]) test(`fight finishes with ${lag} ms of lag`, async () => {
  const r = await fight(lag, jitter, same);
  assert.equal(r.phase, 'over'); assert.ok(r.seen.hurt > 0); assert.ok(r.ping >= lag - 5);
});
test('training decides the fight', async () => {
  const r = await fight(60, 0, [{ level: 2, shield: true }, { level: 6, shield: true }]);
  assert.equal(r.winnerLevel, 6);
});
