/* ==========================================================================
   SheetsRepository — talks to the Google Apps Script web app.
   Same surface as LocalRepository so screens never change.
   ========================================================================== */
import { ENV, sessionToken } from './config.js';

const s = (v) => (v === undefined || v === null ? '' : String(v));
const n = (v) => (v === '' || v === null || v === undefined ? 0 : Number(v));
const numOrNull = (v) => (v === '' || v === null || v === undefined ? null : Number(v));
const month = (v) => s(v).slice(0, 7);

/* رد السيرفر اللي معناه «محتاج تسجيل دخول» مش فشل اتصال: الاتصال شغال،
   بس الجلسة منتهية أو مش موجودة. */
export class AuthError extends Error {
  constructor(msg) { super(msg || 'مطلوب تسجيل الدخول'); this.name = 'AuthError'; this.code = 'auth'; }
}
const AUTH_RX = /(تسجيل الدخول|الجلسة منتهية|الحساب موقوف|الحساب موقوف أو محذوف|غير مسموح لك)/;
const asAuth = (err) => (err && err.code === 'auth') ? err : (AUTH_RX.test(String((err && err.message) || err)) ? new AuthError((err && err.message) || '') : err);
const day = (v) => s(v).slice(0, 10);

export class SheetsRepository {
  constructor(cfg = ENV) {
    this.kind = 'sheets';
    this.url = cfg.API_URL;
    this.session = '';
  }

  /* Apps Script answers /exec with a 302 to googleusercontent.com, and Safari
     drops the CORS headers on that hop ("Load failed"). For those URLs we go
     through our own same-origin /api proxy instead. */
  viaProxy() {
    try {
      const u = new URL(this.url);
      return /(^|\.)google\.com$/.test(u.hostname) && u.pathname.includes('/macros/s/');
    } catch (e) { return false; }
  }

  endpoint(query) {
    return `${this.url}${query ? `?${query}` : ''}`;
  }

  /* Safari can lose the CORS headers on Apps Script's redirect; if the direct
     call throws at the network level, try the same call through our own proxy. */
  async fetchWithFallback(url, init, query) {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 10000) : null;
    try {
      return await fetch(url, ctrl ? { ...init, signal: ctrl.signal } : init);
    } catch (err) {
      if (!this.viaProxy() || typeof location === 'undefined') throw err;
      const base = `${location.origin}/api?u=${encodeURIComponent(this.url)}`;
      return await fetch(query ? `${base}&${query}` : base, init);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  /* Safari refuses the cross-origin fetch when Apps Script's 302 to
     googleusercontent.com drops the CORS headers. JSONP sidesteps CORS
     entirely: a script tag, with the whole call (read or write) in the URL. */
  jsonp(action, payload = {}) {
    return new Promise((resolve, reject) => {
      const cb = 'la_cb_' + Math.random().toString(36).slice(2);
      const qs = new URLSearchParams({
        action,
        session: sessionToken(),
        payload: JSON.stringify(payload || {}),
        callback: cb,
      });
      const el = document.createElement('script');
      const timer = setTimeout(() => { done(); reject(new Error('انتهت مهلة الاتصال بالبيانات')); }, 10000);
      function done() { clearTimeout(timer); try { delete window[cb]; } catch (e) { window[cb] = undefined; } if (el.parentNode) el.parentNode.removeChild(el); }
      window[cb] = (body) => {
        done();
        if (body && body.ok) resolve(body.data);
        else reject(asAuth(new Error((body && body.error) || 'خطأ غير معروف من الشيت')));
      };
      el.onerror = () => { done(); reject(new Error('تعذّر الوصول للشيت')); };
      el.src = `${this.url}?${qs.toString()}`;
      document.head.appendChild(el);
    });
  }

  /* الكتابة بتروح POST بـtext/plain (من غير جلسة في الـURL). لو الشبكة رفضت
     (Safari بيقطع قراءة رد Apps Script بعد الـredirect)، بنرجع لـJSONP
     عشان التطبيق ما يقفش — بس الجلسة بتفضل في الرابط في الحالة دي بس. */
  async postJson(action, payload = {}) {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 10000) : null;
    let res;
    try {
      res = await fetch(this.url, {
        method: 'POST',
        redirect: 'follow',
        mode: 'cors',
        credentials: 'omit',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ session: sessionToken(), action, ...payload }),
        ...(ctrl ? { signal: ctrl.signal } : {}),
      });
    } catch (err) {
      throw new Error('تعذّر الاتصال بالبيانات');
    } finally {
      if (timer) clearTimeout(timer);
    }
    if (!res.ok) throw new Error(`تعذّر الوصول للبيانات (${res.status})`);
    let body;
    try { body = JSON.parse(await res.text()); } catch { throw new Error('رد غير متوقع من السيرفر'); }
    if (!body.ok) throw asAuth(new Error(body.error || 'خطأ غير معروف'));
    return body.data;
  }

  async request(action, payload = {}, method = 'POST') {
    if (!this.url) throw new Error('الإعدادات ناقصة — كلّم مدير النظام');
    if (method === 'POST') {
      try {
        return await this.postJson(action, payload);
      } catch (err) {
        if (err && err.code === 'auth') throw err;
        /* فشل شبكة/CORS — نكمل بـJSONP تحت */
      }
    }
    /* JSONP is the primary transport: no CORS, no preflight, works in Safari.
       A plain fetch is kept as the fallback if the script tag fails. */
    try {
      return await this.jsonp(action, payload);
    } catch (jsonpErr) {
      if (jsonpErr && jsonpErr.code === 'auth') throw jsonpErr;   // الاتصال شغال — الجلسة هي المشكلة
      /* مهلة عدّت: مفيش فايدة نجرب مسار تاني ونخلي المستخدم مستني — نرجّع الخطأ فورًا */
      if (jsonpErr && /مهلة/.test(String(jsonpErr.message))) throw new Error('السيرفر بطيء أو مش راد — جرّب إعادة المحاولة');
      // fall through to fetch below
    }
    let res;
    try {
    if (method === 'GET') {
      const qs = new URLSearchParams({ action, session: sessionToken(), ...payload });
      res = await this.fetchWithFallback(this.endpoint(qs.toString()), { method: 'GET', redirect: 'follow' }, qs.toString());
    } else {
      res = await this.fetchWithFallback(this.endpoint(''), {
        method: 'POST',
        redirect: 'follow',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ session: sessionToken(), action, ...payload }),
      }, '');
    }
    } catch (err) {
      throw new Error('تعذّر الاتصال بالشيت — جرّب تحديث الصفحة أو تأكد من الإنترنت');
    }
    if (!res.ok) throw new Error(`تعذّر الوصول للشيت (${res.status})`);
    const text = await res.text();
    let body;
    try { body = JSON.parse(text); } catch { throw new Error('رد غير متوقع من الشيت — تأكد من نشر الـ Web App للجميع'); }
    if (!body.ok) throw asAuth(new Error(body.error || 'خطأ غير معروف من الشيت'));
    return body.data;
  }

  async ping() { return this.request('ping', {}, 'GET'); }
  async login(phone, password) { return this.request('login', { phone, password }, 'POST'); }
  async setupAdmin(name, phone, password) { return this.request('setupAdmin', { name, phone, password }, 'POST'); }
  async logout() { try { return await this.request('logout', {}, 'POST'); } catch (e) { return null; } }
  async listUsers() { return this.request('listUsers', {}, 'GET'); }
  async saveUser(user) { return this.request('saveUser', { user }, 'POST'); }
  async setUserActive(id, active) { return this.request('setUserActive', { id, active }, 'POST'); }

  /* ---------- mappers ---------- */
  mapBranch = (r) => ({ id: s(r.id), name: s(r.name), short: s(r.short) || s(r.name), code: s(r.code), address: s(r.address), days: s(r.days) });
  mapGroup = (r) => ({ id: s(r.id), branchId: s(r.branch_id), name: s(r.name), year: n(r.year), coach: s(r.coach), days: s(r.days) });
  mapPlayer = (r) => ({
    id: s(r.id), fullName: s(r.full_name), birthYear: n(r.birth_year) || '', branchId: s(r.branch_id), groupId: s(r.group_id),
    guardianName: s(r.guardian_name), guardianPhone: s(r.guardian_phone), guardianRelation: s(r.guardian_relation),
    jerseyNo: numOrNull(r.jersey_no), status: s(r.status) || 'active', joinedAt: day(r.joined_at), note: s(r.note), category: s(r.category),
  });
  mapSub = (r) => ({
    id: s(r.id), playerId: s(r.player_id), branchId: s(r.branch_id), month: month(r.month),
    amount: n(r.amount), status: s(r.status) || 'due', dueDate: day(r.due_date), paidAt: day(r.paid_at) || null, receiptId: s(r.receipt_id) || null,
  });
  mapReceipt = (r) => ({
    id: s(r.id), no: s(r.no), serial: n(r.serial), branchId: s(r.branch_id), playerId: s(r.player_id),
    month: month(r.month), amount: n(r.amount), paidAt: day(r.paid_at), method: s(r.method), note: s(r.note), issuedBy: s(r.issued_by),
  });
  mapFinance = (r) => ({
    id: s(r.id), branchId: s(r.branch_id), kind: s(r.kind), category: s(r.category), amount: n(r.amount),
    date: day(r.date), month: month(r.date), description: s(r.description), method: s(r.method),
  });

  unmapPlayer = (p) => ({
    id: p.id, full_name: p.fullName, birth_year: p.birthYear, branch_id: p.branchId, group_id: p.groupId || '',
    guardian_name: p.guardianName, guardian_phone: p.guardianPhone, guardian_relation: p.guardianRelation,
    jersey_no: p.jerseyNo ?? '', status: p.status || 'active', joined_at: p.joinedAt || '', note: p.note || '', category: p.category || '',
  });
  unmapFinance = (f) => ({
    id: f.id, branch_id: f.branchId, kind: f.kind, category: f.category, amount: f.amount,
    date: f.date, description: f.description || '', method: f.method || 'نقدي',
  });
  unmapBranch = (b) => ({ id: b.id, name: b.name, short: b.short || b.name, code: b.code });
  unmapGroup = (g) => ({ id: g.id, branch_id: g.branchId, name: g.name, year: g.year, coach: g.coach || '', days: g.days || '' });

  /* ---------- load ---------- */
  async loadAll() {
    const d = await this.request('bootstrap', {}, 'GET');
    const attendanceRows = d.attendance || [];
    const sessions = {};
    attendanceRows.forEach((r) => {
      /* v2: الحضور مربوط بالفرع والتاريخ (مفيش مجموعات في الشيت) */
      const branchId = s(r.branch_id);
      const key = `${branchId}__${day(r.date)}`;
      if (!sessions[key]) {
        sessions[key] = { id: key, groupId: `g-${branchId}`, branchId, date: day(r.date), marked: true, coach: '' };
      }
      if (String(r.marked) !== 'true') sessions[key].marked = false;
    });
    const settings = d.settings || {};
    const prices = {};
    const rawPrices = d.prices || {};
    Object.keys(rawPrices).forEach((bid) => {
      const v = rawPrices[bid] || {};
      const entry = {};
      if (v.single) entry.single = Number(v.single);
      if (v.civil) entry.civil = Number(v.civil);
      if (v.military) entry.military = Number(v.military);
      if (Object.keys(entry).length) prices[bid] = entry;
    });
    return {
      seeded: true,
      settings: {
        role: 'admin', branchId: null,
        name: settings.academy_name || 'إدارة الأكاديمية',
        academyName: settings.academy_name || 'Lyon Aim Academy',
        prices,
        raw: settings,
      },
      counters: {},
      user: d.user || null,
      branches: (d.branches || []).map(this.mapBranch),
      groups: (d.groups || []).map(this.mapGroup),
      players: (d.players || []).map(this.mapPlayer),
      subs: (d.subscriptions || []).map(this.mapSub),
      receipts: (d.receipts || []).map(this.mapReceipt),
      sessions: Object.values(sessions),
      attendance: attendanceRows.map((r) => ({
        id: s(r.id), sessionId: `${s(r.branch_id)}__${day(r.date)}`, playerId: s(r.player_id), status: s(r.status), note: s(r.note),
      })),
      finance: (d.expenses || []).map(this.mapFinance),
    };
  }

  /* ---------- writes ---------- */
  async put(store, row) {
    switch (store) {
      case 'players': return this.request('savePlayer', { player: this.unmapPlayer(row) });
      case 'branches': return this.request('saveBranch', { branch: this.unmapBranch(row) });
      case 'groups': return this.request('saveGroup', { group: this.unmapGroup(row) });
      case 'finance': return this.request('addExpense', { expense: this.unmapFinance(row) });
      /* subscriptions/receipts are written server-side by `collect` */
      case 'subs':
      case 'receipts':
      case 'sessions':
      case 'attendance':
      default: return row;
    }
  }
  async putMany(store, rows) {
    if (store === 'attendance') return rows;
    for (const row of rows) await this.put(store, row);
    return rows;
  }
  async remove(store, id) {
    if (store === 'finance') return this.request('deleteExpense', { id });
    return null;
  }
  async playerData() { return this.request('playerData', {}); }
  async news() { return this.request('news', {}); }
  async saveNews(post) { return this.request('saveNews', { post }); }
  async deleteNews(id) { return this.request('deleteNews', { id }); }
  async photos() { return this.request('photos', {}); }
  async savePhoto(photo) { return this.request('savePhoto', { photo }); }
  async deletePhoto(id) { return this.request('deletePhoto', { id }); }
  async saveMyProfile(patch) { return this.request('saveMyProfile', patch); }
  async uploadReceipt(payload) { return this.request('uploadReceipt', payload); }
  async claims() { return this.request('claims', {}, 'GET'); }
  async claimPhoto(id) { return this.request('claimPhoto', { id }, 'GET'); }
  async confirmClaim(id) { return this.request('confirmClaim', { id }); }
  async rejectClaim(id, note) { return this.request('rejectClaim', { id, note }); }
  async events() { return this.request('events', {}, 'GET'); }
  async saveEvent(ev) { return this.request('saveEvent', { event: ev }); }
  async deleteEvent(id) { return this.request('deleteEvent', { id }); }
  async uploadImage(img) { return this.request('uploadMedia', { photo: img }); }
  async register(data) { return this.request('register', { ...data }); }
  async registrations() { return this.request('registrations', {}, 'GET'); }
  async registrationPhoto(id) { return this.request('registrationPhoto', { id }, 'GET'); }
  async acceptRegistration(data) { return this.request('acceptRegistration', { ...data }); }
  async rejectRegistration(data) { return this.request('rejectRegistration', { ...data }); }

  async saveAttendance({ groupId, date, branchId, rows }) {
    return this.request('saveAttendance', { groupId, date, branchId, rows });
  }
  async saveSettings(settings) {
    const payload = {};
    if (settings.prices !== undefined && settings.prices !== null) {
      Object.keys(settings.prices).forEach((bid) => {
        const v = settings.prices[bid] || {};
        if (v.single) payload[`price_${bid}`] = String(v.single);
        else payload[`price_${bid}`] = '';
        payload[`price_${bid}_civil`] = v.civil ? String(v.civil) : '';
        payload[`price_${bid}_military`] = v.military ? String(v.military) : '';
      });
    }
    if (settings.academyName !== undefined) payload.academy_name = settings.academyName;
    if (Object.keys(payload).length) await this.request('saveSettings', { settings: payload });
    return settings;
  }
  async saveBranch(branch) { return this.request('saveBranch', { branch: this.unmapBranch(branch) }); }
  async saveGroup(group) { return this.request('saveGroup', { group: this.unmapGroup(group) }); }

  async collect({ playerId, month: m, amount, method, note }) {
    const requestId = `${playerId}-${m}-${Date.now()}`;
    const receipt = await this.request('collect', {
      playerId, month: m, amount: Number(amount), method: method || 'نقدي', note: note || '', requestId,
      issuedBy: '',
    });
    return this.mapReceipt(receipt);
  }

  async exportAll() {
    const all = await this.loadAll();
    return {
      app: 'lyon-aim-academy', format: 'backup', version: 1, source: 'google-sheets',
      exportedAt: new Date().toISOString(),
      data: {
        branches: all.branches, groups: all.groups, players: all.players, subs: all.subs,
        receipts: all.receipts, sessions: all.sessions, attendance: all.attendance, finance: all.finance,
        counters: {}, settings: all.settings,
      },
    };
  }

  async importAll() {
    throw new Error('الاستيراد متاح في الوضع التجريبي فقط — بيانات الشيت تُعدَّل من الشيت نفسه.');
  }
}
