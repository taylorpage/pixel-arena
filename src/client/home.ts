// The main page: your character, their stats, what they wear and what they carry.
import { itemKind, loadoutOf, SLOTS, type Character, type Item, type ItemKind } from '../shared/items.js';
import { stats } from '../shared/rules.js';
import { readCharacter, request } from './account.js';
import { itemIcon, portrait } from './art.js';

const MIN_CELLS = 12, ROW = 6; // the backpack has no limit; it only never looks smaller than this
const SLOT_NAMES = { weapon: 'Weapon', shield: 'Shield', armor: 'Armor' };
const EMPTY = { weapon: 'No weapon', shield: 'No shield. You cannot block.', armor: 'No armor' };
const $ = (id: string) => document.getElementById(id) as HTMLElement;

let character: Character;
let selected: string | null = null;
let busy = false;

function el(tag: string, className = '', ...children: (Node | string)[]) {
  const e = document.createElement(tag);
  e.className = className; e.append(...children);
  return e;
}
const statsOf = (c: Character) => { const l = loadoutOf(c); return stats(l.level, l.atk, l.def); };
const bonus = (k: ItemKind) =>
  [k.atk && `+${k.atk} attack`, k.def && `+${k.def} defense`].filter(Boolean).join(', ') || 'No bonus';

function itemButton(item: Item, className: string, ...children: (Node | string)[]) {
  const b = el('button', className, ...children) as HTMLButtonElement;
  b.type = 'button'; b.dataset.item = item.id;
  b.setAttribute('aria-pressed', String(item.id === selected));
  b.onclick = () => { selected = item.id === selected ? null : item.id; setMessage(''); render(); };
  return b;
}
const setMessage = (text: string) => { $('home-message').textContent = text; };

export function renderHome(c: Character) {
  character = c; selected = null; busy = false;
  setMessage('');
  render();
}

function render() {
  const c = character, base = stats(c.level), now = statsOf(c);
  const focused = (document.activeElement as HTMLElement | null)?.dataset.item;
  $('home-portrait').replaceChildren(portrait());
  $('home-name').textContent = c.name;
  $('home-level').textContent = `Level ${c.level}`;
  $('home-xp').textContent = `${c.xp.toLocaleString()} XP`;
  $('home-gold').textContent = `${c.gold.toLocaleString()} gold`;
  $('home-stats').replaceChildren(...([['Health', 'hp'], ['Attack', 'atk'], ['Defense', 'def']] as const).map(([label, k]) => {
    const extra = now[k] - base[k];
    return el('div', '', el('dt', '', label), el('dd', '', String(now[k])), el('dd', 'extra', extra ? `+${extra} from gear` : ''));
  }));

  $('home-gear').replaceChildren(...SLOTS.map(slot => {
    const item = c.items.find(i => i.equipped && itemKind(i.key)?.slot === slot), kind = item && itemKind(item.key);
    if (!item || !kind) return el('li', 'gear', el('span', 'slot'), el('span', '', el('strong', '', SLOT_NAMES[slot]), el('span', 'note', EMPTY[slot])));
    return el('li', '', itemButton(item, 'gear', el('span', 'slot', itemIcon(item.key)),
      el('span', '', el('strong', '', kind.name), el('span', 'note', bonus(kind)))));
  }));

  const bag = c.items.filter(i => !i.equipped);
  const cells: HTMLElement[] = bag.map(i => {
    const b = itemButton(i, 'slot', itemIcon(i.key));
    b.setAttribute('aria-label', itemKind(i.key)?.name ?? 'Unknown item');
    return b;
  });
  while (cells.length < MIN_CELLS || cells.length % ROW) cells.push(el('span', 'slot'));
  $('home-backpack').replaceChildren(...cells);
  $('home-count').textContent = bag.length === 1 ? '1 item' : `${bag.length} items`;
  renderDetail(bag.length);
  if (focused) document.querySelector<HTMLElement>(`[data-item="${focused}"]`)?.focus();
}

function renderDetail(carried: number) {
  const item = character.items.find(i => i.id === selected), kind = item && itemKind(item.key);
  if (!item || !kind) {
    $('home-detail').replaceChildren(el('p', 'note', item ? 'This item is not in the game any more.'
      : carried ? 'Select an item to see what it does.' : 'Your backpack is empty. Loot will come from dungeons, which are not open yet.'));
    return;
  }
  const parts: HTMLElement[] = [el('h3', '', kind.name), el('p', 'note', `${SLOT_NAMES[kind.slot]}. ${bonus(kind)}.`)];
  // What would change: put this item on (taking off what is in its slot), or take it off.
  const after = statsOf({ ...character, items: character.items.map(i =>
    i === item ? { ...i, equipped: !item.equipped } : !item.equipped && itemKind(i.key)?.slot === kind.slot ? { ...i, equipped: false } : i) });
  const now = statsOf(character);
  if (item.equipped && kind.slot === 'weapon') parts.push(el('p', '', 'You always need a weapon. Equip another one to swap it.'));
  else {
    const changes = ([['Attack', 'atk'], ['Defense', 'def']] as const).filter(([, k]) => now[k] !== after[k]).map(([label, k]) => `${label} ${now[k]} → ${after[k]}`);
    if (item.equipped && kind.slot === 'shield') changes.push('You will not be able to block');
    parts.push(el('p', '', changes.length ? changes.join('. ') : 'Your stats stay the same.'));
    const b = el('button', '', item.equipped ? 'Take off' : 'Equip') as HTMLButtonElement;
    b.type = 'button'; b.disabled = busy; b.onclick = () => void change(item);
    parts.push(b);
  }
  $('home-detail').replaceChildren(...parts);
}

async function change(item: Item) {
  if (busy) return;
  const owner = character.id;
  busy = true; setMessage(''); render();
  try {
    const data = await request(`/api/items/${item.id}/${item.equipped ? 'unequip' : 'equip'}`, { method: 'POST' }) as { character?: unknown } | null;
    const updated = readCharacter(data?.character ?? null);
    if (!updated) throw new Error('The server did not return a character.');
    if (character.id !== owner) return; // someone else signed in meanwhile
    character = updated;
    setMessage(`${itemKind(item.key)?.name} ${item.equipped ? 'taken off' : 'equipped'}.`);
  } catch (error) {
    if (character.id === owner) setMessage(error instanceof Error ? error.message : 'Could not change equipment.');
  }
  busy = false; render();
  document.querySelector<HTMLElement>(`[data-item="${item.id}"]`)?.focus();
}
