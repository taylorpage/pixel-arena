import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import type { Application, NextFunction, Request, Response } from 'express';
import express from 'express';
import cors from 'cors';
import { rateLimit } from 'express-rate-limit';
import type { Pool, PoolClient } from 'pg';
import { createCharacter, ItemError, loadCharacter, setEquipped } from './characters.js';
import { database, type AccountSession } from './database.js';

const COOKIE_NAME = 'pixel_arena_session';
const SESSION_SECONDS = 60 * 60 * 24 * 7;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN ?? 'http://localhost:5173';
const SCRYPT_N = 32_768;
const SCRYPT_R = 8;
const SCRYPT_P = 3; // OWASP's minimum for this N and r
const SCRYPT_LENGTH = 64;
const SCRYPT_MAXMEM = 64 * 1024 * 1024;
const DUMMY_HASH = `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${Buffer.alloc(16, 1).toString('base64url')}$${Buffer.alloc(SCRYPT_LENGTH).toString('base64url')}`;

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many attempts. Please wait a few minutes and try again.' },
});

function derivePassword(password: string, salt: Buffer, N = SCRYPT_N, r = SCRYPT_R, p = SCRYPT_P) {
  return new Promise<Buffer>((resolve, reject) => {
    scryptCallback(password, salt, SCRYPT_LENGTH, {
      N, r, p, maxmem: SCRYPT_MAXMEM,
    }, (error, key) => error ? reject(error) : resolve(key));
  });
}

async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const key = await derivePassword(password, salt);
  return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt.toString('base64url')}$${key.toString('base64url')}`;
}

async function verifyPassword(password: string, encoded: string) {
  const [algorithm, n, r, p, saltText, keyText, extra] = encoded.split('$');
  if (algorithm !== 'scrypt' || !saltText || !keyText || extra !== undefined) {
    throw new Error('Stored password hash has an unsupported format.');
  }
  const salt = Buffer.from(saltText, 'base64url');
  const expected = Buffer.from(keyText, 'base64url');
  if (salt.length !== 16 || expected.length !== SCRYPT_LENGTH) {
    throw new Error('Stored password hash has an invalid length.');
  }
  // Use the cost stored with the hash, so raising the constants never locks out existing accounts.
  const actual = await derivePassword(password, salt, Number(n), Number(r), Number(p));
  return timingSafeEqual(actual, expected);
}

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

async function createSession(db: Pool | PoolClient, accountId: string) {
  const token = randomBytes(32).toString('base64url');
  await db.query('DELETE FROM sessions WHERE expires_at <= now()');
  await db.query(
    'INSERT INTO sessions (token_hash, account_id, expires_at) VALUES ($1, $2, now() + $3 * interval \'1 second\')',
    [hashToken(token), accountId, SESSION_SECONDS],
  );
  return token;
}

export function sessionTokenFromCookie(cookieHeader: string | null | undefined) {
  const token = cookieHeader?.split(';')
    .map(part => part.trim())
    .find(part => part.startsWith(`${COOKIE_NAME}=`))
    ?.slice(COOKIE_NAME.length + 1);
  return token && /^[A-Za-z0-9_-]{43}$/.test(token) ? token : null;
}

export function isAllowedClientOrigin(origin: string | null) {
  return origin === CLIENT_ORIGIN;
}

export async function accountFromCookie(cookieHeader: string | null | undefined): Promise<AccountSession | null> {
  const token = sessionTokenFromCookie(cookieHeader);
  if (!token) return null;
  const result = await database().query<{ id: string; email: string }>(`
    SELECT a.id, a.email FROM sessions s JOIN accounts a ON a.id = s.account_id
    WHERE s.token_hash = $1 AND s.expires_at > now()
  `, [hashToken(token)]);
  const row = result.rows[0];
  return row ? { ...row, character: await loadCharacter(row.id) } : null;
}

function setSessionCookie(res: Response, token: string) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_SECONDS}${secure}`);
}

function clearSessionCookie(res: Response) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`);
}

function bodyRecord(req: Request): Record<string, unknown> | null {
  return typeof req.body === 'object' && req.body !== null && !Array.isArray(req.body)
    ? req.body as Record<string, unknown>
    : null;
}

function normalizeEmail(value: unknown) {
  if (typeof value !== 'string') return null;
  const email = value.trim().toLowerCase();
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}

function validPassword(value: unknown): value is string {
  return typeof value === 'string' && value.length >= 12 && value.length <= 128;
}

function validCharacterName(value: unknown): value is string {
  return typeof value === 'string' &&
    value.trim() === value &&
    /^[A-Za-z0-9][A-Za-z0-9 _-]{2,15}$/.test(value);
}

function publicAccount(account: AccountSession) {
  return { email: account.email, character: account.character };
}

function requireBrowserOrigin(req: Request, res: Response) {
  if (req.get('origin') === CLIENT_ORIGIN) return true;
  res.status(403).json({ error: 'Request origin is not allowed.' });
  return false;
}

function isUniqueViolation(error: unknown): error is { code: string } {
  return typeof error === 'object' && error !== null &&
    'code' in error && error.code === '23505';
}

function reportServerError(res: Response, message: string, error: unknown) {
  console.error(message, error);
  res.status(500).json({ error: 'Something went wrong. Please try again.' });
}

export function configureAuthRoutes(app: Application) {
  // Behind a reverse proxy every player shares its address, and so one rate limit, unless this is set.
  const proxies = Number(process.env.TRUST_PROXY_HOPS) || 0;
  if (proxies > 0) app.set('trust proxy', proxies);
  app.use(cors({ origin: CLIENT_ORIGIN, credentials: true }));
  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  app.use('/api', express.json({ limit: '8kb' }));

  app.get('/api/me', async (req, res) => {
    try {
      const account = await accountFromCookie(req.headers.cookie);
      res.json({ account: account ? publicAccount(account) : null });
    } catch (error) {
      reportServerError(res, 'Could not load account session.', error);
    }
  });

  app.post('/api/auth/register', authLimiter, async (req, res) => {
    if (!requireBrowserOrigin(req, res)) return;
    const body = bodyRecord(req);
    const email = normalizeEmail(body?.email);
    const password = body?.password;
    if (!email || !validPassword(password)) {
      res.status(400).json({ error: 'Enter a valid email and a password of 12 to 128 characters.' });
      return;
    }

    let client;
    try {
      const passwordHash = await hashPassword(password); // slow, so do it before taking a connection
      client = await database().connect();
      await client.query('BEGIN');
      const inserted = await client.query<{ id: string; email: string }>(
        'INSERT INTO accounts (email, password_hash) VALUES ($1, $2) RETURNING id, email',
        [email, passwordHash],
      );
      const token = await createSession(client, inserted.rows[0].id);
      await client.query('COMMIT');
      setSessionCookie(res, token);
      res.status(201).json({ account: { email: inserted.rows[0].email, character: null } });
    } catch (error) {
      if (client) {
        try {
          await client.query('ROLLBACK');
        } catch (rollbackError) {
          console.error('Could not roll back account creation.', rollbackError);
        }
      }
      if (isUniqueViolation(error)) {
        res.status(409).json({ error: 'An account with that email already exists.' });
      } else {
        reportServerError(res, 'Could not create account.', error);
      }
    } finally {
      client?.release();
    }
  });

  app.post('/api/auth/login', authLimiter, async (req, res) => {
    if (!requireBrowserOrigin(req, res)) return;
    const body = bodyRecord(req);
    const email = normalizeEmail(body?.email);
    const password = body?.password;
    if (!email || typeof password !== 'string' || password.length > 128) {
      res.status(400).json({ error: 'Enter a valid email and password.' });
      return;
    }
    try {
      const result = await database().query<{ id: string; password_hash: string }>(
        'SELECT id, password_hash FROM accounts WHERE email = $1',
        [email],
      );
      const account = result.rows[0];
      const matches = await verifyPassword(password, account?.password_hash ?? DUMMY_HASH);
      if (!account || !matches) {
        res.status(401).json({ error: 'Email or password is incorrect.' });
        return;
      }
      const token = await createSession(database(), account.id);
      const current = await accountFromCookie(`${COOKIE_NAME}=${token}`);
      if (!current) throw new Error('New account session could not be loaded.');
      setSessionCookie(res, token);
      res.json({ account: publicAccount(current) });
    } catch (error) {
      reportServerError(res, 'Could not sign in.', error);
    }
  });

  app.post('/api/auth/logout', async (req, res) => {
    if (!requireBrowserOrigin(req, res)) return;
    try {
      const token = sessionTokenFromCookie(req.headers.cookie);
      if (token) await database().query('DELETE FROM sessions WHERE token_hash = $1', [hashToken(token)]);
      clearSessionCookie(res);
      res.status(204).end();
    } catch (error) {
      reportServerError(res, 'Could not sign out.', error);
    }
  });

  app.post('/api/characters', async (req, res) => {
    if (!requireBrowserOrigin(req, res)) return;
    try {
      const account = await accountFromCookie(req.headers.cookie);
      if (!account) {
        res.status(401).json({ error: 'Sign in to create a character.' });
        return;
      }
      const body = bodyRecord(req);
      if (!validCharacterName(body?.name) || typeof body?.shield !== 'boolean') {
        res.status(400).json({ error: 'Enter a 3 to 16 character name and choose whether to equip a shield.' });
        return;
      }
      res.status(201).json({ character: await createCharacter(account.id, body.name, body.shield) });
    } catch (error) {
      if (isUniqueViolation(error)) {
        res.status(409).json({ error: 'That character name is taken, or this account already has a character.' });
      } else {
        reportServerError(res, 'Could not create character.', error);
      }
    }
  });

  app.post('/api/items/:id/:action', async (req, res, next) => {
    const { id, action } = req.params;
    if (action !== 'equip' && action !== 'unequip') { next(); return; }
    if (!requireBrowserOrigin(req, res)) return;
    try {
      const account = await accountFromCookie(req.headers.cookie);
      if (!account) {
        res.status(401).json({ error: 'Your session has ended. Reload the page and sign in again.' });
        return;
      }
      if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) throw new ItemError(404, 'You do not have that item.');
      res.json({ character: await setEquipped(account.id, id, action === 'equip', bodyRecord(req)?.slot) });
    } catch (error) {
      if (error instanceof ItemError) res.status(error.status).json({ error: error.message });
      else reportServerError(res, 'Could not change equipment.', error);
    }
  });

  // Express would answer with an HTML page, which includes a stack trace outside production.
  app.use('/api', (error: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) { next(error); return; }
    const status = typeof error === 'object' && error !== null && 'status' in error ? Number(error.status) : 500;
    if (status >= 400 && status < 500) res.status(status).json({ error: 'The request could not be read.' });
    else reportServerError(res, 'Unhandled API error.', error);
  });
}
