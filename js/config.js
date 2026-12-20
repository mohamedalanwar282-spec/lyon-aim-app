/* ==========================================================================
   Runtime configuration — one place for the Apps Script endpoint.
   Values can come from env.js (build time) or from the in-app connection
   screen (stored on the device). Empty values = local demo mode.
   ========================================================================== */
const raw = (typeof window !== 'undefined' && window.LYONAIM_ENV) || {};
export const APP_VERSION = '37';
const CONN_KEY = 'lyonaim.connection';
const SESSION_KEY = 'lyonaim.session';
/* Strip anything that is not printable ASCII (RTL marks, NBSP, newlines) —
   copying a token out of an Arabic sheet often carries invisible characters. */
const clean = (v) => String(v == null ? '' : v).replace(/[^\x21-\x7E]/g, '');
const DEMO_KEY = 'lyonaim.forceDemo';

function readConnection() {
  try { return JSON.parse(localStorage.getItem(CONN_KEY) || '{}'); } catch { return {}; }
}
const saved = typeof localStorage !== 'undefined' ? readConnection() : {};
/* A saved endpoint only counts if it really is an Apps Script web app URL —
   a stale or half-pasted value would otherwise shadow the built-in default. */
const looksLikeExec = (u) => /\/macros\/s\/[A-Za-z0-9_-]+\/(exec|dev)\/?$/.test(String(u || ''));

/* إعدادات جوه البيلد (env.js): بتتغلّب على أي إعداد قديم متسجّل على الجهاز،
   عشان جهاز فيه رابط/توكن قديم ما يفضلش عالق على شاشة الربط. */
export const BAKED = Boolean(clean(raw.API_URL || ''));

export const ENV = {
  API_URL: BAKED
    ? clean(raw.API_URL)
    : (looksLikeExec(clean(saved.API_URL)) ? clean(saved.API_URL) : clean(raw.API_URL || '')),
};

export function demoForced() {
  try { return localStorage.getItem(DEMO_KEY) === '1'; } catch { return false; }
}
export function setDemoForced(on) {
  try { on ? localStorage.setItem(DEMO_KEY, '1') : localStorage.removeItem(DEMO_KEY); } catch { /* ignore */ }
}
export function saveConnection(url) {
  try { localStorage.setItem(CONN_KEY, JSON.stringify({ API_URL: clean(url) })); } catch { /* ignore */ }
  setDemoForced(false);
}
export function clearConnection() {
  try { localStorage.removeItem(CONN_KEY); } catch { /* ignore */ }
}

export const isLinked = Boolean(ENV.API_URL);
export const mode = isLinked && !demoForced() ? 'sheets' : 'demo';

/* ---------- جلسة المستخدم ---------- */
export function getSession() {
  try { return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); } catch { return null; }
}
export function setSession(sess) {
  try { sess ? localStorage.setItem(SESSION_KEY, JSON.stringify(sess)) : localStorage.removeItem(SESSION_KEY); } catch { /* ignore */ }
}
export function sessionToken() {
  const s = getSession();
  return (s && s.token) || '';
}
