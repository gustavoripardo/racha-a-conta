import { MAX_PEOPLE, parseCents, settle, encode, decode } from './split.js';

const $ = (id) => document.getElementById(id);
const money = (c) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const blank = () => ({ name: '', text: '', pix: '' });
let rows = [];

const fromHash = () => {
  const people = decode(location.hash.slice(1));
  rows = people.map((p) => ({ name: p.name, pix: p.pix, text: p.paid ? (p.paid / 100).toFixed(2).replace('.', ',') : '' }));
  while (rows.length < 2) rows.push(blank());
};

const people = () => rows
  .filter((r) => r.name.trim() || r.text.trim())
  .map((r, i) => ({ name: r.name.trim() || `Pessoa ${i + 1}`, paid: parseCents(r.text), pix: r.pix.trim() }));

function input(row, key, placeholder, extra = {}) {
  const n = el('input', { value: row[key], placeholder, ariaLabel: placeholder, maxLength: 60, ...extra });
  n.addEventListener('input', () => { row[key] = n.value; update(); });
  return n;
}

function renderRows() {
  $('people').replaceChildren(...rows.map((row, i) => {
    const remove = el('button', { type: 'button', textContent: '×', ariaLabel: 'Remover pessoa' });
    remove.onclick = () => { rows.splice(i, 1); renderRows(); update(); };
    return el('div', { className: 'row' },
      input(row, 'name', 'Nome'), input(row, 'text', 'Pagou (R$)', { inputMode: 'decimal' }), remove,
      input(row, 'pix', 'Chave Pix (opcional)', { className: 'pix' }));
  }));
  $('add').disabled = rows.length >= MAX_PEOPLE;
}

let summary = '';
function update() {
  const list = people();
  const out = $('result');
  summary = '';
  $('share').disabled = true;
  if (list.some((p) => p.paid === null)) return out.replaceChildren(el('p', { className: 'error', textContent: 'Tem um valor que eu não entendi. Use algo como 25,90.' }));
  history.replaceState(null, '', list.length ? '#' + encode(list) : location.pathname);
  if (list.length < 2) return out.replaceChildren();
  const { total, shares, transfers } = settle(list);
  if (!total) return out.replaceChildren();
  $('share').disabled = false;
  const head = `Total ${money(total)} · ${money(shares.at(-1))} por pessoa`;
  const lines = transfers.map((t) => `${list[t.from].name} paga ${money(t.amount)} para ${list[t.to].name}`);
  summary = [head, ...(lines.length ? lines : ['Ninguém deve nada.']),
    ...[...new Set(transfers.map((t) => t.to))].filter((i) => list[i].pix).map((i) => `Pix ${list[i].name}: ${list[i].pix}`)].join('\n');
  out.replaceChildren(
    el('h2', { textContent: head }),
    ...(transfers.length ? transfers.map((t, k) => {
      const card = el('div', { className: 'card' }, el('span', { textContent: lines[k] }));
      const pix = list[t.to].pix;
      if (pix) {
        const b = el('button', { type: 'button', textContent: 'Copiar Pix' });
        b.onclick = () => copy(pix, b);
        card.append(b);
      }
      return card;
    }) : [el('p', { textContent: 'Ninguém deve nada.' })]));
}

async function copy(text, button) {
  const label = button.textContent;
  try { await navigator.clipboard.writeText(text); button.textContent = 'Copiado!'; }
  catch { prompt('Copie o texto:', text); }
  setTimeout(() => { button.textContent = label; }, 1500);
}

$('add').onclick = () => { rows.push(blank()); renderRows(); $('people').lastChild.firstChild.focus(); };
$('share').onclick = () => copy(`${summary}\n\n${location.href}`, $('share'));
$('reset').onclick = () => { rows = [blank(), blank()]; renderRows(); update(); };
addEventListener('hashchange', () => { fromHash(); renderRows(); update(); });
fromHash(); renderRows(); update();
