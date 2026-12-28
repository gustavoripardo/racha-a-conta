// Redis por REST (Upstash). As variáveis são criadas pela integração da Vercel.
const env = () => ({
  url: process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL,
  token: process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN,
});

export const ready = () => Boolean(env().url && env().token);

export async function redis(...command) {
  const { url, token } = env();
  const res = await fetch(url, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify(command) });
  if (!res.ok) throw new Error(`redis ${res.status}`);
  return (await res.json()).result;
}
