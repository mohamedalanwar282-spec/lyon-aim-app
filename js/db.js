/* IndexedDB access — the only place that touches browser storage.
   كل العمليات بتتعمل جوه نفس الـ transaction عشان مايحصلش
   TransactionInactiveError لما نستخدم await. */
const DB_NAME = 'lyonaim-local';
const DB_VERSION = 1;
export const STORES = ['meta', 'branches', 'groups', 'players', 'subs', 'receipts', 'sessions', 'attendance', 'finance'];

let dbPromise = null;

function open() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      STORES.forEach((name) => {
        if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, { keyPath: 'id' });
      });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

async function run(name, mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    let t;
    try { t = db.transaction(name, mode); } catch (err) { reject(err); return; }
    const os = t.objectStore(name);
    let req;
    try { req = fn(os); } catch (err) { reject(err); return; }
    let out;
    if (req) req.onsuccess = () => { out = req.result; };
    t.oncomplete = () => resolve(out);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error || new Error('IDB transaction aborted'));
  });
}

export const idb = {
  all(name) { return run(name, 'readonly', (os) => os.getAll()); },
  get(name, id) { return run(name, 'readonly', (os) => os.get(id)); },
  async put(name, row) { await run(name, 'readwrite', (os) => os.put(row)); return row; },
  async putMany(name, rows) { await run(name, 'readwrite', (os) => { rows.forEach((r) => os.put(r)); return null; }); return rows.length; },
  async remove(name, id) { await run(name, 'readwrite', (os) => os.delete(id)); },
  async clear(name) { await run(name, 'readwrite', (os) => os.clear()); },
  async clearAll() { for (const name of STORES) await this.clear(name); },
};
