// The main page: your character, their record and XP, and their gear.
import type { Character, Item, Slot } from '../shared/items.js';
import { MAX_LEVEL, levelFor, xpForLevel } from '../shared/rules.js';
import { loadCharacter, readCharacter, request } from './account.js';
import { GearView, itemName } from './gear.js';

const $ = (id: string) => document.getElementById(id) as HTMLElement;
const gear = new GearView('home', 'Your backpack is empty. Open chests in dungeons to find gear.', (item, to) => void change(item, to));
let character: Character;

export function renderHome(c: Character) {
  character = c;
  gear.clear();
  render();
}

// After the arena or a dungeon: these change the record, XP, items and what is worn.
// left: settles when the server has let go. Gear cannot be changed until the new state is here.
export async function refreshHome(left?: Promise<unknown>) {
  const owner = character.id;
  gear.busy = true; render();
  try {
    await Promise.race([left, new Promise(done => setTimeout(done, 5000))]); // a dead connection may never answer
    const updated = await loadCharacter();
    if (character.id !== owner) return; // someone else signed in meanwhile
    if (updated?.id !== owner) throw new Error('Your session has ended. Reload the page and sign in again.');
    character = updated;
  } catch (error) {
    console.error(error);
    if (character.id !== owner) return;
    gear.say('Could not update your character. Reload the page to see your latest fights, XP and gear.');
  }
  gear.busy = false; render();
}

const count = (n: number, one: string, many: string) => `${n.toLocaleString()} ${n === 1 ? one : many}`;
function record({ wins, losses, draws }: Character) {
  if (!wins && !losses && !draws) return 'No fights yet';
  return [count(wins, 'win', 'wins'), count(losses, 'loss', 'losses'), ...(draws ? [count(draws, 'draw', 'draws')] : [])].join(', ');
}

function render() {
  $('home-name').textContent = character.name;
  renderXp(character.xp, $('home-xp-bar'), $('home-xp'));
  $('home-gold').textContent = `${character.gold.toLocaleString()} gold`;
  $('home-record').textContent = record(character);
  gear.show(character);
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

async function change(item: Item, to: Slot | null) {
  const owner = character.id;
  gear.busy = true; gear.say(''); gear.render();
  try {
    const data = await request(`/api/items/${item.id}/${to ? 'equip' : 'unequip'}`, {
      method: 'POST', body: JSON.stringify(to ? { slot: to } : {}),
    }) as { character?: unknown } | null;
    const updated = readCharacter(data?.character ?? null);
    if (!updated) throw new Error('The server did not return a character.');
    if (character.id !== owner) return; // someone else signed in meanwhile
    character = updated;
    gear.say(`${itemName(item.key)} ${to ? 'equipped' : 'taken off'}.`);
  } catch (error) {
    if (character.id !== owner) return;
    gear.say(error instanceof Error ? error.message : 'Could not change equipment.');
  }
  gear.busy = false; render();
  gear.focus(item.id);
}
