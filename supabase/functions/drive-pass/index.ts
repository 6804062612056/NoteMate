// NoteMate: gives a signed-in person a new one-hour Google Drive pass, so that they need not link Drive again.
// Google's lasting permission (the refresh token) is kept in public.drive_tokens, encrypted, and never leaves this function.
// Secrets to set in Supabase: GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET, the same pair as in Authentication > Providers > Google.
// POST { save: "<refresh token>" } after linking, or { } for a new pass. Answers { token, expires_in }, or { code }: none, scope.
const env = (k: string) => Deno.env.get(k) || '';
const SCOPE = 'https://www.googleapis.com/auth/drive.file';
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const answer = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const adminKey = () => { try { const k = JSON.parse(env('SUPABASE_SECRET_KEYS')).default; if (k) return k; } catch { /* an older project */ } return env('SUPABASE_SERVICE_ROLE_KEY'); };

// ---------- the table, which only this function can read ----------
async function table(query: string, init: { method?: string; headers?: Record<string, string>; body?: string } = {}) {
  const k = adminKey(), r = await fetch(`${env('SUPABASE_URL')}/rest/v1/drive_tokens${query}`, { ...init, headers: { apikey: k, Authorization: 'Bearer ' + k, 'Content-Type': 'application/json', ...init.headers } });
  if (!r.ok) throw new Error('database ' + r.status); return r;
}

// ---------- encryption: the key comes from the Google client secret, which is not in the database, and a row fits only its own person ----------
const text = new TextEncoder(), b64 = (b: Uint8Array) => btoa(String.fromCharCode(...b)), bytes = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function key() {
  const k = await crypto.subtle.importKey('raw', text.encode(env('GOOGLE_CLIENT_SECRET')), 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: text.encode('notemate drive token') }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function seal(plain: string, user: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12)), c = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: text.encode(user) }, await key(), text.encode(plain));
  return b64(iv) + '.' + b64(new Uint8Array(c));
}
async function open(sealed: string, user: string) {
  try { const [iv, c] = sealed.split('.').map(bytes); return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv, additionalData: text.encode(user) }, await key(), c)); }
  catch { return null; } // the client secret was changed: the person links Drive again
}

// ---------- Google ----------
async function renew(refresh: string): Promise<{ token?: string; expires_in?: number; code?: string }> {
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: refresh, client_id: env('GOOGLE_CLIENT_ID'), client_secret: env('GOOGLE_CLIENT_SECRET') }) });
  const j = await r.json().catch(() => ({}));
  if (j.error === 'invalid_grant') return { code: 'none' }; // the person took the permission away, or it ran out
  if (!r.ok || !j.access_token) throw new Error(`google ${r.status} ${j.error || ''}`);
  if (!String(j.scope || '').split(' ').includes(SCOPE)) return { code: 'scope' };
  return { token: j.access_token, expires_in: j.expires_in };
}

async function handle(req: Request) {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
  if (req.method !== 'POST') return answer({ code: 'method' }, 405);
  try {
    // Who is asking is what Supabase says about their sign-in, never something in the request.
    const auth = req.headers.get('Authorization') || '', who = auth ? await fetch(env('SUPABASE_URL') + '/auth/v1/user', { headers: { apikey: adminKey(), Authorization: auth } }) : null;
    const user = who?.ok ? (await who.json()).id : null; if (!user) return answer({ code: 'signin' }, 401);
    if (!env('GOOGLE_CLIENT_ID') || !env('GOOGLE_CLIENT_SECRET')) { console.error('GOOGLE_CLIENT_ID or GOOGLE_CLIENT_SECRET is not set'); return answer({ code: 'setup' }, 500); }
    const { save } = await req.json().catch(() => ({})), mine = '?user_id=eq.' + encodeURIComponent(user);
    if (save != null) {
      if (typeof save !== 'string' || !save || save.length > 2000) return answer({ code: 'bad' }, 400);
      const got = await renew(save); // only a permission that works is kept
      if (got.token) await table('?on_conflict=user_id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' }, body: JSON.stringify({ user_id: user, token: await seal(save, user), updated_at: new Date().toISOString() }) });
      return answer(got);
    }
    const row = (await (await table(mine + '&select=token')).json())[0]; if (!row) return answer({ code: 'none' });
    const refresh = await open(row.token, user), got = refresh ? await renew(refresh) : { code: 'none' };
    if (got.code) await table(`${mine}&token=eq.${encodeURIComponent(row.token)}`, { method: 'DELETE' }); // this very one: another device may just have saved a new one
    return answer(got);
  } catch (e) { console.error(String((e as Error).message || e)); return answer({ code: 'error' }, 502); }
}
Deno.serve(handle);
