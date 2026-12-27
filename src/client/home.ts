// The main page: your character, their stats and what they carry.
import { stats } from '../shared/rules.js';
import type { Character } from './account.js';
import { portrait, shieldIcon, swordIcon } from './art.js';

const BACKPACK_SLOTS = 12;
const $ = (id: string) => document.getElementById(id) as HTMLElement;

function el(tag: string, className: string, ...children: (Node | string)[]) {
  const e = document.createElement(tag);
  e.className = className; e.append(...children);
  return e;
}

function gear(icon: HTMLCanvasElement | null, name: string, text: string) {
  const slot = el('span', 'slot', ...(icon ? [icon] : []));
  return el('li', 'gear', slot, el('div', '', el('strong', '', name), el('p', 'note', text)));
}

export function renderHome(c: Character) {
  const s = stats(c.level);
  $('home-portrait').replaceChildren(portrait());
  $('home-name').textContent = c.name;
  $('home-level').textContent = `Level ${c.level}`;
  $('home-stats').replaceChildren(...([['Health', s.hp], ['Attack', s.atk], ['Defense', s.def]] as const)
    .map(([label, value]) => el('div', '', el('dt', '', label), el('dd', '', String(value)))));
  $('home-gear').replaceChildren(
    gear(swordIcon(), 'Sword', 'Attack with J or Space.'),
    c.shield
      ? gear(shieldIcon(), 'Shield', 'Hold K or Shift to block hits from the front.')
      : gear(null, 'No shield', 'You cannot block without one.'),
  );
  // Nothing can be looted yet. Once items are saved, fill these slots from the server.
  $('home-backpack').replaceChildren(...Array.from({ length: BACKPACK_SLOTS }, () => el('span', 'slot')));
}
