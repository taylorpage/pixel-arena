import { RARITIES, SLOTS, type Character, type Item } from '../shared/items.js';

type Account = { email: string; character: Character | null };

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const API = import.meta.env.VITE_API ?? `${location.protocol}//${location.hostname}:2567`;
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isItem = (value: unknown): value is Item =>
  isRecord(value) && typeof value.id === 'string' && typeof value.key === 'string' &&
  (RARITIES as readonly unknown[]).includes(value.rarity) &&
  (value.slot === null || (SLOTS as readonly unknown[]).includes(value.slot));

export function readCharacter(value: unknown): Character | null {
  if (value === null) return null;
  if (!isRecord(value) || typeof value.id !== 'string' || typeof value.name !== 'string' ||
      typeof value.level !== 'number' || typeof value.xp !== 'number' || typeof value.gold !== 'number' ||
      typeof value.wins !== 'number' || typeof value.losses !== 'number' || typeof value.draws !== 'number' ||
      !Array.isArray(value.items) || !value.items.every(isItem)) {
    throw new Error('The server returned an invalid character.');
  }
  return {
    id: value.id, name: value.name, level: value.level, xp: value.xp, gold: value.gold, items: value.items,
    wins: value.wins, losses: value.losses, draws: value.draws,
  };
}

function readAccount(value: unknown): Account | null {
  if (!isRecord(value) || value.account === null) return null;
  if (!isRecord(value.account) || typeof value.account.email !== 'string') {
    throw new Error('The server returned an invalid account.');
  }
  return { email: value.account.email, character: readCharacter(value.account.character) };
}

export async function request(path: string, options: RequestInit = {}) {
  const response = await fetch(`${API}${path}`, {
    ...options,
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...options.headers },
  }).catch(error => {
    console.error(error); // browsers only say something like "NetworkError"
    throw new Error('Could not reach the game server. Check your connection and try again.');
  });
  const data: unknown = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) {
    const message = isRecord(data) && typeof data.error === 'string'
      ? data.error
      : `Request failed (${response.status}).`;
    throw new Error(message);
  }
  return data;
}

export const loadCharacter = async () => readAccount(await request('/api/me'))?.character ?? null;

export function setStage(stage: 'auth' | 'character' | 'home' | 'game') {
  $('auth-page').hidden = stage !== 'auth';
  $('character-page').hidden = stage !== 'character';
  $('home-page').hidden = stage !== 'home';
  $('game-page').hidden = stage !== 'game';
  $('account-bar').hidden = stage === 'auth'; // so a new account without a character can still sign out
}

function setFeedback(id: string, message: string) {
  $(id).textContent = message;
}

export function setupAccountUi(
  onCharacter: (character: Character) => void,
  onSignOut: () => void,
) {
  const authForm = $('auth-form') as HTMLFormElement;
  const characterForm = $('character-form') as HTMLFormElement;
  const authSubmit = $('auth-submit') as HTMLButtonElement;
  const characterSubmit = $('character-submit') as HTMLButtonElement;
  let mode: 'register' | 'login' = 'register';
  let account: Account | null = null;

  const enterHome = (saved: Account) => {
    $('account-email').textContent = saved.email;
    setFeedback('account-feedback', '');
    if (!saved.character) {
      setStage('character');
      return;
    }
    onCharacter(saved.character);
    setStage('home');
  };

  $('auth-switch').addEventListener('click', () => {
    mode = mode === 'register' ? 'login' : 'register';
    $('auth-heading').textContent = mode === 'register' ? 'Create your account' : 'Sign in';
    $('auth-note').textContent = mode === 'register'
      ? 'Sign up to save your character. Your password needs at least 12 characters.'
      : 'Welcome back. Sign in to play your character.';
    authSubmit.textContent = mode === 'register' ? 'Create account' : 'Sign in';
    $('password').setAttribute('autocomplete', mode === 'register' ? 'new-password' : 'current-password');
    $('auth-switch').textContent = mode === 'register'
      ? 'Already have an account? Sign in'
      : 'Need an account? Create one';
    setFeedback('auth-feedback', '');
  });

  authForm.addEventListener('submit', async event => {
    event.preventDefault();
    authSubmit.disabled = true;
    setFeedback('auth-feedback', '');
    try {
      const data = await request(`/api/auth/${mode}`, {
        method: 'POST',
        body: JSON.stringify({
          email: ($('email') as HTMLInputElement).value,
          password: ($('password') as HTMLInputElement).value,
        }),
      });
      account = readAccount(data);
      if (!account) throw new Error('The server did not return an account.');
      ($('password') as HTMLInputElement).value = '';
      enterHome(account);
    } catch (error) {
      setFeedback('auth-feedback', error instanceof Error ? error.message : 'Could not sign in.');
    } finally {
      authSubmit.disabled = false;
    }
  });

  characterForm.addEventListener('submit', async event => {
    event.preventDefault();
    characterSubmit.disabled = true;
    setFeedback('character-feedback', '');
    try {
      const data = await request('/api/characters', {
        method: 'POST',
        body: JSON.stringify({
          name: ($('character-name') as HTMLInputElement).value,
          shield: ($('character-shield') as HTMLInputElement).checked,
        }),
      });
      if (!isRecord(data)) throw new Error('The server did not return a character.');
      const character = readCharacter(data.character);
      if (!character || !account) throw new Error('The server did not return a character.');
      account = { ...account, character };
      enterHome(account);
    } catch (error) {
      setFeedback('character-feedback', error instanceof Error ? error.message : 'Could not create character.');
    } finally {
      characterSubmit.disabled = false;
    }
  });

  $('signout').addEventListener('click', async () => {
    try {
      await request('/api/auth/logout', { method: 'POST' });
      account = null;
      setStage('auth');
      onSignOut();
    } catch (error) {
      setFeedback('account-feedback', error instanceof Error ? error.message : 'Could not sign out.');
    }
  });

  void request('/api/me')
    .then(data => {
      account = readAccount(data);
      if (account) enterHome(account);
    })
    .catch(error => {
      setFeedback('auth-feedback', error instanceof Error ? error.message : 'Could not load your account.');
    });
}
