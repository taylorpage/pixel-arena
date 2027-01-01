// Two authenticated bots fight through the real server, using the browser netcode.
import 'dotenv/config';
import assert from 'node:assert/strict';
import { createHash, randomUUID, scryptSync } from 'node:crypto';
import { spawn } from 'node:child_process';
import { after, before, test } from 'node:test';
import { NetGame } from '../src/client/net.js';
import { grantItem, saveRun } from '../src/server/characters.js';
import { makeDungeon } from '../src/shared/dungeon.js';
import { closeDatabase, database } from '../src/server/database.js';
import type { Character, RunItem } from '../src/shared/items.js';
import type { FightEvent } from '../src/shared/fight.js';
import { trainer } from './trainer.js';
import { DIRS, xpForLevel, type Input, type Loadout } from '../src/shared/rules.js';

const PORT = Number(process.env.TEST_PORT) || 2599, URL = `ws://localhost:${PORT}`, API = `http://localhost:${PORT}`;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN ?? 'http://localhost:5173';
const accounts: { cookie: string; characterId: string }[] = [];
const testEmails: string[] = [];
let server: ReturnType<typeof spawn>;

async function register(email: string, password: string, origin = CLIENT_ORIGIN) {
  const response = await fetch(`${API}/api/auth/register`, {
    method: 'POST',
    headers: { Origin: origin, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  return response;
}

const login = (email: string, password: string) => fetch(`${API}/api/auth/login`, {
  method: 'POST',
  headers: { Origin: CLIENT_ORIGIN, 'Content-Type': 'application/json' },
  body: JSON.stringify({ email, password }),
});

async function createCharacter(cookie: string, name: string) {
  return fetch(`${API}/api/characters`, {
    method: 'POST',
    headers: { Origin: CLIENT_ORIGIN, Cookie: cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, shield: true }),
  });
}

before(async () => {
  server = spawn(process.execPath, ['--import', 'tsx', 'src/server/index.ts'], {
    env: { ...process.env, PORT: String(PORT), CLIENT_ORIGIN },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Timed out starting the arena server.')), 20_000);
    server.stdout!.on('data', data => {
      if (String(data).includes('ready')) { clearTimeout(timer); resolve(); }
    });
    server.once('error', error => { clearTimeout(timer); reject(error); });
    server.once('exit', code => { clearTimeout(timer); reject(new Error(`Arena server exited with code ${code}.`)); });
  });

  for (const _ of [0, 1]) {
    const suffix = randomUUID();
    const email = `arena-${suffix}@example.test`;
    testEmails.push(email);
    const response = await register(email, 'pixel-arena-test-password');
    if (response.status !== 201) throw new Error(`Account setup failed: ${await response.text()}`);
    const cookie = response.headers.get('set-cookie')?.split(';', 1)[0];
    assert.ok(cookie, 'registration should issue a session cookie');
    const character = await createCharacter(cookie, `Duel-${suffix.slice(0, 8)}`);
    if (character.status !== 201) throw new Error(`Character setup failed: ${await character.text()}`);
    const body = await character.json() as { character: { id: string } };
    accounts.push({ cookie, characterId: body.character.id });
  }
});

after(async () => {
  if (server?.pid && server.exitCode === null) {
    server.kill();
    await new Promise<void>(resolve => server.once('exit', () => resolve()));
  }
  if (testEmails.length) {
    await database().query('DELETE FROM fights WHERE red_id = ANY($1::uuid[]) OR blue_id = ANY($1::uuid[])', [accounts.map(a => a.characterId)]);
    await database().query('DELETE FROM accounts WHERE email = ANY($1::text[])', [testEmails]);
  }
  await closeDatabase();
});

function brain(n: NetGame): Input {
  const m = n.mine!, f = n.foe, idle = { x: 0, y: 0, attack: false, block: false };
  if (!f) return idle;
  const x = f.x - m.x, y = f.y - m.y, d = Math.hypot(x, y), t = Math.floor(performance.now() / 16);
  const go = Math.abs(x) > Math.abs(y) ? { x: Math.sign(x), y: 0 } : { x: 0, y: Math.sign(y) };
  const facing = DIRS[m.face][0] === go.x && DIRS[m.face][1] === go.y;
  if (d > 20 || !facing) return { ...idle, ...go };
  if (m.hp < m.max / 2 && !m.cool && t % 6 < 3) return { ...idle, use: true };
  return Math.floor(t / 50) % 3 === n.slot ? { ...idle, block: true } : { ...idle, attack: t % 6 < 3 };
}

async function records() {
  return Promise.all(accounts.map(async a => {
    const me = await (await fetch(`${API}/api/me`, { headers: { Cookie: a.cookie } })).json() as { account: { character: Character } };
    const { wins, losses, draws } = me.account.character;
    return [wins, losses, draws];
  }));
}

async function fight(lag: number, jitter: number, loadouts: Loadout[]) {
  const before = await records();
  const nets = [new NetGame(), new NetGame()], seen: Record<string, number> = {};
  await Promise.all(loadouts.map((loadout, i) =>
    database().query('UPDATE characters SET xp = $1 WHERE id = $2', [xpForLevel(loadout.level), accounts[i].characterId])));
  nets[0].onEvent = (e: FightEvent) => { seen[e.type] = (seen[e.type] ?? 0) + 1; };
  for (const [i, n] of nets.entries()) {
    n.lag = lag; n.jitter = jitter;
    await n.connect(URL, { Cookie: accounts[i].cookie, Origin: CLIENT_ORIGIN });
  }
  const loop = setInterval(() => nets.forEach(n => n.update(() => brain(n))), 16);
  const end = Date.now() + 60000;
  while (nets[0].snap?.phase !== 'over' && Date.now() < end) await new Promise(r => setTimeout(r, 50));
  clearInterval(loop);
  const r = {
    lag, jitter, ping: Math.round(nets[0].ping), phase: nets[0].snap?.phase,
    winnerLevel: loadouts[nets.findIndex(n => n.slot === nets[0].snap!.winner)]?.level,
    seen, corrections: nets.map(n => `${n.corrections.count} (worst ${n.corrections.worst.toFixed(1)}px)`),
  };
  assert.ok(seen.use, 'the starting potion should be used in the arena');
  const winner = nets.findIndex(n => n.slot === nets[0].snap!.winner);
  await Promise.all(nets.map(n => n.leave()));
  const after = await records();
  assert.deepEqual(after.map((r, i) => r.map((n, k) => n - before[i][k])),
    [0, 1].map(i => winner < 0 ? [0, 0, 1] : i === winner ? [1, 0, 0] : [0, 1, 0]), 'the result should be saved');
  console.log(JSON.stringify(r));
  return r;
}

test('accounts save characters and require the configured browser origin', async () => {
  const originCheck = await register(`origin-${randomUUID()}@example.test`, 'pixel-arena-test-password', 'https://other.example');
  assert.equal(originCheck.status, 403);

  const suffix = randomUUID();
  const email = `new-${suffix}@example.test`;
  const characterName = `Saved-${suffix.slice(0, 8)}`;
  testEmails.push(email);
  const password = 'pixel-arena-test-password';
  const tooShort = await register(email, 'short');
  assert.equal(tooShort.status, 400);
  const response = await register(email.toUpperCase(), password);
  assert.equal(response.status, 201, await response.text());
  const cookie = response.headers.get('set-cookie')?.split(';', 1)[0];
  assert.ok(cookie);

  const emptyAccount = await fetch(`${API}/api/me`, { headers: { Cookie: cookie } });
  assert.deepEqual(await emptyAccount.json(), { account: { email, character: null } });

  const characterResponse = await createCharacter(cookie, characterName);
  const created = await characterResponse.text();
  assert.equal(characterResponse.status, 201, created);
  const { character: fresh } = JSON.parse(created) as { character: Character };
  assert.deepEqual([fresh.level, fresh.xp, fresh.gold], [1, 0, 0]);
  await database().query('UPDATE characters SET xp = 300 WHERE id = $1', [fresh.id]);
  const saved = await fetch(`${API}/api/me`, { headers: { Cookie: cookie } });
  const { account: { character } } = await saved.json() as { account: { character: Character } };
  assert.deepEqual([character.name, character.level, character.xp], [characterName, 3, 300]); // the level follows from XP

  const duplicate = await createCharacter(cookie, characterName);
  assert.equal(duplicate.status, 409);
  const duplicateAccount = await register(email, password);
  assert.equal(duplicateAccount.status, 409);
  const logout = await fetch(`${API}/api/auth/logout`, {
    method: 'POST',
    headers: { Origin: CLIENT_ORIGIN, Cookie: cookie },
  });
  assert.equal(logout.status, 204);
  const signedOut = await fetch(`${API}/api/me`, { headers: { Cookie: cookie } });
  assert.deepEqual(await signedOut.json(), { account: null });

  const signedIn = await login(email, password);
  assert.equal(signedIn.status, 200, await signedIn.text());
  const renewedCookie = signedIn.headers.get('set-cookie')?.split(';', 1)[0];
  assert.ok(renewedCookie);
  const restored = await fetch(`${API}/api/me`, { headers: { Cookie: renewedCookie } });
  assert.equal((await restored.json() as { account: { character: { name: string } } }).account.character.name, characterName);
});

test('arena rejects clients without a valid account session', async () => {
  await assert.rejects(() => new NetGame().connect(URL), { code: 525 });
  const cookie = accounts[0].cookie;
  await assert.rejects(() => new NetGame().connect(URL, { Cookie: cookie, Origin: 'https://other.example' }), { code: 525 });
});

test('a character can only be in one arena at a time', async () => {
  const headers = { Cookie: accounts[0].cookie, Origin: CLIENT_ORIGIN };
  const first = new NetGame();
  await first.connect(URL, headers);
  // Twice: a refused window must not free the slot held by the first one.
  for (const _ of [0, 1]) await assert.rejects(() => new NetGame().connect(URL, headers), { code: 409 });
  await first.leave();

  const windows = Array.from({ length: 4 }, () => new NetGame());
  const joins = await Promise.allSettled(windows.map(n => n.connect(URL, headers)));
  assert.equal(joins.filter(j => j.status === 'fulfilled').length, 1);
  await assert.rejects(() => new NetGame().connect(URL, headers), { code: 409 });
  await windows[joins.findIndex(j => j.status === 'fulfilled')].leave();
});

test('a dungeon runs on the server, saves XP, and counts as playing', async () => {
  const headers = { Cookie: accounts[0].cookie, Origin: CLIENT_ORIGIN }, n = new NetGame(), start = xpForLevel(5);
  const saved = async () => (await database().query('SELECT xp FROM characters WHERE id = $1', [accounts[0].characterId])).rows[0].xp as number;
  await database().query('UPDATE characters SET xp = $1 WHERE id = $2', [start, accounts[0].characterId]);
  n.lag = 60;
  await n.connect(URL, headers, 'dungeon');
  for (const where of ['arena', 'dungeon'] as const) await assert.rejects(() => new NetGame().connect(URL, headers, where), { code: 409 });
  const act = trainer(), end = Date.now() + 40_000;
  const loop = setInterval(() => n.update(() => act(n.dungeon!, n.mine!, n.monsters, n.snap!.dungeon!.drops)), 16);
  while (!n.snap?.dungeon?.xp && Date.now() < end) { // a bot can fall, so let it try again
    if (n.snap?.phase === 'over') n.rematch();
    await new Promise(r => setTimeout(r, 50));
  }
  clearInterval(loop);
  assert.deepEqual(n.dungeon, makeDungeon(n.snap!.dungeon!.seed), 'both sides should have the same map');
  const seed = n.dungeon!.seed;
  assert.equal(n.snap!.dungeon!.total % 5, 0); assert.ok(n.snap!.dungeon!.total > start);
  n.rematch();
  while (n.dungeon!.seed === seed && Date.now() < end) await new Promise(r => setTimeout(r, 20));
  assert.notEqual(n.dungeon!.seed, seed);
  assert.equal(n.snap!.dungeon!.xp, 0);
  await n.leave();
  assert.ok(await saved() > start && (await saved() - start) % 5 === 0, `saved ${await saved() - start} XP`); // a multiple of the monsters' level, 5
  await database().query('UPDATE characters SET xp = 0 WHERE id = $1', [accounts[0].characterId]);
});

test('the gear menu pauses a dungeon and changes what you wear, over the network', async () => {
  const n = new NetGame(), headers = { Cookie: accounts[0].cookie, Origin: CLIENT_ORIGIN };
  let items: RunItem[] | null = null;
  n.lag = 60; n.onItems = all => { items = all; };
  await n.connect(URL, headers, 'dungeon');
  const walk = setInterval(() => n.update(() => ({ x: Math.sin(performance.now() / 200), y: 0, attack: false, block: false })), 16);
  const until = async (done: () => unknown) => { for (const end = Date.now() + 5000; !done();) { assert.ok(Date.now() < end, 'timed out'); await new Promise(r => setTimeout(r, 10)); } };
  const wait = (ms: number) => new Promise(r => setTimeout(r, ms));
  await until(() => n.snap && n.snap.ack[0] > 30);
  n.pause(true);
  await until(() => items);
  await wait(200);
  const still = JSON.stringify([n.snap!.players, n.snap!.dungeon!.monsters]), tick = n.snap!.tick;
  await wait(300);
  assert.equal(JSON.stringify([n.snap!.players, n.snap!.dungeon!.monsters]), still); assert.ok(n.snap!.tick > tick);
  const shield = items!.find(i => i.slot === 'shield')!;
  items = null; n.equip(shield.id, null);
  await until(() => items && !n.snap!.players[0]!.shield);
  assert.equal(n.snap!.gear[0]!.shield, undefined);
  n.corrections = { count: 0, worst: 0 };
  n.pause(false); await wait(500);
  clearInterval(walk);
  assert.ok(n.corrections.worst < 3, `pausing moved the player by ${n.corrections.worst}`);
  await n.leave();
  const { rows } = await database().query("SELECT 1 FROM items WHERE id = $1 AND equipped_slot = 'shield'", [shield.id]);
  assert.equal(rows.length, 1, 'leaving puts gear back as it was');
});
test('quitting a fight is saved as a loss before the connection closes', async () => {
  const before = await records(), nets = [new NetGame(), new NetGame()];
  for (const [i, n] of nets.entries()) await n.connect(URL, { Cookie: accounts[i].cookie, Origin: CLIENT_ORIGIN });
  while (nets[0].snap?.phase !== 'count') await new Promise(r => setTimeout(r, 20));
  const starter = { weapon: 'training-sword', shield: 'wooden-shield', usable: 'healing-potion' };
  assert.deepEqual(nets[1].snap?.gear, [starter, starter]); // both sides can draw what the other wears
  await nets[0].leave();
  assert.deepEqual(await records(), [[before[0][0], before[0][1] + 1, before[0][2]], [before[1][0] + 1, before[1][1], before[1][2]]]);
  await nets[1].leave();
});

test('losing an idle database connection does not crash the process', () => {
  assert.doesNotThrow(() => database().emit('error', new Error('simulated'), undefined as never));
});

test('older password hashes still work, and expired sessions are refused and removed', async () => {
  const email = testEmails[0], password = 'pixel-arena-test-password';
  const { rows: [before] } = await database().query('SELECT id, password_hash FROM accounts WHERE email = $1', [email]);
  const salt = Buffer.alloc(16, 7), key = scryptSync(password, salt, 64, { N: 16_384, r: 8, p: 1 });
  await database().query('UPDATE accounts SET password_hash = $1 WHERE id = $2',
    [`scrypt$16384$8$1$${salt.toString('base64url')}$${key.toString('base64url')}`, before.id]);
  const token = 'x'.repeat(43), tokenHash = createHash('sha256').update(token).digest('hex');
  await database().query("INSERT INTO sessions (token_hash, account_id, expires_at) VALUES ($1, $2, now() - interval '1 minute')", [tokenHash, before.id]);
  const me = await fetch(`${API}/api/me`, { headers: { Cookie: `pixel_arena_session=${token}` } });
  assert.deepEqual(await me.json(), { account: null });
  assert.equal((await login(email, password)).status, 200);
  assert.equal((await login(email, 'not-the-password')).status, 401);
  assert.equal((await database().query('SELECT 1 FROM sessions WHERE token_hash = $1', [tokenHash])).rowCount, 0);
});

const same = [{ level: 1, shield: true }, { level: 1, shield: true }];
for (const [lag, jitter] of [[0, 0], [100, 0], [200, 30]]) test(`fight finishes with ${lag} ms of lag`, async () => {
  const r = await fight(lag, jitter, same);
  assert.equal(r.phase, 'over'); assert.ok(r.seen.hurt > 0); assert.ok(r.ping >= lag - 5);
});
test('training decides the fight', async () => {
  const r = await fight(60, 0, [{ level: 2, shield: true }, { level: 6, shield: true }]);
  assert.equal(r.winnerLevel, 6);
});
test('items: starter gear, swapping, and only your own', async () => {
  const [mine, other] = accounts;
  const change = async (id: string, action: string, cookie = mine.cookie, origin = CLIENT_ORIGIN, slot?: string) => {
    const response = await fetch(`${API}/api/items/${id}/${action}`, {
      method: 'POST', headers: { Origin: origin, Cookie: cookie, 'Content-Type': 'application/json' }, body: JSON.stringify({ slot }),
    });
    return { status: response.status, worn: ((await response.json() as { character?: Character }).character?.items ?? []).filter(i => i.slot && i.slot !== 'usable').map(i => i.key).sort() };
  };
  const load = async () => ((await (await fetch(`${API}/api/me`, { headers: { Cookie: mine.cookie } })).json()) as { account: { character: Character } }).account.character;
  const start = await load(), id = (key: string, c: Character) => c.items.find(i => i.key === key)!.id;
  assert.deepEqual([start.gold, start.items.map(i => i.key).sort()], [0, ['healing-potion', 'training-sword', 'wooden-shield']]);

  for (const key of ['iron-sword', 'steel-sword', 'leather-armor']) await grantItem(database(), mine.characterId, key);
  await assert.rejects(() => grantItem(database(), mine.characterId, 'no-such-item'));
  const full = await load();
  assert.deepEqual((await change(id('iron-sword', full), 'equip')).worn, ['iron-sword', 'wooden-shield']);
  assert.deepEqual((await change(id('leather-armor', full), 'equip')).worn, ['iron-sword', 'leather-armor', 'wooden-shield']);
  assert.deepEqual((await change(id('wooden-shield', full), 'unequip')).worn, ['iron-sword', 'leather-armor']);
  assert.equal((await change(id('iron-sword', full), 'unequip')).status, 400);

  assert.equal((await change(id('steel-sword', full), 'equip', other.cookie)).status, 404);
  assert.equal((await change('not-an-id', 'equip')).status, 404);
  assert.equal((await change(id('steel-sword', full), 'equip', '')).status, 401);
  assert.equal((await change(id('steel-sword', full), 'equip', mine.cookie, 'https://other.example')).status, 403);

  // Racing swaps must leave exactly one weapon in hand.
  const swords = ['training-sword', 'iron-sword', 'steel-sword'].map(key => id(key, full));
  const race = await Promise.all([...swords, ...swords].map(s => change(s, 'equip')));
  assert.ok(race.every(r => r.status === 200));
  const end = await load();
  assert.equal(end.items.filter(i => i.slot === 'weapon' && i.key.endsWith('sword')).length, 1);
  assert.equal(end.items.length, 6);

  // Two accessories at once: free slots fill first, and a chosen slot is swapped.
  for (const key of ['power-ring', 'guard-amulet', 'health-charm', 'iron-helm']) await grantItem(database(), mine.characterId, key);
  const more = await load(), put = (key: string, slot?: string) => change(id(key, more), 'equip', undefined, undefined, slot);
  await put('power-ring'); await put('guard-amulet');
  await put('power-ring'); // already on, so it stays where it is
  assert.equal((await put('health-charm', 'accessory2')).status, 200);
  assert.equal((await put('iron-helm', 'feet')).status, 400);
  assert.equal((await put('iron-helm')).status, 200);
  const slots = Object.fromEntries((await load()).items.filter(i => i.slot).map(i => [i.slot, i.key]));
  assert.deepEqual([slots.accessory1, slots.accessory2, slots.head, slots.feet], ['power-ring', 'health-charm', 'iron-helm', undefined]);

  // The usable slot, saved and then used over the network.
  const last = await load(), potion = id('healing-potion', last);
  assert.equal((await change(potion, 'equip', undefined, undefined, 'weapon')).status, 400);
  const where = async () => (await load()).items.find(i => i.id === potion)!.slot;
  assert.equal(await where(), 'usable', 'new characters start with it on');
  await change(potion, 'unequip'); assert.equal(await where(), null);
  await change(potion, 'equip');
  assert.equal((await load()).items.find(i => i.id === potion)!.slot, 'usable');
  const n = new NetGame(), used: (number | undefined)[] = [];
  n.onEvent = e => { if (e.type === 'use') used.push(e.n); };
  await n.connect(URL, { Cookie: mine.cookie, Origin: CLIENT_ORIGIN }, 'dungeon');
  const loop = setInterval(() => n.update(() => ({ x: 0, y: 0, attack: false, block: false, use: true })), 16);
  for (let t = 0; t < 100 && !used.length; t++) await new Promise(r => setTimeout(r, 50));
  clearInterval(loop); await n.leave();
  assert.deepEqual(used, [0], 'at full health there is nothing to heal'); assert.equal(n.snap!.players[0]!.item, 'healing-potion');
});

// Its own server, because it has to be stopped.
test('loot from a dungeon is saved whole or not at all', async () => {
  const owned = async () => (await database().query("SELECT item_key FROM items WHERE character_id = $1 AND item_key IN ('power-ring', 'iron-boots') AND equipped_slot IS NULL", [accounts[1].characterId])).rows.length;
  const gold = async () => (await database().query('SELECT gold FROM characters WHERE id = $1', [accounts[1].characterId])).rows[0].gold as number;
  const start = await owned(), rich = await gold();
  const found = (key: string, slot: RunItem['slot'] = null): RunItem => ({ id: randomUUID(), key, rarity: 'rare', slot, found: true });
  const worn = async () => Object.fromEntries((await database().query('SELECT id, equipped_slot FROM items WHERE character_id = $1 AND equipped_slot IS NOT NULL', [accounts[1].characterId])).rows.map(r => [r.equipped_slot, r.id]));
  await assert.rejects(() => saveRun(accounts[1].characterId, [found('power-ring'), found('not-an-item')], false, 5)); assert.equal(await owned(), start); assert.equal(await gold(), rich);
  await saveRun(accounts[1].characterId, [found('power-ring'), found('iron-boots')], false, 5); assert.equal(await owned(), start + 2); assert.equal(await gold(), rich + 5);
  const before = await worn(), sword = found('iron-sword', 'weapon');
  assert.ok(before.weapon && before.shield);
  const stranger: RunItem = { id: randomUUID(), key: 'iron-helm', rarity: 'common', slot: 'head' }; // worn, but not theirs
  await assert.rejects(() => saveRun(accounts[1].characterId, [sword, stranger], true)); assert.deepEqual(await worn(), before);
  await saveRun(accounts[1].characterId, [sword, { id: before.shield, key: 'wooden-shield', rarity: 'common', slot: 'shield' }], true);
  assert.deepEqual(await worn(), { weapon: sword.id, shield: before.shield });
  // The rarity a copy was found with is what is saved and loaded, whatever items.ts says about that item.
  const { account } = await (await fetch(`${API}/api/me`, { headers: { Cookie: accounts[1].cookie } })).json() as { account: { character: Character } };
  assert.deepEqual(account.character.items.filter(i => i.slot).map(i => [i.key, i.rarity]).sort(), [['iron-sword', 'rare'], ['wooden-shield', 'common']]);
});
test('stopping the server mid-fight is not saved as a result', { skip: process.platform === 'win32' }, async () => {
  const port = PORT + 100, before = await records(), nets = [new NetGame(), new NetGame()];
  const other = spawn(process.execPath, ['--import', 'tsx', 'src/server/index.ts'], {
    env: { ...process.env, PORT: String(port), CLIENT_ORIGIN }, stdio: ['ignore', 'pipe', 'inherit'],
  });
  const exited = new Promise<void>(resolve => other.once('exit', () => resolve()));
  try {
    await new Promise<void>((resolve, reject) => {
      other.stdout!.on('data', data => { if (String(data).includes('ready')) resolve(); });
      void exited.then(() => reject(new Error('The second server did not start.')));
    });
    for (const [i, n] of nets.entries()) await n.connect(`ws://localhost:${port}`, { Cookie: accounts[i].cookie, Origin: CLIENT_ORIGIN });
    while (nets[0].snap?.phase !== 'count') await new Promise(r => setTimeout(r, 20));
  } finally {
    other.kill('SIGTERM');
    await exited;
  }
  assert.deepEqual(await records(), before);
});

// Last, because it uses up this address's allowance.
test('bad JSON and too many attempts get JSON errors', async () => {
  const bad = await fetch(`${API}/api/auth/login`, {
    method: 'POST', headers: { Origin: CLIENT_ORIGIN, 'Content-Type': 'application/json' }, body: '{bad',
  });
  assert.equal(bad.status, 400);
  assert.deepEqual(await bad.json(), { error: 'The request could not be read.' });
  let response = await login('nobody@example.test', 'wrong');
  for (let i = 0; i < 10 && response.status !== 429; i++) response = await login('nobody@example.test', 'wrong');
  assert.equal(response.status, 429);
  assert.match((await response.json() as { error: string }).error, /Too many attempts/);
});
