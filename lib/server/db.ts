import 'server-only';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { Pool, RowDataPacket, ResultSetHeader } from 'mysql2/promise';

/*
 * Where accounts and synced data live. On Hostinger that's the site's MySQL database
 * (DATABASE_URL, set by the hosting panel). On a developer's machine without one, a JSON file
 * under .data/ stands in, so the whole flow can be tried locally.
 */

export type User = { id: number; email: string; name: string; picture: string };
/** t: when the change was made on its device; st: when the server got it (what `since` compares) */
export type Item = { k: string; v: string; t: number; st?: number };
export type Reminder = { id: string; at: number; text: string };
export type PushSub = { endpoint: string; sub: string };

export type Login = { id: number; pass: string | null; recovery: string | null };
/** a phone app's sign-in: only the token's hash is stored; ver is the account's session version when it was made */
export type AppToken = { user: number; ver: number };

interface Store {
  upsertUser(sub: string, email: string, name: string, picture: string): Promise<number>;
  /** a new email-and-password account; null if the email already has one */
  createLocalUser(email: string, name: string, pass: string, recovery: string): Promise<number | null>;
  findByEmail(email: string): Promise<Login | null>;
  setPassword(id: number, pass: string, recovery: string): Promise<void>;
  getUser(id: number): Promise<User | null>;
  /** goes up whenever the way into an account changes; older sessions stop working. null = no such user */
  sessionVersion(id: number): Promise<number | null>;
  getItems(user: number, since: number): Promise<Item[]>;
  putItems(user: number, items: Item[]): Promise<void>;
  saveSub(user: number, endpoint: string, sub: string): Promise<void>;
  /** only the owner's own subscription; null user = the server dropping one the browser gave up */
  deleteSub(endpoint: string, user: number | null): Promise<void>;
  getItem(user: number, k: string): Promise<Item | null>;
  /** replaces the device-made reminders; snoozes (ids starting snz:) are kept */
  setReminders(user: number, list: Reminder[]): Promise<void>;
  /** one extra reminder, e.g. a snooze from a notification */
  addReminder(user: number, r: Reminder): Promise<void>;
  /** reminders due between `from` and `to` that haven't gone out, with the user's devices */
  due(from: number, to: number): Promise<{ user: number; r: Reminder; subs: PushSub[] }[]>;
  markSent(user: number, ids: string[]): Promise<void>;
  deleteUser(user: number): Promise<void>;
  /** uses one of the day's coach questions: how many are left after it, or null when none were left */
  takeCoach(user: number, day: string, limit: number): Promise<number | null>;
  /** hands one back when the coach service failed; at most a few a day, so failures can't become free questions */
  giveBackCoach(user: number, day: string): Promise<void>;
  coachUsed(user: number, day: string): Promise<number>;
  /** a new phone-app token (by its hash); a person keeps at most 20, the oldest go first */
  addAppToken(user: number, hash: string, ver: number, label: string): Promise<void>;
  appToken(hash: string): Promise<AppToken | null>;
  /** signs one phone out */
  deleteAppToken(hash: string): Promise<void>;
}

/* ---------- MySQL ---------- */

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY, google_sub VARCHAR(64) NULL UNIQUE, email VARCHAR(190) NOT NULL UNIQUE,
    name VARCHAR(255) NOT NULL DEFAULT '', picture VARCHAR(500) NOT NULL DEFAULT '', pass VARCHAR(255) NULL, recovery VARCHAR(255) NULL, ver INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  ) CHARACTER SET utf8mb4`,
  `CREATE TABLE IF NOT EXISTS items (
    user_id INT NOT NULL, k VARCHAR(80) NOT NULL, v MEDIUMTEXT NOT NULL, t BIGINT NOT NULL, st BIGINT NOT NULL,
    PRIMARY KEY (user_id, k), INDEX (user_id, st)
  ) CHARACTER SET utf8mb4`,
  `CREATE TABLE IF NOT EXISTS push_subs (
    endpoint VARCHAR(512) NOT NULL PRIMARY KEY, user_id INT NOT NULL, sub TEXT NOT NULL, INDEX (user_id)
  ) CHARACTER SET utf8mb4`,
  `CREATE TABLE IF NOT EXISTS coach_usage (
    user_id INT NOT NULL, day CHAR(10) NOT NULL, n INT NOT NULL DEFAULT 0, back INT NOT NULL DEFAULT 0, PRIMARY KEY (user_id, day)
  )`,
  `CREATE TABLE IF NOT EXISTS reminders (
    user_id INT NOT NULL, id VARCHAR(64) NOT NULL, at BIGINT NOT NULL, text VARCHAR(200) NOT NULL, sent TINYINT NOT NULL DEFAULT 0,
    PRIMARY KEY (user_id, id), INDEX (at)
  ) CHARACTER SET utf8mb4`,
  `CREATE TABLE IF NOT EXISTS app_tokens (
    hash CHAR(43) NOT NULL PRIMARY KEY, user_id INT NOT NULL, ver INT NOT NULL, label VARCHAR(80) NOT NULL DEFAULT '',
    created_at TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP(3), INDEX (user_id)
  ) CHARACTER SET utf8mb4`,
];

function mysqlStore(url: string): Store {
  let pool: Promise<Pool> | null = null;
  const get = () =>
    (pool ??= (async () => {
      const { createPool } = await import('mysql2/promise');
      const u = new URL(url);
      // localhost can resolve to IPv6, which the database user may not be allowed on
      const p = createPool({
        host: u.hostname === 'localhost' ? '127.0.0.1' : u.hostname,
        port: Number(u.port) || 3306,
        user: decodeURIComponent(u.username),
        password: decodeURIComponent(u.password),
        database: u.pathname.slice(1),
        connectionLimit: 4,
        charset: 'utf8mb4',
      });
      for (const s of SCHEMA) await p.query(s);
      return p;
    })().catch(e => { pool = null; throw e; }));

  const rows = async <T,>(sql: string, args: unknown[] = []) => (await (await get()).query<RowDataPacket[]>(sql, args))[0] as T[];
  const run = async (sql: string, args: unknown[] = []) => (await (await get()).query<ResultSetHeader>(sql, args))[0];

  return {
    async upsertUser(sub, email, name, picture) {
      // Google has verified this email, so it takes over a password account made with it; that password
      // stops working, in case someone else registered the address before its owner came along
      const byEmail = (await rows<{ id: number }>('SELECT id FROM users WHERE email=? AND google_sub IS NULL', [email]))[0];
      if (byEmail) {
        // the email wasn't proven when that account was made, so whatever it stored is dropped and its sessions end
        // in one transaction, sessions are ended first (the row stays locked), then the data goes
        const c = await (await get()).getConnection();
        try {
          await c.beginTransaction();
          await c.query('SELECT id FROM users WHERE id=? FOR UPDATE', [byEmail.id]);
          await c.query('UPDATE users SET google_sub=?, picture=?, pass=NULL, recovery=NULL, ver=ver+1 WHERE id=?', [sub, picture, byEmail.id]);
          for (const t of ['items', 'push_subs', 'reminders', 'app_tokens']) await c.query(`DELETE FROM ${t} WHERE user_id=?`, [byEmail.id]);
          await c.commit();
        } catch (e) {
          await c.rollback().catch(() => {});
          throw e;
        } finally {
          c.release();
        }
        return byEmail.id;
      }
      await run('INSERT INTO users (google_sub, email, name, picture) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE email=VALUES(email), name=VALUES(name), picture=VALUES(picture)', [sub, email, name, picture]);
      return (await rows<{ id: number }>('SELECT id FROM users WHERE google_sub=?', [sub]))[0].id;
    },
    async createLocalUser(email, name, pass, recovery) {
      try {
        const r = await run('INSERT INTO users (email, name, pass, recovery) VALUES (?,?,?,?)', [email, name, pass, recovery]);
        return r.insertId;
      } catch (e) {
        if ((e as { code?: string }).code === 'ER_DUP_ENTRY') return null;
        throw e;
      }
    },
    async findByEmail(email) {
      return (await rows<Login>('SELECT id, pass, recovery FROM users WHERE email=?', [email]))[0] ?? null;
    },
    async setPassword(id, pass, recovery) { await run('UPDATE users SET pass=?, recovery=?, ver=ver+1 WHERE id=?', [pass, recovery, id]); },
    async sessionVersion(id) { const r = (await rows<{ ver: number }>('SELECT ver FROM users WHERE id=?', [id]))[0]; return r ? Number(r.ver) : null; },
    async getUser(id) {
      return (await rows<User>('SELECT id, email, name, picture FROM users WHERE id=?', [id]))[0] ?? null;
    },
    async getItems(user, since) {
      return (await rows<Item>('SELECT k, v, t, st FROM items WHERE user_id=? AND st>?', [user, since])).map(i => ({ ...i, t: Number(i.t), st: Number(i.st) }));
    },
    async putItems(user, items) {
      const st = Date.now();
      for (const i of items)
        // last write wins, by the time the change was made on its device. MySQL applies these left to
        // right, so st and v are decided before t is moved on.
        await run('INSERT INTO items (user_id, k, v, t, st) VALUES (?,?,?,?,?) ON DUPLICATE KEY UPDATE st=IF(VALUES(t)>t, VALUES(st), st), v=IF(VALUES(t)>t, VALUES(v), v), t=GREATEST(t, VALUES(t))', [user, i.k, i.v, i.t, st]);
    },
    async saveSub(user, endpoint, sub) {
      // an endpoint already saved for someone else stays theirs (devices unsubscribe on sign-out, so a new user gets a new endpoint)
      await run('INSERT INTO push_subs (endpoint, user_id, sub) VALUES (?,?,?) ON DUPLICATE KEY UPDATE sub=IF(user_id=VALUES(user_id), VALUES(sub), sub)', [endpoint, user, sub]);
    },
    async deleteSub(endpoint, user) {
      if (user == null) await run('DELETE FROM push_subs WHERE endpoint=?', [endpoint]);
      else await run('DELETE FROM push_subs WHERE endpoint=? AND user_id=?', [endpoint, user]);
    },
    async getItem(user, k) {
      const [i] = await rows<Item>('SELECT k, v, t, st FROM items WHERE user_id=? AND k=?', [user, k]);
      return i ? { ...i, t: Number(i.t), st: Number(i.st) } : null;
    },
    async addReminder(user, r) {
      // at most 20 snoozes kept per person: the oldest go first
      const old = await rows<{ id: string }>("SELECT id FROM reminders WHERE user_id=? AND id LIKE 'snz:%' AND id<>? ORDER BY at DESC LIMIT 1000 OFFSET 19", [user, r.id]);
      for (const o of old) await run('DELETE FROM reminders WHERE user_id=? AND id=?', [user, o.id]);
      await run('INSERT INTO reminders (user_id, id, at, text, sent) VALUES (?,?,?,?,0) ON DUPLICATE KEY UPDATE at=VALUES(at), text=VALUES(text), sent=0', [user, r.id, r.at, r.text.slice(0, 200)]);
    },
    async setReminders(user, list) {
      const sent = new Set((await rows<{ id: string }>('SELECT id FROM reminders WHERE user_id=? AND sent=1', [user])).map(r => r.id));
      await run("DELETE FROM reminders WHERE user_id=? AND (id NOT LIKE 'snz:%' OR at<?)", [user, Date.now() - 86400_000]);
      for (const r of list) await run('INSERT INTO reminders (user_id, id, at, text, sent) VALUES (?,?,?,?,?)', [user, r.id, r.at, r.text.slice(0, 200), sent.has(r.id) ? 1 : 0]);
    },
    async due(from, to) {
      const list = await rows<{ user_id: number; id: string; at: number; text: string }>('SELECT user_id, id, at, text FROM reminders WHERE sent=0 AND at>? AND at<=?', [from, to]);
      if (!list.length) return [];
      const users = [...new Set(list.map(r => r.user_id))];
      const subs = await rows<{ user_id: number; endpoint: string; sub: string }>(`SELECT user_id, endpoint, sub FROM push_subs WHERE user_id IN (${users.map(() => '?').join(',')})`, users);
      return list.map(r => ({ user: r.user_id, r: { id: r.id, at: Number(r.at), text: r.text }, subs: subs.filter(s => s.user_id === r.user_id) }));
    },
    async markSent(user, ids) {
      if (ids.length) await run(`UPDATE reminders SET sent=1 WHERE user_id=? AND id IN (${ids.map(() => '?').join(',')})`, [user, ...ids]);
    },
    async deleteUser(user) {
      for (const t of ['items', 'push_subs', 'reminders', 'coach_usage', 'app_tokens']) await run(`DELETE FROM ${t} WHERE user_id=?`, [user]);
      await run('DELETE FROM users WHERE id=?', [user]);
    },
    async takeCoach(user, day, limit) {
      // a conditional write, so two questions at once can't both take the last one
      await run('INSERT IGNORE INTO coach_usage (user_id, day, n) VALUES (?,?,0)', [user, day]);
      const r = await run('UPDATE coach_usage SET n=n+1 WHERE user_id=? AND day=? AND n<?', [user, day, limit]);
      if (!r.affectedRows) return null;
      const n = Number((await rows<{ n: number }>('SELECT n FROM coach_usage WHERE user_id=? AND day=?', [user, day]))[0]?.n ?? limit);
      return Math.max(0, limit - n);
    },
    async giveBackCoach(user, day) { await run('UPDATE coach_usage SET n=GREATEST(n-1,0), back=back+1 WHERE user_id=? AND day=? AND back<5', [user, day]); },
    async coachUsed(user, day) { return Number((await rows<{ n: number }>('SELECT n FROM coach_usage WHERE user_id=? AND day=?', [user, day]))[0]?.n ?? 0); },
    async addAppToken(user, hash, ver, label) {
      await run('INSERT INTO app_tokens (hash, user_id, ver, label) VALUES (?,?,?,?)', [hash, user, ver, label.slice(0, 80)]);
      const old = await rows<{ hash: string }>('SELECT hash FROM app_tokens WHERE user_id=? ORDER BY created_at DESC LIMIT 1000 OFFSET 20', [user]);
      for (const o of old) await run('DELETE FROM app_tokens WHERE hash=?', [o.hash]);
    },
    async appToken(hash) {
      const r = (await rows<{ user_id: number; ver: number }>('SELECT user_id, ver FROM app_tokens WHERE hash=?', [hash]))[0];
      return r ? { user: Number(r.user_id), ver: Number(r.ver) } : null;
    },
    async deleteAppToken(hash) { await run('DELETE FROM app_tokens WHERE hash=?', [hash]); },
  };
}

/* ---------- a local file, for development ---------- */

type FileDb = {
  users: (User & { sub: string | null; pass?: string | null; recovery?: string | null; ver?: number })[];
  items: Record<string, Item[]>;
  subs: { endpoint: string; user: number; sub: string }[];
  coach?: Record<string, number>;
  reminders: Record<string, (Reminder & { sent?: boolean })[]>;
  tokens?: { hash: string; user: number; ver: number; label: string; at: number }[];
};

function fileStore(): Store {
  const file = path.join(process.cwd(), '.data', 'dev-db.json');
  const load = async (): Promise<FileDb> => {
    try { return JSON.parse(await fs.readFile(file, 'utf8')); } catch { return { users: [], items: {}, subs: [], reminders: {} }; }
  };
  const save = async (db: FileDb) => { await fs.mkdir(path.dirname(file), { recursive: true }); await fs.writeFile(file, JSON.stringify(db)); };
  return {
    async upsertUser(sub, email, name, picture) {
      const db = await load();
      let u = db.users.find(x => x.sub === sub) ?? db.users.find(x => x.email === email && !x.sub);
      if (u && u.sub !== sub) {
        Object.assign(u, { sub, pass: null, recovery: null, ver: (u.ver ?? 0) + 1 });
        delete db.items[u.id]; delete db.reminders[u.id];
        db.subs = db.subs.filter(s => s.user !== u!.id);
        db.tokens = (db.tokens ?? []).filter(t => t.user !== u!.id);
      }
      if (u) Object.assign(u, { email, name, picture });
      else db.users.push((u = { id: db.users.length + 1, sub, email, name, picture }));
      await save(db);
      return u.id;
    },
    async createLocalUser(email, name, pass, recovery) {
      const db = await load();
      if (db.users.some(x => x.email === email)) return null;
      const id = db.users.length + 1;
      db.users.push({ id, sub: null, email, name, picture: '', pass, recovery });
      await save(db);
      return id;
    },
    async findByEmail(email) {
      const u = (await load()).users.find(x => x.email === email);
      return u ? { id: u.id, pass: u.pass ?? null, recovery: u.recovery ?? null } : null;
    },
    async setPassword(id, pass, recovery) {
      const db = await load();
      const u = db.users.find(x => x.id === id);
      if (u) Object.assign(u, { pass, recovery, ver: (u.ver ?? 0) + 1 });
      await save(db);
    },
    async sessionVersion(id) { const u = (await load()).users.find(x => x.id === id); return u ? u.ver ?? 0 : null; },
    async getUser(id) {
      const u = (await load()).users.find(x => x.id === id);
      return u ? { id: u.id, email: u.email, name: u.name, picture: u.picture } : null;
    },
    async getItems(user, since) { return ((await load()).items[user] ?? []).filter(i => (i.st ?? 0) > since); },
    async putItems(user, items) {
      const db = await load();
      const list = (db.items[user] ??= []);
      const st = Date.now();
      for (const i of items) {
        const cur = list.find(x => x.k === i.k);
        if (!cur) list.push({ ...i, st });
        else if (i.t > cur.t) Object.assign(cur, i, { st });
      }
      await save(db);
    },
    async saveSub(user, endpoint, sub) {
      const db = await load();
      const cur = db.subs.find(s => s.endpoint === endpoint);
      if (cur && cur.user !== user) return;
      db.subs = [...db.subs.filter(s => s.endpoint !== endpoint), { endpoint, user, sub }];
      await save(db);
    },
    async deleteSub(endpoint, user) { const db = await load(); db.subs = db.subs.filter(s => s.endpoint !== endpoint || (user != null && s.user !== user)); await save(db); },
    async getItem(user, k) { return ((await load()).items[user] ?? []).find(i => i.k === k) ?? null; },
    async addReminder(user, r) {
      const db = await load();
      const mine = (db.reminders[user] ?? []).filter(x => x.id !== r.id);
      const snz = mine.filter(x => x.id.startsWith('snz:')).sort((a, b) => b.at - a.at).slice(19).map(x => x.id);
      db.reminders[user] = [...mine.filter(x => !snz.includes(x.id)), { ...r, sent: false }];
      await save(db);
    },
    async setReminders(user, list) {
      const db = await load();
      const sent = new Set((db.reminders[user] ?? []).filter(r => r.sent).map(r => r.id));
      const snoozes = (db.reminders[user] ?? []).filter(r => r.id.startsWith('snz:') && r.at > Date.now() - 86400_000);
      db.reminders[user] = [...list.map(r => ({ ...r, sent: sent.has(r.id) })), ...snoozes];
      await save(db);
    },
    async due(from, to) {
      const db = await load();
      return Object.entries(db.reminders).flatMap(([u, list]) =>
        list.filter(r => !r.sent && r.at > from && r.at <= to).map(r => ({
          user: Number(u), r, subs: db.subs.filter(s => s.user === Number(u)).map(s => ({ endpoint: s.endpoint, sub: s.sub })),
        })));
    },
    async markSent(user, ids) {
      const db = await load();
      for (const r of db.reminders[user] ?? []) if (ids.includes(r.id)) r.sent = true;
      await save(db);
    },
    async deleteUser(user) {
      const db = await load();
      db.users = db.users.filter(u => u.id !== user);
      delete db.items[user]; delete db.reminders[user];
      db.subs = db.subs.filter(s => s.user !== user);
      db.tokens = (db.tokens ?? []).filter(t => t.user !== user);
      await save(db);
    },
    async takeCoach(user, day, limit) {
      const db = await load();
      const k = `${user}:${day}`, c = (db.coach ??= {});
      if ((c[k] ?? 0) >= limit) return null;
      c[k] = (c[k] ?? 0) + 1;
      await save(db);
      return limit - c[k];
    },
    async giveBackCoach(user, day) {
      const db = await load(); const k = `${user}:${day}`, b = `${k}:back`, c = (db.coach ??= {});
      if (c[k] && (c[b] ?? 0) < 5) { c[k]--; c[b] = (c[b] ?? 0) + 1; }
      await save(db);
    },
    async coachUsed(user, day) { return (await load()).coach?.[`${user}:${day}`] ?? 0; },
    async addAppToken(user, hash, ver, label) {
      const db = await load();
      const list = [...(db.tokens ?? []), { hash, user, ver, label: label.slice(0, 80), at: Date.now() }];
      const drop = new Set(list.filter(t => t.user === user).sort((a, b) => b.at - a.at).slice(20).map(t => t.hash));
      db.tokens = list.filter(t => !drop.has(t.hash));
      await save(db);
    },
    async appToken(hash) {
      const t = (await load()).tokens?.find(x => x.hash === hash);
      return t ? { user: t.user, ver: t.ver } : null;
    },
    async deleteAppToken(hash) { const db = await load(); db.tokens = (db.tokens ?? []).filter(t => t.hash !== hash); await save(db); },
  };
}

let store: Store | null = null;
/** The live site must use its database: a file there would be wiped by the next deploy, taking accounts with it. */
function pickStore(): Store {
  if (process.env.DATABASE_URL) return mysqlStore(process.env.DATABASE_URL);
  if (process.env.NODE_ENV === 'production' && !process.env.ALLOW_FILE_STORE) throw new Error('DATABASE_URL is not set: refusing to keep accounts in a file that a deploy would wipe');
  return fileStore();
}
export const db = (): Store => (store ??= pickStore());
export const usingFileStore = () => !process.env.DATABASE_URL;
