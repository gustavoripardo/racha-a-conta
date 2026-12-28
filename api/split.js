import { randomBytes } from 'node:crypto';
import { decode, encode } from '../split.js';
import { ready, redis } from '../lib/store.js';

const TTL = 60 * 60 * 24 * 90;
const PER_HOUR = 30;
const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

export async function POST(request) {
  if (!ready()) return json({ error: 'sem banco' }, 503);
  const text = await request.text();
  if (text.length > 8000) return json({ error: 'grande demais' }, 413);
  let people;
  try {
    const rows = JSON.parse(text).people.map((p) => [p.name, p.paid, p.pix]);
    people = decode(encodeURIComponent(JSON.stringify(rows)));
  } catch { people = []; }
  if (!people.length || people.some((p) => p.name.length > 60 || p.pix.length > 80)) return json({ error: 'inválido' }, 400);

  const ip = (request.headers.get('x-forwarded-for') || 'local').split(',')[0].trim();
  const hits = await redis('INCR', `rl:${ip}`);
  if (hits === 1) await redis('EXPIRE', `rl:${ip}`, 3600);
  if (hits > PER_HOUR) return json({ error: 'muitos links' }, 429);

  const id = randomBytes(6).toString('base64url');
  await redis('SET', `r:${id}`, encode(people), 'EX', TTL);
  return json({ id }, 201);
}

export async function load(id) {
  if (!ready() || !/^[\w-]{8}$/.test(id ?? '')) return [];
  return decode((await redis('GET', `r:${id}`)) ?? '');
}

export async function GET(request) {
  const people = await load(new URL(request.url).searchParams.get('id'));
  return people.length ? json({ people }) : json({ error: 'não encontrado' }, 404);
}
