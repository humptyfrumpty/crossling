// The only server code: it keeps the play counts, and shows them to whoever holds the owner's key.
// It stores a random number per device, a date, and what happened. No names, addresses or IPs.
import { DurableObject } from 'cloudflare:workers';
import { readMarks, isId, isDay, summarise } from './counts.js';

const MAX_BODY = 8000;

export class Counts extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS marks (player TEXT, day TEXT, what TEXT, PRIMARY KEY (player, day, what)) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS skipped (player TEXT PRIMARY KEY) WITHOUT ROWID;`);
  }

  add(id, marks) {
    for (const { day, what } of marks) this.sql.exec('INSERT OR IGNORE INTO marks VALUES (?, ?, ?)', id, day, what);
  }

  // Leave a device (the owner's own) out of the numbers, or put it back.
  skip(id, on) {
    this.sql.exec(on ? 'INSERT OR IGNORE INTO skipped VALUES (?)' : 'DELETE FROM skipped WHERE player = ?', id);
  }

  numbers(today, since) {
    const rows = this.sql.exec('SELECT player, day, what FROM marks WHERE player NOT IN (SELECT player FROM skipped)').toArray();
    return summarise(rows, today, since);
  }
}

async function isOwner(request, env) {
  const key = request.headers.get('Authorization')?.replace(/^Bearer /, '');
  if (!key || !env.OWNER_KEY_SHA256) return false;
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key));
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('') === env.OWNER_KEY_SHA256;
}

async function readBody(request) {
  const text = await request.text();
  if (text.length > MAX_BODY) return null;
  try { return JSON.parse(text); } catch { return null; }
}

const reply = (status, data = {}) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url), route = `${request.method} ${url.pathname}`;
    const counts = ctx.exports.Counts.getByName('all');

    if (route === 'POST /api/count') {
      const body = await readBody(request), marks = readMarks(body?.marks);
      if (!isId(body?.id) || !marks) return reply(400);
      await counts.add(body.id, marks);
      return reply(200);
    }
    if (route === 'GET /api/numbers' || route === 'POST /api/skip') {
      if (!await isOwner(request, env)) return reply(401);
      if (request.method === 'POST') {
        const body = await readBody(request);
        if (!isId(body?.id)) return reply(400);
        await counts.skip(body.id, body.on === true);
        return reply(200);
      }
      const today = url.searchParams.get('today'), since = url.searchParams.get('since') || '';
      if (!isDay(today) || (since && !isDay(since))) return reply(400);
      return reply(200, await counts.numbers(today, since));
    }
    return reply(404);
  }
};
