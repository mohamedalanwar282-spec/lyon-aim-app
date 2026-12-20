/* ==========================================================================
   Store — in-memory snapshot + write-through to the repository.
   Repository is chosen by config: Supabase (cloud) or IndexedDB (demo).
   Screens never touch storage directly.
   ========================================================================== */
import { uid, todayISO } from './util.js';
import { LocalRepository } from './repository.js';
import { SheetsRepository } from './sheets.js';
import { mode, ENV, saveConnection, setDemoForced, getSession, setSession, sessionToken } from './config.js';
import { DEFAULT_SETTINGS, ROLE_LABEL, BRANCHES, GROUP_DEFS } from './seed.js';

export { ROLE_LABEL, BRANCHES, GROUP_DEFS };

const EMPTY_STATE = { branches: BRANCHES, groups: GROUP_DEFS, players: [], subs: [], receipts: [], sessions: [], attendance: [], finance: [] };

class Store {
  constructor() {
    this.mode = mode;                                   // 'cloud' | 'demo'
    this.repo = mode === 'sheets' ? new SheetsRepository(ENV) : new LocalRepository();
    this.state = { ...EMPTY_STATE };
    this.settings = { ...DEFAULT_SETTINGS };
    this.counters = {};
    this.needsAuth = false;
    this.needsAdminSetup = false;
    this.my = null;
    this.news = [];
    this.photos = [];
    this.registrations = [];
    this.events = [];
    this.claims = [];
    this.session = getSession();
    this.error = '';
    this.loading = false;
    this.offline = false;
    this.reachable = true;
    this.checking = false;
    this.offlineError = '';
    this.listeners = new Set();
    this._queue = Promise.resolve();
  }

  async init() {
    /* Sheets mode never blocks the first paint: the UI comes up with the empty
       skeleton and the sheet loads in the background. */
    if (this.mode === 'sheets') {
      if (!sessionToken()) {
        /* مفيش جلسة: بنعرض شاشة الدخول فورًا، والتحقق من السيرفر بيكمل في الخلفية.
           (ما ينفعش الشاشة تفضل فاضية مستنية رد الشبكة.) */
        this.needsAuth = true;
        this.checkServer();
        return this;
      }
      this.state = { ...EMPTY_STATE };
      this.settings = { ...DEFAULT_SETTINGS };
      this.prices = this.settings.prices || {};
      this.loading = true;
      this.loadRemote();
      return this;
    }
    let all;
    try {
      all = await this.repo.loadAll();
    } catch (err) {
      this.error = err.message;
      all = { seeded: false, settings: {}, needAuth: false, ...EMPTY_STATE };
    }
    if (this.mode === 'demo' && !all.seeded) {
      await this.repo.seed();
      all = await this.repo.loadAll();
    }
    this.state = {
      branches: all.branches?.length ? all.branches : BRANCHES,
      groups: all.groups?.length ? all.groups : GROUP_DEFS,
      players: all.players || [], subs: all.subs || [], receipts: all.receipts || [],
      sessions: all.sessions || [], attendance: all.attendance || [], finance: all.finance || [],
    };
    this.settings = { ...DEFAULT_SETTINGS, ...(all.settings || {}) };
    this.prices = this.settings.prices || {};
    this.counters = all.counters || {};
    this.needsAuth = false;
    return this;
  }

  async login(phone, password) {
    const r = await this.repo.login(phone, password);
    setSession({ token: r.token, user: r.user, expiresAt: r.expires_at });
    this.session = getSession();
    this.needsAuth = false;
    this.loading = true;
    this.emit();
    await this.loadRemote();
    return r.user;
  }

  async setupAdmin(name, phone, password) {
    const r = await this.repo.setupAdmin(name, phone, password);
    setSession({ token: r.token, user: r.user, expiresAt: r.expires_at });
    this.session = getSession();
    this.needsAuth = false;
    this.needsAdminSetup = false;
    await this.loadRemote();
    return r.user;
  }

  async logout() {
    try { await this.repo.logout(); } catch (e) { /* ignore */ }
    setSession(null);
    this.session = null;
    this.needsAuth = true;
    this.state = { ...EMPTY_STATE };
    this.emit();
  }

  /* فحص السيرفر من غير ما نعلّق الواجهة: بيعرفنا هل فيه مستخدمين (أول تشغيل)
     وهل السيرفر راد أصلًا. أي رد — حتى «مطلوب تسجيل الدخول» — معناه الاتصال شغال. */
  async checkServer() {
    this.checking = true;
    this.emit();
    try {
      const ping = await this.repo.ping();
      this.needsAdminSetup = !!ping.needsAdmin;
      this.reachable = true;
      this.offline = false;
      this.offlineError = '';
    } catch (err) {
      if (err && err.code === 'auth') {
        this.reachable = true;
        this.offline = false;
      } else {
        this.reachable = false;
        this.offline = true;
        this.offlineError = (err && err.message) || 'تعذّر الوصول للبيانات';
      }
    } finally {
      this.checking = false;
      this.emit();
    }
  }

  async loadRemote() {
    if (this.mode !== 'sheets') return;
    this.loading = true;
    this.offline = false;
    this.offlineError = '';
    this.emit();
    try {
      const all = await this.repo.loadAll();
      this.state = {
        branches: all.branches?.length ? all.branches : BRANCHES,
        groups: all.groups?.length ? all.groups : GROUP_DEFS,
        players: all.players || [], subs: all.subs || [], receipts: all.receipts || [],
        sessions: all.sessions || [], attendance: all.attendance || [], finance: all.finance || [],
      };
      this.settings = { ...DEFAULT_SETTINGS, ...(all.settings || {}) };
      if (all.user) {
        const map = { manager: 'admin', branch_admin: 'branch_manager', coach: 'coach', player: 'player' };
        this.settings.role = map[all.user.role] || 'coach';
        this.settings.branchId = all.user.branch_id || null;
        this.settings.name = all.user.name || this.settings.name;
        this.settings.userName = all.user.name || '';
        this.settings.playerId = all.user.player_id || '';
      }
      this.prices = this.settings.prices || {};
      this.counters = all.counters || {};
      this.offline = false;
    } catch (err) {
      if (err && err.code === 'auth') {
        /* السيرفر رد (يعني الاتصال شغال) بس الجلسة انتهت أو مش صالحة:
           بنمسح الجلسة ونروح لشاشة الدخول — مش رسالة «غير متصل». */
        setSession(null);
        this.session = null;
        this.needsAuth = true;
        this.offline = false;
        this.offlineError = '';
        this.state = { ...EMPTY_STATE };
        try {
          const ping = await this.repo.ping();
          this.needsAdminSetup = !!ping.needsAdmin;
        } catch (e) { /* ignore */ }
        return;
      }
      this.offline = true;
      this.offlineError = (err && err.message) || 'تعذّر الوصول للبيانات';
    } finally {
      this.loading = false;
      this.emit();
    }
  }

  /* بوابة اللاعب: بياناته هو بس */
  async loadPlayerData() {
    if (this.role !== 'player') return null;
    const d = await this.repo.playerData();
    this.my = d;
    this.emit();
    return d;
  }
  async loadNews() {
    const d = await this.repo.news();
    this.news = (d && d.posts) || [];
    this.emit();
    return this.news;
  }
  async loadPhotos() {
    const d = await this.repo.photos();
    this.photos = (d && d.photos) || [];
    this.emit();
    return this.photos;
  }

  async loadClaims() {
    const d = await this.repo.claims();
    this.claims = (d && d.claims) || [];
    this.emit();
    return this.claims;
  }

  async loadEvents() {
    const d = await this.repo.events();
    this.events = (d && d.events) || [];
    this.emit();
    return this.events;
  }

  async loadRegistrations() {
    const d = await this.repo.registrations();
    this.registrations = (d && d.requests) || [];
    this.emit();
    return this.registrations;
  }

  async connect(url) {
    saveConnection(url);
    location.reload();
  }
  async useDemo() {
    setDemoForced(true);
    location.reload();
  }

  q(fn) { this._queue = this._queue.then(fn).catch((e) => console.error('[store] write failed', e)); return this._queue; }
  flush() { return this._queue; }
  onChange(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  emit() { this.listeners.forEach((fn) => fn()); }

  get user() { return this.settings; }
  get role() { return this.settings.role || 'admin'; }
  saveSettings(patch) {
    if (this.mode === 'sheets' && (patch.role || patch.branchId)) return this.settings;
    this.settings = { ...this.settings, ...patch };
    if (this.role !== 'admin' && !this.settings.branchId) this.settings.branchId = this.state.branches[0]?.id;
    this.q(() => this.repo.saveSettings(this.settings, this.counters));
    this.emit();
    return this.settings;
  }
  scopeBranchIds() {
    if (this.role === 'admin') return this.state.branches.map((b) => b.id);
    return [this.settings.branchId || this.state.branches[0]?.id];
  }
  can(what) {
    const role = this.role;
    const rules = {
      managePlayers: ['admin', 'branch_manager'],
      collect: ['admin', 'branch_manager'],
      finance: ['admin', 'branch_manager'],
      reports: ['admin', 'branch_manager'],
      attendance: ['admin', 'branch_manager', 'coach'],
      allBranches: ['admin'],
      importData: ['admin', 'branch_manager', 'coach'],
      news: ['admin'],
      photos: ['admin'],
    };
    return (rules[what] || []).includes(role);
  }
  branch(id) { return this.state.branches.find((b) => b.id === id) || null; }
  branchName(id) { return this.branch(id)?.short || '—'; }
  group(id) { return this.state.groups.find((g) => g.id === id) || null; }
  visibleGroups() { return this.state.groups.filter((g) => this.scopeBranchIds().includes(g.branchId)); }
  visiblePlayers() { return this.state.players.filter((p) => this.scopeBranchIds().includes(p.branchId)); }

  /* players */
  players({ q = '', branchId = '', groupId = '', status = 'active' } = {}) {
    const term = q.trim();
    return this.visiblePlayers()
      .filter((p) => (!status || p.status === status))
      .filter((p) => (!branchId || p.branchId === branchId))
      .filter((p) => (!groupId || p.groupId === groupId))
      .filter((p) => !term || p.fullName.includes(term) || p.guardianName.includes(term) || p.guardianPhone.includes(term))
      .sort((a, b) => a.fullName.localeCompare(b.fullName, 'ar'));
  }
  player(id) { return this.state.players.find((p) => p.id === id) || null; }
  async savePlayer(data) {
    if (!this.can('managePlayers')) throw new Error('هذا الإجراء غير متاح في دور العرض الحالي');
    const branchId = this.role === 'branch_manager' ? this.scopeBranchIds()[0] : data.branchId;
    if (!this.scopeBranchIds().includes(branchId)) throw new Error('الفرع خارج النطاق المحدد');
    let saved;
    if (data.id) {
      const p = this.player(data.id);
      if (!p) throw new Error('اللاعب غير موجود');
      Object.assign(p, data, { branchId });
      saved = p;
    } else {
      const newId = data.id || uid('p');
      saved = { status: 'active', joinedAt: todayISO(), note: '', jerseyNo: '', guardianRelation: 'الأب', ...data, id: newId, branchId };
      this.state.players.push(saved);
    }
    await this.q(() => this.repo.put('players', saved));
    this.emit();
    return saved;
  }
  async archivePlayer(id) {
    const p = this.player(id);
    if (!p) return;
    p.status = 'archived';
    await this.q(() => this.repo.put('players', p));
    this.emit();
  }

  /* subscriptions */
  subFor(playerId, month) { return this.state.subs.find((s) => s.playerId === playerId && s.month === month) || null; }

  /* السعر من فرع اللاعب؛ ولو الفرع له فئتان (مدني/عسكري) فمن فئة اللاعب.
     فئة فاضية = needsCategory عشان شاشة التحصيل تسأل. */
  priceFor(branchId, category) {
    const p = (this.prices || {})[branchId] || {};
    const cat = String(category || '').trim();
    if (p.civil || p.military) {
      if (cat === 'مدني' && p.civil) return { amount: p.civil, needsCategory: false };
      if (cat === 'عسكري' && p.military) return { amount: p.military, needsCategory: false };
      return { amount: null, needsCategory: true, civil: p.civil || null, military: p.military || null };
    }
    if (p.single) return { amount: p.single, needsCategory: false };
    return { amount: null, needsCategory: false, missing: true };
  }

  ensureSub(playerId, month) {
    const existing = this.subFor(playerId, month);
    if (existing) return existing;
    const p = this.player(playerId);
    const price = this.priceFor(p.branchId, p.category);
    const sub = {
      id: `s-${month}-${playerId}`, playerId, branchId: p.branchId, month,
      amount: price.amount || 0,
      needsCategory: price.needsCategory,
      priceOptions: price.needsCategory ? { civil: price.civil, military: price.military } : null,
      priceMissing: !!price.missing,
      status: 'due', dueDate: `${month}-05`, paidAt: null, receiptId: null,
    };
    /* صفوف «مستحق» الافتراضية تفضل في الذاكرة فقط — ماينفعش نكتب
       مئات الصفوف في التخزين كل مرة نفتح الشاشة. بتتكتب فعليًا وقت التحصيل. */
    this.state.subs.push(sub);
    return sub;
  }
  subs(month, { branchId = '', groupId = '', status = '', q = '' } = {}) {
    const term = q.trim();
    return this.visiblePlayers()
      .filter((p) => (!branchId || p.branchId === branchId))
      .filter((p) => (!groupId || p.groupId === groupId))
      .filter((p) => !term || p.fullName.includes(term) || p.guardianName.includes(term))
      .map((p) => ({ player: p, sub: this.ensureSub(p.id, month) }))
      .filter(({ sub }) => !status || sub.status === status);
  }
  async collect({ playerId, month, amount, method = 'نقدي', note = '' }) {
    if (!this.can('collect')) throw new Error('التحصيل غير متاح في دور العرض الحالي');
    const p = this.player(playerId);
    if (!p) throw new Error('اللاعب غير موجود');
    const existing = this.subFor(playerId, month);
    if (existing && existing.status === 'paid') throw new Error('اشتراك هذا الشهر محصّل بالفعل');
    const value = Number(amount);
    if (!(value > 0)) throw new Error('المبلغ غير صحيح');

    if (this.mode === 'sheets') {
      const receipt = await this.repo.collect({ playerId, month, amount: value, method, note });
      const sub = existing || this.ensureSub(playerId, month);
      sub.status = 'paid'; sub.paidAt = receipt.paidAt; sub.receiptId = receipt.id; sub.amount = receipt.amount;
      this.state.receipts.push(receipt);
      this.emit();
      return receipt;
    }

    const sub = existing || this.ensureSub(playerId, month);
    const branch = this.branch(sub.branchId);
    const key = `${branch.code}-${month.slice(0, 4)}`;
    this.counters[key] = (this.counters[key] || 0) + 1;
    const serial = this.counters[key];
    const receipt = {
      id: uid('r'), no: `LA-${branch.code}-${month.slice(0, 4)}-${String(serial).padStart(4, '0')}`,
      serial, branchId: sub.branchId, playerId, month, amount: value, paidAt: todayISO(),
      method, issuedBy: this.settings.name || 'الإدارة', note,
    };
    sub.status = 'paid'; sub.paidAt = receipt.paidAt; sub.receiptId = receipt.id; sub.amount = value;
    this.state.receipts.push(receipt);
    await this.q(async () => {
      await this.repo.put('subs', sub);
      await this.repo.put('receipts', receipt);
      await this.repo.saveSettings(this.settings, this.counters);
    });
    this.emit();
    return receipt;
  }
  receipt(id) { return this.state.receipts.find((r) => r.id === id) || null; }
  receipts({ branchId = '', month = '' } = {}) {
    return this.state.receipts
      .filter((r) => this.scopeBranchIds().includes(r.branchId))
      .filter((r) => (!branchId || r.branchId === branchId))
      .filter((r) => (!month || r.month === month))
      .sort((a, b) => (a.paidAt < b.paidAt ? 1 : -1));
  }

  /* attendance */
  sessions({ groupId = '', branchId = '', month = '' } = {}) {
    const allowed = this.visibleGroups().map((g) => g.id);
    return this.state.sessions
      .filter((s) => allowed.includes(s.groupId))
      .filter((s) => (!groupId || s.groupId === groupId))
      .filter((s) => (!branchId || s.branchId === branchId))
      .filter((s) => (!month || s.date.startsWith(month)))
      .sort((a, b) => (a.date < b.date ? 1 : -1));
  }
  session(id) { return this.state.sessions.find((s) => s.id === id) || null; }
  sessionFor(groupId, date) { return this.state.sessions.find((s) => s.groupId === groupId && s.date === date) || null; }
  async createSession({ groupId, date }) {
    if (!this.can('attendance')) throw new Error('غير متاح في دور العرض الحالي');
    const existing = this.sessionFor(groupId, date);
    if (existing) return existing;
    const g = this.group(groupId);
    const s = { id: uid('ses'), groupId, branchId: g.branchId, date, coach: g.coach, marked: false };
    this.state.sessions.push(s);
    const rows = this.visiblePlayers().filter((p) => p.groupId === groupId).map((p) => ({ id: `att-${s.id}-${p.id}`, sessionId: s.id, playerId: p.id, status: 'present' }));
    this.state.attendance.push(...rows);
    if (this.mode === 'demo') await this.q(async () => { await this.repo.put('sessions', s); await this.repo.putMany('attendance', rows); });
    this.emit();
    return s;
  }
  attendanceFor(sessionId) { return this.state.attendance.filter((a) => a.sessionId === sessionId); }
  async saveAttendance(sessionId, records) {
    if (!this.can('attendance')) throw new Error('غير متاح في دور العرض الحالي');
    const s = this.session(sessionId);
    if (!s) throw new Error('التدريب غير موجود');
    const changed = [];
    records.forEach((rec) => {
      let row = this.state.attendance.find((a) => a.sessionId === sessionId && a.playerId === rec.playerId);
      if (!row) { row = { id: uid('att'), sessionId, playerId: rec.playerId, status: rec.status, note: '' }; this.state.attendance.push(row); }
      row.status = rec.status; row.note = rec.note || '';
      changed.push(row);
    });
    s.marked = true;
    if (this.mode === 'sheets' && this.repo.saveAttendance) {
      await this.repo.saveAttendance({
        groupId: s.groupId, date: s.date, branchId: s.branchId,
        rows: changed.map((r) => ({ playerId: r.playerId, status: r.status, note: r.note || '' })),
      });
    } else {
      await this.q(async () => { await this.repo.putMany('attendance', changed); await this.repo.put('sessions', s); });
    }
    this.emit();
  }

  /* finance */
  finance(month, { branchId = '' } = {}) {
    if (!this.can('finance')) return [];
    return this.state.finance
      .filter((f) => this.scopeBranchIds().includes(f.branchId))
      .filter((f) => (!branchId || f.branchId === branchId))
      .filter((f) => (!month || f.month === month))
      .sort((a, b) => (a.date < b.date ? 1 : -1));
  }
  async addFinance(entry) {
    if (!this.can('finance')) throw new Error('غير متاح في دور العرض الحالي');
    const branchId = this.role === 'branch_manager' ? this.scopeBranchIds()[0] : entry.branchId;
    if (!(Number(entry.amount) > 0)) throw new Error('المبلغ غير صحيح');
    const row = {
      id: uid('f'), branchId, month: entry.date.slice(0, 7), date: entry.date,
      kind: entry.kind, category: entry.category, amount: Number(entry.amount),
      description: entry.description || '', method: entry.method || 'نقدي',
    };
    this.state.finance.push(row);
    await this.q(() => this.repo.put('finance', row));
    this.emit();
    return row;
  }
  async removeFinance(id) {
    this.state.finance = this.state.finance.filter((f) => f.id !== id);
    await this.q(() => this.repo.remove('finance', id));
    this.emit();
  }

  /* reports */
  branchSummary(month, branchId) {
    const players = this.state.players.filter((p) => p.branchId === branchId && p.status === 'active');
    const subs = this.state.subs.filter((s) => s.branchId === branchId && s.month === month);
    const paid = subs.filter((s) => s.status === 'paid');
    const expected = subs.reduce((sum, s) => sum + s.amount, 0);
    const collected = paid.reduce((sum, s) => sum + s.amount, 0);
    const fin = this.state.finance.filter((f) => f.branchId === branchId && f.month === month);
    const otherIncome = fin.filter((f) => f.kind === 'income').reduce((s, f) => s + f.amount, 0);
    const expenses = fin.filter((f) => f.kind === 'expense').reduce((s, f) => s + f.amount, 0);
    const overdueSubs = this.state.subs.filter((s) => s.branchId === branchId && s.month < month && s.status !== 'paid');
    const att = this.state.attendance.filter((a) => {
      const ses = this.state.sessions.find((x) => x.id === a.sessionId);
      return ses && ses.branchId === branchId && ses.date.startsWith(month);
    });
    const present = att.filter((a) => a.status === 'present' || a.status === 'late').length;
    return {
      branchId, branchName: this.branchName(branchId), players: players.length,
      subsDue: subs.length, subsPaid: paid.length, expected, collected,
      outstanding: expected - collected, collectionRate: expected ? Math.round((collected / expected) * 100) : 0,
      otherIncome, expenses, net: collected + otherIncome - expenses,
      overdueCount: overdueSubs.length, overdueAmount: overdueSubs.reduce((s, x) => s + x.amount, 0),
      attendanceRate: att.length ? Math.round((present / att.length) * 100) : 0,
    };
  }
  allBranches(month) {
    const ids = this.role === 'admin' ? this.state.branches.map((b) => b.id) : this.scopeBranchIds();
    return ids.map((id) => this.branchSummary(month, id));
  }
  totals(month) {
    const rows = this.allBranches(month);
    return rows.reduce((t, r) => ({
      players: t.players + r.players, subsDue: t.subsDue + r.subsDue, subsPaid: t.subsPaid + r.subsPaid,
      expected: t.expected + r.expected, collected: t.collected + r.collected,
      outstanding: t.outstanding + r.outstanding, otherIncome: t.otherIncome + r.otherIncome,
      expenses: t.expenses + r.expenses, net: t.net + r.net,
      overdueCount: t.overdueCount + r.overdueCount, overdueAmount: t.overdueAmount + r.overdueAmount,
      attendanceRate: rows.length ? Math.round(rows.reduce((s, x) => s + x.attendanceRate, 0) / rows.length) : 0,
    }), { players: 0, subsDue: 0, subsPaid: 0, expected: 0, collected: 0, outstanding: 0, otherIncome: 0, expenses: 0, net: 0, overdueCount: 0, overdueAmount: 0, attendanceRate: 0 });
  }
  monthlySeries(months) {
    return months.map((m) => {
      const rows = this.allBranches(m);
      return { month: m, collected: rows.reduce((s, r) => s + r.collected, 0), expenses: rows.reduce((s, r) => s + r.expenses, 0) };
    });
  }

  /* branches, groups, prices */
  async saveBranch(branch) {
    const exists = this.branch(branch.id);
    const row = { id: branch.id || uid('br'), name: branch.name, short: branch.short || branch.name, code: branch.code };
    if (exists) Object.assign(exists, row);
    else this.state.branches.push(row);
    if (this.mode === 'demo') await this.q(() => this.repo.put('branches', row));
    else await this.repo.saveBranch(row);
    this.emit();
    return row;
  }
  async saveGroup(group) {
    const exists = this.group(group.id);
    const row = { id: group.id || uid('g'), branchId: group.branchId, name: group.name, year: Number(group.year) || null, coach: group.coach || '', days: group.days || '' };
    if (exists) Object.assign(exists, row);
    else this.state.groups.push(row);
    if (this.mode === 'demo') await this.q(() => this.repo.put('groups', row));
    else await this.repo.saveGroup(row);
    this.emit();
    return row;
  }
  async savePrices(pricesMap) {
    const clean = {};
    Object.keys(pricesMap || {}).forEach((bid) => {
      const v = pricesMap[bid] || {};
      const entry = {};
      if (Number(v.single) > 0) entry.single = Number(v.single);
      if (Number(v.civil) > 0) entry.civil = Number(v.civil);
      if (Number(v.military) > 0) entry.military = Number(v.military);
      clean[bid] = entry;
    });
    this.prices = clean;
    this.settings.prices = clean;
    await this.repo.saveSettings({ prices: clean });
    this.emit();
    return this.prices;
  }

  /* backup */
  async exportBackup() { await this.flush(); return this.repo.exportAll(); }
  async importBackup(payload) {
    if (this.mode !== 'demo') throw new Error('الاستيراد متاح في الوضع التجريبي فقط');
    await this.repo.importAll(payload);
    await this.init();
    this.emit();
  }
  async resetDemo() {
    if (this.mode !== 'demo') throw new Error('غير متاح في وضع الشيت');
    await this.repo.resetToDemo(); await this.init(); this.emit();
  }
  async startEmpty() {
    if (this.mode !== 'demo') throw new Error('غير متاح في وضع الشيت');
    await this.repo.startEmpty(); await this.init(); this.emit();
  }
}

export const store = new Store();
