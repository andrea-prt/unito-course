// Protegge l'intera presentazione con una password letta dalla variabile
// d'ambiente PRESENTATION_PASSWORD (impostala su Vercel: Settings → Environment Variables).
import { next } from '@vercel/functions';

export const config = { matcher: '/:path*' };

const COOKIE = 'pres_auth';
const MAX_AGE = 60 * 60 * 24 * 7; // 7 giorni
const NOINDEX = 'noindex, nofollow, noarchive';

async function tokenFor(password) {
  const data = new TextEncoder().encode('sql-ia-pasticceria:' + password);
  const hash = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(hash)].map(b => b.toString(16).padStart(2, '0')).join('');
}

function readCookie(request, name) {
  const raw = request.headers.get('cookie') || '';
  for (const part of raw.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return v.join('=');
  }
  return '';
}

function sameString(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

const safeNext = v => (typeof v === 'string' && v.startsWith('/') && !v.startsWith('//') ? v : '/');

function page(title, body, status) {
  const html = `<!DOCTYPE html><html lang="it"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="${NOINDEX}"><title>${title}</title>
<style>
*{box-sizing:border-box}html,body{margin:0;height:100%}
body{display:grid;place-items:center;background:#3a2317;color:#fbeee3;font:17px/1.45 system-ui,-apple-system,'Segoe UI',sans-serif;padding:20px}
.box{width:100%;max-width:380px}
h1{font:800 30px/1.1 system-ui,sans-serif;margin:0 0 6px}
p{color:#d9bfae;margin:0 0 22px}
label{display:block;font-weight:600;margin-bottom:6px}
input{width:100%;font-size:18px;padding:13px 14px;border-radius:12px;border:2px solid #ffffff33;background:#ffffff14;color:#fbeee3;outline:none}
input:focus{border-color:#f1bf47}
button{margin-top:14px;width:100%;min-height:52px;border:0;border-radius:12px;background:#d4334a;color:#fff;font:700 18px system-ui,sans-serif;cursor:pointer}
.err{background:#9b1c2f;color:#fff;border-radius:10px;padding:10px 12px;margin-bottom:16px}
</style></head><body><div class="box">${body}</div></body></html>`;
  return new Response(html, {
    status,
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': NOINDEX },
  });
}

function loginPage(nextPath, error) {
  return page('Accesso · SQL e IA', `
<h1>SQL e Intelligenza Artificiale</h1>
<p>Inserisci la password che ti ha dato il docente.</p>
${error ? '<div class="err">Password non corretta. Riprova.</div>' : ''}
<form method="POST" action="/__login">
  <input type="hidden" name="next" value="${nextPath.replace(/"/g, '&quot;')}">
  <label for="p">Password</label>
  <input id="p" name="password" type="password" autocomplete="current-password" required autofocus>
  <button type="submit">Entra</button>
</form>`, 401);
}

export default async function middleware(request) {
  const url = new URL(request.url);
  const password = process.env.PRESENTATION_PASSWORD;

  if (!password) {
    return page('Configurazione mancante', '<h1>Accesso non configurato</h1><p>Manca la variabile d\'ambiente PRESENTATION_PASSWORD su Vercel.</p>', 503);
  }

  const expected = await tokenFor(password);

  if (url.pathname === '/__logout') {
    return new Response(null, {
      status: 303,
      headers: { location: '/', 'set-cookie': `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`, 'x-robots-tag': NOINDEX },
    });
  }

  if (url.pathname === '/__login' && request.method === 'POST') {
    const form = await request.formData().catch(() => null);
    const given = String(form?.get('password') ?? '');
    const target = safeNext(String(form?.get('next') ?? '/'));
    if (sameString(await tokenFor(given), expected)) {
      return new Response(null, {
        status: 303,
        headers: {
          location: target,
          'set-cookie': `${COOKIE}=${expected}; Path=/; Max-Age=${MAX_AGE}; HttpOnly; Secure; SameSite=Lax`,
          'cache-control': 'no-store',
          'x-robots-tag': NOINDEX,
        },
      });
    }
    await new Promise(r => setTimeout(r, 800)); // rallenta i tentativi a raffica
    return loginPage(target, true);
  }

  if (sameString(readCookie(request, COOKIE), expected)) {
    return next({ headers: { 'x-robots-tag': NOINDEX } });
  }

  const nextPath = url.pathname === '/__login' ? '/' : url.pathname + url.search;
  return loginPage(nextPath, false);
}
