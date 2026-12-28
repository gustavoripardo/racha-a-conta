export const MAX_PEOPLE = 20;

/** "1.234,56" -> 123456. Vazio -> 0. Inválido ou negativo -> null. */
export function parseCents(text) {
  let s = String(text).replace(/R\$|\s/g, '');
  if (!s) return 0;
  if (s.includes(',')) {
    if (!/^(\d+|\d{1,3}(\.\d{3})+),\d{0,2}$/.test(s)) return null;
    s = s.replace(/\./g, '').replace(',', '.');
  } else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  else if (!/^\d+(\.\d{0,2})?$/.test(s)) return null;
  const cents = Math.round(Number(s) * 100);
  return cents <= 1e9 ? cents : null;
}

/** Divide igual e acha o menor número de transferências. */
export function settle(people) {
  const n = Math.min(people.length, MAX_PEOPLE);
  const total = people.slice(0, n).reduce((a, x) => a + x.paid, 0);
  const shares = Array.from({ length: n }, (_, i) => Math.floor(total / n) + (i < total % n ? 1 : 0));
  const net = shares.map((share, i) => people[i].paid - share);
  const open = net.map((v, i) => [v, i]).filter(([v]) => v !== 0);

  // Mínimo = pessoas em aberto - máximo de grupos que se anulam sozinhos.
  const size = 1 << open.length;
  const sum = new Float64Array(size);
  const best = new Uint8Array(size);
  for (let m = 1; m < size; m++) {
    const low = 31 - Math.clz32(m & -m);
    sum[m] = sum[m & (m - 1)] + open[low][0];
    let b = 0;
    for (let rest = m; rest; rest &= rest - 1) b = Math.max(b, best[m ^ (rest & -rest)]);
    best[m] = b + (sum[m] === 0 ? 1 : 0);
  }

  const transfers = [];
  let mask = size - 1;
  while (mask) {
    // Desmonta a máscara até o próximo subconjunto que soma zero: a diferença é um grupo.
    let prev = mask;
    do {
      const want = best[prev] - (sum[prev] === 0 ? 1 : 0);
      for (let rest = prev; rest; rest &= rest - 1) {
        const next = prev ^ (rest & -rest);
        if (best[next] === want) { prev = next; break; }
      }
    } while (prev && sum[prev] !== 0);
    payGroup(open.filter((_, k) => (mask ^ prev) & (1 << k)), transfers);
    mask = prev;
  }
  return { total, shares, transfers };
}

function payGroup(group, transfers) {
  const owes = group.filter(([v]) => v < 0).map(([v, i]) => [-v, i]);
  const gets = group.filter(([v]) => v > 0).map(([v, i]) => [v, i]);
  while (owes.length && gets.length) {
    const amount = Math.min(owes[0][0], gets[0][0]);
    transfers.push({ from: owes[0][1], to: gets[0][1], amount });
    if (!(owes[0][0] -= amount)) owes.shift();
    if (!(gets[0][0] -= amount)) gets.shift();
  }
}

export const encode = (people) => encodeURIComponent(JSON.stringify(people.map((p) => [p.name, p.paid, p.pix])));

export function decode(hash) {
  try {
    const rows = JSON.parse(decodeURIComponent(hash));
    const ok = ([name, paid, pix]) =>
      typeof name === 'string' && Number.isInteger(paid) && paid >= 0 && paid <= 1e9 && typeof pix === 'string';
    if (!Array.isArray(rows) || !rows.every(ok)) return [];
    return rows.slice(0, MAX_PEOPLE).map(([name, paid, pix]) => ({ name, paid, pix }));
  } catch {
    return [];
  }
}
