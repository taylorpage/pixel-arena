// The main page: your character, their stats, what they wear and what they carry.
import { gearOf, itemKind, loadoutOf, SLOTS, slotsFor, type Character, type Item, type ItemKind, type ItemType, type Slot } from '../shared/items.js';
import { MAX_LEVEL, levelFor, stats, xpForLevel } from '../shared/rules.js';
import { loadCharacter, readCharacter, request } from './account.js';
import { itemIcon, portrait } from './art.js';

const MIN_CELLS = 12, ROW = 6; // the backpack has no limit; it only never looks smaller than this
const SLOT_NAMES: Record<Slot, string> = {
  head: 'Head', chest: 'Chest', hands: 'Hands', feet: 'Feet',
  weapon: 'Weapon', shield: 'Shield', accessory1: 'Accessory', accessory2: 'Accessory',
};
const TYPE_NAMES: Record<ItemType, string> = {
  head: 'Helmet', chest: 'Chest piece', hands: 'Gloves', feet: 'Boots',
  weapon: 'Weapon', shield: 'Shield', accessory: 'Accessory',
};
const STATS = [['Health', 'hp'], ['Attack', 'atk'], ['Defense', 'def']] as const;
const $ = (id: string) => document.getElementById(id) as HTMLElement;

let character: Character;
let selected: string | null = null;
let busy = false;

function el(tag: string, className = '', ...children: (Node | string)[]) {
  const e = document.createElement(tag);
  e.className = className; e.append(...children);
  return e;
}
const statsOf = (items: Item[]) => { const l = loadoutOf({ level: character.level, items }); return stats(l.level, l); };
const bonus = (k: ItemKind) => STATS.filter(([, s]) => k[s]).map(([label, s]) => `+${k[s]} ${label.toLowerCase()}`).join(', ') || 'No bonus';
const nameOf = (item: Item) => itemKind(item.key)?.name ?? 'Unknown item';
const wornIn = (slot: Slot) => character.items.find(i => i.slot === slot);
const setMessage = (text: string) => { $('home-message').textContent = text; };

function itemButton(item: Item, label: string) {
  const b = el('button', 'slot', itemIcon(item.key)) as HTMLButtonElement;
  b.type = 'button'; b.dataset.item = item.id; b.title = label;
  b.setAttribute('aria-label', label);
  b.setAttribute('aria-pressed', String(item.id === selected));
  b.onclick = () => {
    selected = item.id === selected ? null : item.id;
    setMessage(''); render();
    if (selected) $('home-detail').scrollIntoView({ block: 'nearest' }); // on phones it can be off screen
  };
  return b;
}

export function renderHome(c: Character) {
  character = c; selected = null; busy = false;
  setMessage('');
  render();
}

// After the arena or a dungeon: these change the record and XP, and can add items.
// Items already shown stay as they are, because the player may be changing them right now.
export async function refreshHome() {
  const owner = character.id;
  try {
    const updated = await loadCharacter();
    if (character.id !== owner) return; // someone else signed in meanwhile
    if (updated?.id !== owner) throw new Error('Your session has ended. Reload the page and sign in again.');
    const found = updated.items.filter(i => !character.items.some(shown => shown.id === i.id));
    character = { ...updated, items: [...character.items, ...found] };
    render();
  } catch (error) {
    console.error(error);
    if (character.id === owner) setMessage('Could not update your character. Reload the page to see your latest fights and XP.');
  }
}

const count = (n: number, one: string, many: string) => `${n.toLocaleString()} ${n === 1 ? one : many}`;
function record({ wins, losses, draws }: Character) {
  if (!wins && !losses && !draws) return 'No fights yet';
  return [count(wins, 'win', 'wins'), count(losses, 'loss', 'losses'), ...(draws ? [count(draws, 'draw', 'draws')] : [])].join(', ');
}

function render() {
  const c = character, base = stats(c.level), now = statsOf(c.items);
  const focused = (document.activeElement as HTMLElement | null)?.dataset.item;
  $('home-portrait').replaceChildren(portrait(gearOf(c.items)));
  $('home-name').textContent = c.name;
  $('home-level').textContent = `Level ${c.level}`;
  renderXp(character.xp, $('home-xp-bar'), $('home-xp'));
  $('home-gold').textContent = `${c.gold.toLocaleString()} gold`;
  $('home-record').textContent = record(c);
  $('home-stats').replaceChildren(...STATS.map(([label, k]) => {
    const extra = now[k] - base[k];
    return el('div', '', el('dt', '', label), el('dd', '', String(now[k])), el('dd', 'extra', extra ? `+${extra} from gear` : ''));
  }));

  for (const [list, slots] of [['home-armor', SLOTS.slice(0, 4)], ['home-hands', SLOTS.slice(4)]] as const) {
    $(list).replaceChildren(...slots.map(slot => {
      const item = wornIn(slot);
      const cell = item ? itemButton(item, `${SLOT_NAMES[slot]}: ${nameOf(item)}`) : el('span', 'slot');
      return el('li', '', cell, el('span', 'slot-name', SLOT_NAMES[slot], ...(item ? [] : [el('span', 'sr-only', ': empty')])));
    }));
  }

  const bag = c.items.filter(i => !i.slot);
  const cells: HTMLElement[] = bag.map(i => itemButton(i, nameOf(i)));
  while (cells.length < MIN_CELLS || cells.length % ROW) cells.push(el('span', 'slot'));
  $('home-backpack').replaceChildren(...cells);
  $('home-count').textContent = bag.length === 1 ? '1 item' : `${bag.length} items`;
  renderDetail(bag.length);
  if (focused) document.querySelector<HTMLElement>(`[data-item="${focused}"]`)?.focus();
}

// Progress within the current level. XP earned past the last level is kept, but the bar just stays full.
// The dungeon's meter uses this too.
export function renderXp(xp: number, bar: HTMLElement, label: HTMLElement) {
  const level = levelFor(xp), start = xpForLevel(level), max = level >= MAX_LEVEL;
  const need = xpForLevel(level + 1) - start, have = max ? need : xp - start;
  const text = max ? `Highest level reached. ${xp.toLocaleString()} XP in total`
    : `${have.toLocaleString()} of ${need.toLocaleString()} XP to level ${level + 1}`;
  bar.setAttribute('aria-valuemax', String(need));
  bar.setAttribute('aria-valuenow', String(have));
  bar.setAttribute('aria-valuetext', text);
  (bar.firstElementChild as HTMLElement).style.width = `${(have / need) * 100}%`;
  label.textContent = text;
}

// What would change if this item moved to a slot, or to the backpack.
function effect(item: Item, to: Slot | null) {
  const now = statsOf(character.items);
  const items = character.items.map(i => (i === item ? { ...i, slot: to } : to && i.slot === to ? { ...i, slot: null } : i));
  const after = statsOf(items);
  const changes = STATS.filter(([, k]) => now[k] !== after[k]).map(([label, k]) => `${label} ${now[k]} → ${after[k]}`);
  if (item.slot === 'shield' && !to) changes.push('You will not be able to block');
  return changes.length ? changes.join('. ') : 'Your stats stay the same.';
}

function renderDetail(carried: number) {
  const item = character.items.find(i => i.id === selected), kind = item && itemKind(item.key);
  if (!item || !kind) {
    $('home-detail').replaceChildren(el('p', 'note', item ? 'This item is not in the game any more.'
      : carried ? 'Select an item to see what it does.' : 'Your backpack is empty. Open chests in dungeons to find gear.'));
    return;
  }
  const parts: HTMLElement[] = [el('h3', '', kind.name), el('p', 'note', `${TYPE_NAMES[kind.type]}. ${bonus(kind)}.`)];
  const option = (text: string, to: Slot | null) => {
    const b = el('button', '', text) as HTMLButtonElement;
    b.type = 'button'; b.disabled = busy; b.onclick = () => void change(item, to);
    parts.push(el('p', '', effect(item, to)), b);
  };
  if (item.slot === 'weapon') parts.push(el('p', '', 'You always need a weapon. Equip another one to swap it.'));
  else if (item.slot) option('Take off', null);
  else {
    // With both accessory slots full, choose which one to replace.
    const slots = slotsFor(kind.type), free = slots.find(s => !wornIn(s));
    if (free || slots.length === 1) option('Equip', free ?? slots[0]);
    else for (const s of slots) option(`Swap with ${nameOf(wornIn(s)!)}`, s);
  }
  $('home-detail').replaceChildren(...parts);
}

async function change(item: Item, to: Slot | null) {
  if (busy) return;
  const owner = character.id;
  busy = true; setMessage(''); render();
  try {
    const data = await request(`/api/items/${item.id}/${to ? 'equip' : 'unequip'}`, {
      method: 'POST', body: JSON.stringify(to ? { slot: to } : {}),
    }) as { character?: unknown } | null;
    const updated = readCharacter(data?.character ?? null);
    if (!updated) throw new Error('The server did not return a character.');
    if (character.id !== owner) return; // someone else signed in meanwhile
    character = updated;
    setMessage(`${nameOf(item)} ${to ? 'equipped' : 'taken off'}.`);
  } catch (error) {
    if (character.id !== owner) return;
    setMessage(error instanceof Error ? error.message : 'Could not change equipment.');
  }
  busy = false; render();
  document.querySelector<HTMLElement>(`[data-item="${item.id}"]`)?.focus({ preventScroll: true });
}
