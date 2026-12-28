import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { load } from './split.js';

/** Página de um link curto: a prévia mostra total e pessoas, nunca nomes nem chaves. */
export async function GET(request) {
  const url = new URL(request.url);
  const id = url.searchParams.get('id') || url.pathname.split('/').pop();
  let html = readFileSync(join(process.cwd(), 'index.html'), 'utf8');
  const people = await load(id).catch(() => []);
  if (people.length) {
    const total = (people.reduce((a, p) => a + p.paid, 0) / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    html = html
      .replace(/(property="og:title" content=")[^"]*/, `$1Racha: ${total} entre ${people.length}`)
      .replace(/(property="og:description" content=")[^"]*/, '$1Toca para ver quem paga quanto para quem.');
  }
  html = html.replace('<head>', '<head>\n  <meta name="robots" content="noindex">');
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}
