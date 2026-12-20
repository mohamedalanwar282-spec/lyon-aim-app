/* ==========================================================================
   Repository layer — the only place the app reads/writes persisted data.
   Today: LocalRepository (IndexedDB). Tomorrow: SupabaseRepository with the
   same method surface, so screens never change.
   ========================================================================== */
import { idb, STORES } from './db.js';
import { seedData, DEFAULT_SETTINGS } from './seed.js';

export class LocalRepository {
  constructor() { this.kind = 'local'; }

  async loadAll() {
    const [meta, branches, groups, players, subs, receipts, sessions, attendance, finance] = await Promise.all(
      STORES.map((s) => idb.all(s))
    );
    const app = meta.find((m) => m.id === 'app') || null;
    return {
      seeded: !!app?.seeded,
      settings: app?.settings || { ...DEFAULT_SETTINGS },
      counters: app?.counters || {},
      branches, groups, players, subs, receipts, sessions, attendance, finance,
    };
  }

  async seed() {
    const data = seedData();
    await idb.clearAll();
    await idb.put('meta', { id: 'app', seeded: true, demo: true, createdAt: new Date().toISOString(), settings: data.settings, counters: data.counters });
    await idb.putMany('branches', data.branches);
    await idb.putMany('groups', data.groups);
    await idb.putMany('players', data.players);
    await idb.putMany('subs', data.subs);
    await idb.putMany('receipts', data.receipts);
    await idb.putMany('sessions', data.sessions);
    await idb.putMany('attendance', data.attendance);
    await idb.putMany('finance', data.finance);
  }

  async resetToDemo() { await this.seed(); }

  async startEmpty() {
    const data = seedData();
    await idb.clearAll();
    await idb.put('meta', { id: 'app', seeded: true, demo: false, createdAt: new Date().toISOString(), settings: { ...DEFAULT_SETTINGS }, counters: {} });
    await idb.putMany('branches', data.branches);
    await idb.putMany('groups', data.groups);
  }

  async put(store, row) { return idb.put(store, row); }
  async putMany(store, rows) { return idb.putMany(store, rows); }
  async remove(store, id) { return idb.remove(store, id); }

  async saveSettings(settings, counters) {
    const app = (await idb.get('meta', 'app')) || { id: 'app', seeded: true };
    await idb.put('meta', { ...app, settings, counters });
  }

  async exportAll() {
    const all = await this.loadAll();
    return {
      app: 'lyon-aim-academy', format: 'backup', version: 1,
      exportedAt: new Date().toISOString(),
      data: {
        branches: all.branches, groups: all.groups, players: all.players, subs: all.subs,
        receipts: all.receipts, sessions: all.sessions, attendance: all.attendance,
        finance: all.finance, counters: all.counters, settings: all.settings,
      },
    };
  }

  async importAll(payload) {
    const d = payload?.data;
    if (!d || !Array.isArray(d.players) || !Array.isArray(d.branches)) throw new Error('ملف النسخة الاحتياطية غير صالح');
    await idb.clearAll();
    await idb.put('meta', { id: 'app', seeded: true, demo: false, importedAt: new Date().toISOString(), settings: d.settings || { ...DEFAULT_SETTINGS }, counters: d.counters || {} });
    const map = { branches: 'branches', groups: 'groups', players: 'players', subs: 'subs', receipts: 'receipts', sessions: 'sessions', attendance: 'attendance', finance: 'finance' };
    for (const [key, store] of Object.entries(map)) {
      if (Array.isArray(d[key]) && d[key].length) await idb.putMany(store, d[key]);
    }
    return true;
  }
}
