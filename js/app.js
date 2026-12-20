/* App shell: header, router, tab bar. */
import { store, ROLE_LABEL } from './data.js';
import { crestSVG, icon, qs, monthKey } from './util.js';
import { toast, field } from './ui.js';
import * as dashboard from './screens/dashboard.js';
import * as players from './screens/players.js';
import * as subs from './screens/subs.js';
import * as receipt from './screens/receipt.js';
import * as attendance from './screens/attendance.js';
import * as finance from './screens/finance.js';
import * as reports from './screens/reports.js';
import * as settings from './screens/settings.js';
import * as news from './screens/news.js';
import * as photos from './screens/photos.js';
import * as player from './screens/player.js';
import * as registrations from './screens/registrations.js';
import * as claims from './screens/claims.js';
import { openRegisterForm } from './screens/registrations.js';

const SCREENS = { dashboard, players, subs, receipt, attendance, finance, reports, settings, news, photos, player, registrations, claims };

const ctx = {
  store,
  state: { month: monthKey(new Date()) },
  go(path) { location.hash = '#' + path; },
  refresh() { render(); },
  toast,
};

const NAV = [
  { id: 'dashboard', label: 'الرئيسية', icon: 'home' },
  { id: 'players', label: 'اللاعبون', icon: 'users' },
  { id: 'subs', label: 'الاشتراكات', icon: 'wallet' },
  { id: 'attendance', label: 'الحضور', icon: 'clipboard' },
  { id: 'finance', label: 'المالية', icon: 'chart' },
];

const NAV_PLAYER = [
  { id: 'player', label: 'حسابي', icon: 'users' },
  { id: 'news', label: 'الأخبار', icon: 'info' },
  { id: 'photos', label: 'الصور', icon: 'star' },
];

const navFor = (role) => {
  if (role === 'player') return NAV_PLAYER;
  return NAV.filter((n) => (role === 'coach' ? ['dashboard', 'players', 'attendance'].includes(n.id) : true));
};

function parseHash() {
  const raw = location.hash.replace(/^#\/?/, '');
  const [path, qs] = raw.split('?');
  const [name, param] = path.split('/');
  return { name: name || 'dashboard', param: param || '', query: Object.fromEntries(new URLSearchParams(qs || '')) };
}

function actionBtn(nav, ic, label, aria) {
  return `<button class="icon-btn" data-nav="${nav}" aria-label="${aria}"><span class="icon-btn-glyph">${icon(ic)}</span><span class="icon-btn-label">${label}</span></button>`;
}

function header(view) {
  const scope = store.role === 'admin' ? 'كل الفروع' : store.branchName(store.user.branchId);
  let ribbon;
  if (store.mode === 'sheets' && store.loading) {
    ribbon = `<div class="demo-ribbon">${icon('clock') || icon('info')} جارٍ تحديث البيانات…</div>`;
  } else if (store.mode === 'sheets' && store.offline) {
    ribbon = `<button class="demo-ribbon demo-ribbon--warn" id="retry-ribbon" style="width:100%;border:0;font:inherit;cursor:pointer">${icon('alert')} تعذّر الوصول للبيانات — إعادة المحاولة</button>`;
  } else if (store.mode === 'sheets') {
    ribbon = `<div class="demo-ribbon demo-ribbon--ok">${icon('shield')} متصل — كل التعديلات بتتحفظ أونلاين<img class="aim-mini" src="./assets/brand/aim-logo-navy-96.png" alt="AIM" width="70" height="19" /></div>`;
  } else {
    ribbon = `<div class="demo-ribbon">${icon('info')} وضع تجريبي — بيانات محفوظة على هذا الجهاز</div>`;
  }
  return `
  <header class="app-header">
    <div class="header-row">
      ${crestSVG()}
      <div class="header-titles">
        <div class="header-eyebrow">LYON AIM ACADEMY</div>
        <div class="header-title">${view.title}</div>
        <div class="header-sub">
          <span class="pill pill--gold">${scope}</span>
          <span class="pill">${ROLE_LABEL[store.role] || ''}</span>
        </div>
      </div>
      <div class="header-actions">
        ${store.role === 'admin' ? actionBtn('registrations', 'users', 'الطلبات', 'طلبات التسجيل') : ''}
        ${store.role !== 'player' ? actionBtn('news', 'info', 'الأخبار', 'الأخبار') + actionBtn('photos', 'star', 'الصور', 'الصور') : ''}
        ${store.can('reports') ? actionBtn('reports', 'chart', 'التقارير', 'التقارير') : ''}
        ${store.can('collect') ? actionBtn('claims', 'wallet', 'الاشتراكات', 'اشتراكات الشهر') : ''}
        ${store.mode === 'sheets' && store.session ? `<button class="icon-btn" id="logout-btn" aria-label="خروج"><span class="icon-btn-glyph">⏻</span><span class="icon-btn-label">خروج</span></button>` : ''}
        ${actionBtn('settings', 'settings', 'الإعدادات', 'الإعدادات')}
      </div>
    </div>
  </header>
  ${ribbon}`;
}

function tabbar(active) {
  const items = navFor(store.role);
  return `<nav class="tabbar" style="grid-template-columns:repeat(${items.length},1fr)">
    ${items.map((n) => `
      <button class="tab ${active === n.id ? 'is-active' : ''}" data-nav="${n.id}">
        ${icon(n.icon)}<span>${n.label}</span>
      </button>`).join('')}
  </nav>`;
}

function render() {
  try { renderInner(); } catch (err) {
    console.error('render failed', err);
    const app = qs('#app');
    if (app) app.innerHTML = `<div class="login"><div><h1>Lyon Aim</h1><p class="sub">خطأ في العرض</p><div class="card" style="margin-top:12px">${(err && err.message) || err}</div><button class="btn btn--gold btn--block" id="retry" style="margin-top:12px">إعادة المحاولة</button></div></div>`;
    const r = document.querySelector('#retry');
    if (r) r.onclick = () => location.reload();
  }
}

function renderLogin() {
  const app = qs('#app');
  const setup = store.needsAdminSetup;
  app.innerHTML = `
  <div class="login">
    <div style="flex:1 1 auto">
      ${crestSVG('login-crest')}
      <h1>Lyon Aim Academy</h1>
      <p class="sub">${setup ? 'أول تشغيل — اعمل حساب المدير' : 'تسجيل الدخول'}</p>
      <form id="login-form" class="card" style="margin-top:18px;text-align:right">
        ${setup ? field({ label: 'الاسم', name: 'name', required: true, placeholder: 'اسمك' }) : ''}
        ${field({ label: 'الموبايل', name: 'phone', type: 'tel', inputmode: 'tel', required: true, placeholder: '01xxxxxxxxx' })}
        ${field({ label: 'الرقم السري', name: 'password', type: 'password', inputmode: 'numeric', required: true, placeholder: '٤ أرقام على الأقل' })}
        <button class="btn btn--gold btn--block" type="submit" style="margin-top:6px">${setup ? 'إنشاء حساب المدير' : 'دخول'}</button>
      </form>
      <p class="login-note">${setup ? 'ده أول مستخدم — هيبقى مدير النظام وله كل الصلاحيات.' : 'لو نسيت الرقم السري، كلّم مدير النظام.'}</p>
      ${store.offline ? `<div class="info-strip info-strip--red" style="margin-top:10px">${icon('alert')} تعذّر الوصول للبيانات — جرّب إعادة المحاولة</div>` : (store.checking ? `<p class="muted-note" style="margin-top:10px;text-align:center">جارٍ التحقق من الاتصال…</p>` : '')}
      <button class="btn btn--outline btn--block" id="login-register" style="margin-top:10px">سجّل نفسك (لاعب جديد)</button>
      <button class="btn btn--ghost btn--block" id="login-retry" style="margin-top:10px">إعادة المحاولة</button>
    </div>
    <div class="login-powered">
      <span class="login-powered__label">Powered by</span>
      <img class="aim-mark" src="./assets/brand/aim-logo-white-96.png" alt="AIM" width="176" height="48" />
    </div>
  </div>`;
  qs('#login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    const btn = e.target.querySelector('button[type="submit"]');
    btn.disabled = true;
    try {
      if (setup) await store.setupAdmin(d.name, d.phone, d.password);
      else await store.login(d.phone, d.password);
      render();
    } catch (err) {
      toast(err.message || 'تعذّر الدخول', 'error');
    } finally { btn.disabled = false; }
  });
  const retry = qs('#login-retry');
  if (retry) retry.onclick = () => { store.checkServer(); };
  const regBtn = qs('#login-register');
  if (regBtn) regBtn.onclick = () => openRegisterForm(store);
}

function renderInner() {
  const app = qs('#app');
  if (store.mode === 'sheets' && store.needsAuth) { renderLogin(); return; }
  if (store.error) { renderError(); return; }
  const route = parseHash();
  if (route.query.month) ctx.state.month = route.query.month;
  if (store.role === 'player' && !['player', 'news', 'photos'].includes(route.name)) route.name = 'player';
  if (store.role === 'player' && !store.my) store.loadPlayerData().catch(() => {});
  if (route.name === 'news' && !store.news.length) store.loadNews().catch(() => {});
  if (route.name === 'photos' && !store.photos.length) store.loadPhotos().catch(() => {});
  if (route.name === 'registrations') store.loadRegistrations().catch(() => {});
  if (route.name === 'claims') store.loadClaims().catch(() => {});
  if ((store.role === 'player' || route.name === 'news') && !store.events.length) store.loadEvents().catch(() => {});
  const screen = SCREENS[route.name] || (store.role === 'player' ? SCREENS.player : SCREENS.dashboard);
  const view = screen.render(ctx, route);
  app.innerHTML = header(view) + `<main class="page">${view.html}</main>` + tabbar(route.name);
  if (view.mount) view.mount(app);
  const rr = document.getElementById('retry-ribbon');
  if (rr) rr.onclick = () => store.loadRemote();
  const logoutBtn = document.getElementById('logout-btn');
  if (logoutBtn) logoutBtn.onclick = async () => { await store.logout(); render(); };
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function renderError() {
  const app = qs('#app');
  app.innerHTML = `
  <div class="login">
    <div style="flex:1 1 auto">
      ${crestSVG('login-crest')}
      <h1>Lyon Aim Academy</h1>
      <p class="sub">تعذّر الوصول للبيانات</p>
      <div class="card" style="margin-top:18px;background:rgba(255,255,255,.08);border-color:rgba(255,255,255,.16);color:#fff">
        <p style="font-size:12.5px;line-height:1.8">${store.error}</p>
      </div>
      <button class="btn btn--gold btn--block" id="retry" style="margin-top:14px">إعادة المحاولة</button>
      <button class="btn btn--ghost btn--block" id="to-demo" style="margin-top:10px">فتح الوضع التجريبي مؤقتًا</button>
      <p class="login-note">جرّب إعادة المحاولة بعد لحظات.</p>
    </div>
  </div>`;
  qs('#retry').onclick = () => location.reload();
  qs('#to-demo').onclick = async () => {
    const { setDemoForced } = await import('./config.js');
    setDemoForced(true);
    location.reload();
  };
}

document.addEventListener('click', (e) => {
  const nav = e.target.closest('[data-nav]');
  if (nav) location.hash = '#/' + nav.dataset.nav;
});

window.addEventListener('hashchange', render);

(async function boot() {
  store.onChange(() => render());
  try {
    await store.init();        /* sheets mode returns immediately */
  } catch (err) {
    console.error('init failed', err);
  }
  render();                    /* first paint — never waits on the network */
  window.__lyonaim = { store, ctx };   /* debug/test hook */
  /* مفيش Service Worker: أي نسخة قديمة متسجّلة بتتشال، والملفات بتيجي من الشبكة. */
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.getRegistrations().then((rs) => rs.forEach((r) => r.unregister())).catch(() => {});
  }
})();

export { ctx };
