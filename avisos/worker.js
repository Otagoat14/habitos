// Servidor de avisos de Hábitos (Cloudflare Worker).
// Por cada celular guarda: la suscripción push, la zona horaria, qué avisos quiere y a
// qué hora, y un resumen del día (cuántos hábitos faltan y la racha). Nunca recibe los
// nombres de los hábitos. Cada 15 minutos revisa si toca mandar algún aviso.
import { send } from './push.js';
import { KINDS, localNow, due } from './reglas.js';

const ORIGINS = ['https://otagoat14.github.io', 'http://localhost:8765'];
const PUSH_HOSTS = /(^|\.)(fcm\.googleapis\.com|push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/;
const HM = /^([01]\d|2[0-3]):[0-5]\d$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const DEFAULTS = { daily: { on: true, at: '20:00' }, streak: { on: true, at: '22:00' }, weekly: { on: true, at: '21:00' } };

const cfg = env => ({ privJwk: JSON.parse(env.VAPID_PRIVATE), pub: env.VAPID_PUBLIC, subject: env.VAPID_SUBJECT });

function cors(req) {
  const o = req.headers.get('Origin');
  return {
    'Access-Control-Allow-Origin': ORIGINS.includes(o) ? o : ORIGINS[0],
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}
const json = (req, status, data) => new Response(JSON.stringify(data), { status, headers: { ...cors(req), 'Content-Type': 'application/json' } });

/* ---------- limpieza de lo que manda la app ---------- */
const int = (v, max) => Number.isInteger(v) && v >= 0 && v <= max ? v : 0;
function cleanPrefs(p) {
  const out = {};
  for (const k of KINDS) {
    const v = p && p[k] || {};
    out[k] = { on: typeof v.on === 'boolean' ? v.on : DEFAULTS[k].on, at: HM.test(v.at) ? v.at : DEFAULTS[k].at };
  }
  return out;
}
function cleanState(s) {
  if (!s || !DAY.test(s.date)) return null;
  return {
    date: s.date,
    pending: int(s.pending, 500), total: int(s.total, 500), streak: int(s.streak, 100000),
    week: Number.isInteger(s.week) && s.week >= 0 && s.week <= 100 ? s.week : null,
    wk: DAY.test(s.wk) ? s.wk : null,
    totals: Array.isArray(s.totals) && s.totals.length === 7 ? s.totals.map(n => int(n, 500)) : [0, 0, 0, 0, 0, 0, 0],
  };
}
function cleanSub(s) {
  try {
    const u = new URL(s.endpoint);
    if (u.protocol !== 'https:' || !PUSH_HOSTS.test(u.hostname)) return null;
    if (typeof s.keys.p256dh !== 'string' || typeof s.keys.auth !== 'string') return null;
    return { endpoint: s.endpoint, keys: { p256dh: s.keys.p256dh.slice(0, 200), auth: s.keys.auth.slice(0, 100) } };
  } catch (e) { return null; }
}
function cleanTz(tz) {
  try { new Intl.DateTimeFormat('en', { timeZone: tz }); return String(tz).slice(0, 64); } catch (e) { return 'UTC'; }
}

/* ---------- revisión cada 15 minutos ---------- */
async function tick(env) {
  const c = cfg(env);
  let cursor;
  do {
    const page = await env.DB.list({ prefix: 'u:', cursor });
    for (const { name } of page.keys) {
      const id = name.slice(2);
      const u = await env.DB.get(name, 'json');
      if (!u || !u.sub) continue;
      const now = localNow(u.tz || 'UTC');
      const sent = await env.DB.get('s:' + id, 'json') || {};
      const todo = due(u, sent, now);
      if (!todo.length) continue;
      for (const { kind, msg } of todo) {
        sent[kind] = now.date;
        if (!msg) continue;
        const status = await send(u.sub, msg, c).catch(() => 0);
        if (status === 404 || status === 410) { await env.DB.delete(name); await env.DB.delete('s:' + id); break; }
      }
      await env.DB.put('s:' + id, JSON.stringify(sent), { expirationTtl: 60 * 86400 });
    }
    cursor = page.list_complete ? null : page.cursor;
  } while (cursor);
}

/* ---------- lo que pide la app ---------- */
async function handle(req, env) {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req) });
  if (req.method !== 'POST') return json(req, 405, { error: 'método' });
  const text = await req.text();
  if (text.length > 4000) return json(req, 413, { error: 'muy grande' });
  let b;
  try { b = JSON.parse(text); } catch (e) { return json(req, 400, { error: 'json' }); }
  if (!b || typeof b.id !== 'string' || !/^[a-z0-9]{16,40}$/.test(b.id)) return json(req, 400, { error: 'id' });
  const name = 'u:' + b.id;
  const path = new URL(req.url).pathname;

  if (path === '/guardar') {
    const u = await env.DB.get(name, 'json') || {};
    if (b.sub) { const sub = cleanSub(b.sub); if (!sub) return json(req, 400, { error: 'suscripción' }); u.sub = sub; }
    if (!u.sub) return json(req, 404, { error: 'sin suscripción' });
    if (b.tz) u.tz = cleanTz(b.tz);
    if (b.prefs || !u.prefs) u.prefs = cleanPrefs(b.prefs);
    if (b.st) u.st = cleanState(b.st) || u.st;
    // si la app no se usa en 60 días, se borra sola
    await env.DB.put(name, JSON.stringify(u), { expirationTtl: 60 * 86400 });
    return json(req, 200, { ok: true });
  }
  if (path === '/probar') {
    const u = await env.DB.get(name, 'json');
    if (!u || !u.sub) return json(req, 404, { error: 'sin suscripción' });
    const status = await send(u.sub, { title: 'Hábitos', body: '¡Listo! Así se verán tus recordatorios.', tag: 'test' }, cfg(env), 600);
    return json(req, status < 300 ? 200 : 502, { status });
  }
  if (path === '/baja') {
    await env.DB.delete(name);
    await env.DB.delete('s:' + b.id);
    return json(req, 200, { ok: true });
  }
  return json(req, 404, { error: 'ruta' });
}

export default {
  fetch: (req, env) => handle(req, env).catch(e => json(req, 500, { error: 'servidor' })),
  scheduled: (evt, env, ctx) => ctx.waitUntil(tick(env)),
};
