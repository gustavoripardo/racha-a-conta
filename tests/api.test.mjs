import test from 'node:test';
import assert from 'node:assert/strict';
import { POST, GET } from '../api/split.js';
import { GET as page } from '../api/page.js';

const db = new Map();
globalThis.fetch = async (_url, { body }) => {
  const [cmd, key, value] = JSON.parse(body);
  let result = null;
  if (cmd === 'SET') db.set(key, value);
  if (cmd === 'GET') result = db.get(key) ?? null;
  if (cmd === 'INCR') { db.set(key, (db.get(key) ?? 0) + 1); result = db.get(key); }
  return Response.json({ result });
};
const post = (body) => POST(new Request('https://x.dev/api/split', { method: 'POST', body }));
const people = [{ name: 'Ana', paid: 5000, pix: 'ana@x.com' }, { name: 'Bia', paid: 3000, pix: '' }];

test('sem banco: 503', async () => assert.equal((await post(JSON.stringify({ people }))).status, 503));

test('cria link curto e lê de volta', async () => {
  process.env.KV_REST_API_URL = 'https://kv.test';
  process.env.KV_REST_API_TOKEN = 't';
  const res = await post(JSON.stringify({ people }));
  assert.equal(res.status, 201);
  const { id } = await res.json();
  assert.match(id, /^[\w-]{8}$/);
  const back = await GET(new Request(`https://x.dev/api/split?id=${id}`));
  assert.deepEqual((await back.json()).people, people);

  const html = await (await page(new Request(`https://x.dev/r/${id}`))).text();
  assert.match(html, /og:title" content="Racha: R\$\s80,00 entre 2"/);
  assert.doesNotMatch(html, /ana@x\.com|Ana/);
});
test('id inexistente: 404', async () =>
  assert.equal((await GET(new Request('https://x.dev/api/split?id=aaaaaaaa'))).status, 404));
test('corpo inválido ou enorme', async () => {
  assert.equal((await post('lixo')).status, 400);
  assert.equal((await post('x'.repeat(9000))).status, 413);
  assert.equal((await post(JSON.stringify({ people: [{ name: 'a'.repeat(99), paid: 1, pix: '' }] }))).status, 400);
});
test('limite por IP', async () => {
  let last;
  for (let i = 0; i < 31; i++) last = await post(JSON.stringify({ people }));
  assert.equal(last.status, 429);
});
