import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCents, settle, encode, decode } from '../split.js';

const p = (name, paid, pix = '') => ({ name, paid, pix });
const balancesAfter = (people, r) => {
  const net = people.map((x, i) => x.paid - r.shares[i]);
  for (const t of r.transfers) { net[t.from] += t.amount; net[t.to] -= t.amount; }
  return net;
};

test('valores em reais viram centavos', () => {
  assert.equal(parseCents('10'), 1000);
  assert.equal(parseCents('10,5'), 1050);
  assert.equal(parseCents('1.234,56'), 123456);
  assert.equal(parseCents('12.50'), 1250);
  assert.equal(parseCents('R$ 7,00'), 700);
  assert.equal(parseCents(''), 0);
});
test('valor inválido ou negativo: null', () => {
  for (const v of ['abc', '-5', '1,2,3', '1,234']) assert.equal(parseCents(v), null);
});
test('centavo que sobra não some', () => {
  const people = [p('a', 1000), p('b', 0), p('c', 0)];
  const r = settle(people);
  assert.deepEqual(r.shares, [334, 333, 333]);
  assert.deepEqual(balancesAfter(people, r), [0, 0, 0]);
});
test('menor número de Pix: dois grupos que se anulam', () => {
  // saldos +30 +20 +20 -40 -30: ingênuo daria 4, o mínimo é 3
  const people = [p('a', 8000), p('b', 7000), p('c', 7000), p('d', 1000), p('e', 2000)];
  const r = settle(people);
  assert.equal(r.transfers.length, 3);
  assert.deepEqual(balancesAfter(people, r), [0, 0, 0, 0, 0]);
});
test('todo mundo pagou igual: nenhum Pix', () => assert.equal(settle([p('a', 500), p('b', 500)]).transfers.length, 0));
test('20 pessoas fecha rápido e zera', () => {
  const people = Array.from({ length: 20 }, (_, i) => p('p' + i, i * 137));
  const r = settle(people);
  assert.ok(r.transfers.length <= 19);
  assert.ok(balancesAfter(people, r).every((v) => v === 0));
});
test('link ida e volta com acento e chave Pix', () => {
  const people = [p('João & Zé', 1234, 'joao@x.com'), p('Ana', 0)];
  assert.deepEqual(decode(encode(people)), people);
});
test('link estragado: lista vazia', () => {
  for (const h of ['', 'xxx', encodeURIComponent('{"a":1}'), encodeURIComponent('[[1,2,3]]')]) assert.deepEqual(decode(h), []);
});
