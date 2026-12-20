/* Demo dataset + reference lists (branches, groups, demo staff). */
import { pad2 } from './util.js';

export const BRANCHES = [
  { id: 'br-modern',   name: 'مدرسة مودرن',          short: 'مودرن',    code: 'MOD', address: 'المريوطية، هرم', days: 'الأحد والثلاثاء' },
  { id: 'br-future',   name: 'مدرسة فيوتشر بيونيرز', short: 'فيوتشر',   code: 'FUT', address: 'حدائق الأهرام', days: 'السبت والاثنين والأربعاء' },
  { id: 'br-insight',  name: 'مدرسة انسايت',         short: 'انسايت',   code: 'INS', address: 'حدائق أكتوبر', days: 'السبت والأربعاء' },
  { id: 'br-october',  name: 'نادي أكتوبر (٢)',      short: 'الفردوس',  code: 'OCT', address: 'الفردوس', days: 'الاثنين والخميس' },
  { id: 'br-pyramids', name: 'نادي بيراميدز بارك',   short: 'بيراميدز', code: 'PYR', address: 'حدائق أكتوبر', days: 'الخميس — قطاع الفرق' },
];

export const ROLE_LABEL = { admin: 'مدير النظام', branch_manager: 'إداري فرع', coach: 'مدرب', player: 'لاعب / ولي أمر' };
export const DEFAULT_SETTINGS = { role: 'admin', branchId: null, name: 'إدارة الأكاديمية', coachGroupId: null };

const rnd = (seed) => () => {
  seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const FIRST = ['يوسف','عمر','أحمد','مالك','حمزة','زياد','سيف','مروان','آدم','طه','خالد','أنس','بلال','ياسين','مؤمن','رامي','كريم','هشام','مازن','فؤاد','إياد','تيم','مريم','جنى','ليان','حلا','سلمى','ملك','ريتال','تالا','لارا','ياسمين','نور','هنا','مي'];
const FAMILY = ['عبد الرحمن','الشريف','مصطفى','حسن','إبراهيم','سامي','فتحي','عادل','رمضان','الجندي','شعبان','القاضي','منصور','عبد الله','صبري','غانم','الشامي','توفيق'];
const RELATION = ['الأب','الأم','ولي الأمر'];

export const GROUP_DEFS = [
  { id: 'g-far-2016', branchId: 'br-october', name: 'مواليد 2016', year: 2016, coach: 'كابتن أحمد', days: 'السبت والثلاثاء' },
  { id: 'g-far-2018', branchId: 'br-october', name: 'مواليد 2018', year: 2018, coach: 'كابتن أحمد', days: 'السبت والثلاثاء' },
  { id: 'g-far-girls', branchId: 'br-october', name: 'بنات 2017', year: 2017, coach: 'كابتن سارة', days: 'الجمعة' },
  { id: 'g-fut-2017', branchId: 'br-future', name: 'مواليد 2017', year: 2017, coach: 'كابتن مصطفى', days: 'الجمعة والسبت' },
  { id: 'g-fut-baby', branchId: 'br-future', name: 'Baby Kids 2020', year: 2020, coach: 'كابتن سارة', days: 'الجمعة' },
  { id: 'g-ins-2015', branchId: 'br-insight', name: 'مواليد 2015', year: 2015, coach: 'كابتن مصطفى', days: 'السبت' },
  { id: 'g-ins-2019', branchId: 'br-insight', name: 'مواليد 2019', year: 2019, coach: 'كابتن سارة', days: 'الخميس' },
  { id: 'g-mod-2016', branchId: 'br-modern', name: 'مواليد 2016', year: 2016, coach: 'كابتن مصطفى', days: 'السبت' },
  { id: 'g-mod-girls', branchId: 'br-modern', name: 'بنات 2018', year: 2018, coach: 'كابتن هدى', days: 'الجمعة' },
];

const MONTHS = ['2026-10', '2026-11', '2026-12'];
const SESSION_DATES = ['2026-12-01','2026-12-03','2026-12-05','2026-12-08','2026-12-10','2026-12-12','2026-12-15','2026-12-17','2026-12-19'];
const PAY_RATE = { '2026-10': 0.95, '2026-11': 0.88, '2026-12': 0.71 };

export function seedData() {
  const r = rnd(20261220);
  const players = [];
  let pIdx = 0;
  GROUP_DEFS.forEach((g, gi) => {
    const size = g.name.includes('Baby') ? 8 : 9 + Math.floor(r() * 4);
    for (let i = 0; i < size; i++) {
      const first = FIRST[(pIdx * 5 + gi * 3) % FIRST.length];
      const fam = FAMILY[(pIdx * 7 + gi) % FAMILY.length];
      players.push({
        id: `p-${String(++pIdx).padStart(3, '0')}`,
        fullName: `${first} ${fam}`,
        birthYear: g.year,
        branchId: g.branchId,
        groupId: g.id,
        guardianName: `${FIRST[(pIdx * 3) % 22]} ${fam}`,
        guardianPhone: `010${String(20000000 + pIdx * 137 + gi * 11).slice(0, 8)}`,
        guardianRelation: RELATION[pIdx % 3],
        jerseyNo: (pIdx * 3) % 99 + 1,
        joinedAt: `2026-${pad2(1 + (pIdx % 9))}-${pad2(1 + (pIdx % 27))}`,
        status: 'active',
        isDemo: true,
        note: '',
      });
    }
  });

  const subs = [];
  const receipts = [];
  const counters = {};
  MONTHS.forEach((month, mi) => {
    players.forEach((p) => {
      const rate = PAY_RATE[month] + (mi === 2 && p.branchId === 'br-october' ? 0.08 : 0);
      const paid = r() < rate;
      const amount = p.groupId.includes('girls') ? 800 : 900;
      const id = `s-${month}-${p.id}`;
      const paidAt = paid ? `${month}-${pad2(4 + Math.floor(r() * 14))}` : null;
      const sub = { id, playerId: p.id, branchId: p.branchId, month, amount, status: paid ? 'paid' : 'due', dueDate: `${month}-05`, paidAt, receiptId: null, isDemo: true };
      if (paid) {
        const branch = BRANCHES.find((b) => b.id === p.branchId);
        const key = `${branch.code}-2026`;
        counters[key] = (counters[key] || 0) + 1;
        const serial = counters[key];
        const receipt = {
          id: `r-${id}`, no: `LA-${branch.code}-2026-${String(serial).padStart(4, '0')}`,
          serial, branchId: p.branchId, playerId: p.id, month, amount, paidAt,
          method: r() > 0.75 ? 'تحويل / محفظة' : 'نقدي', issuedBy: 'إدارة الفرع', isDemo: true,
        };
        receipts.push(receipt);
        sub.receiptId = receipt.id;
      }
      subs.push(sub);
    });
  });

  const sessions = [];
  const attendance = [];
  GROUP_DEFS.forEach((g) => {
    const roster = players.filter((p) => p.groupId === g.id);
    SESSION_DATES.forEach((date, si) => {
      const isLast = si === SESSION_DATES.length - 1;
      const sid = `ses-${g.id}-${date}`;
      sessions.push({ id: sid, groupId: g.id, branchId: g.branchId, date, coach: g.coach, isDemo: true, marked: !(isLast && (g.id === 'g-far-2016' || g.id === 'g-fut-2017')) });
      roster.forEach((p) => {
        const x = r();
        const status = x > 0.9 ? 'absent' : x > 0.84 ? 'late' : x > 0.82 ? 'excused' : 'present';
        attendance.push({ id: `att-${sid}-${p.id}`, sessionId: sid, playerId: p.id, status, isDemo: true });
      });
    });
  });

  const finance = [];
  BRANCHES.forEach((b, bi) => {
    ['2026-11', '2026-12'].forEach((month) => {
      const rows = [
        { kind: 'expense', category: 'ملعب ومرافق', amount: 3200 + bi * 250, description: 'إيجار الملعب الشهري' },
        { kind: 'expense', category: 'مكافآت الجهاز الفني', amount: 4000 + bi * 150, description: 'مكافآت المدربين' },
        { kind: 'expense', category: 'كرات وأدوات', amount: 850 + bi * 60, description: 'مستلزمات تدريب' },
        { kind: 'income', category: 'رسوم تسجيل', amount: 900 + bi * 100, description: 'رسوم تسجيل لاعبين جدد' },
      ];
      if (month === '2026-12' && bi % 2 === 0) rows.push({ kind: 'income', category: 'أطقم ومعدات', amount: 2400, description: 'بيع أطقم تدريب' });
      if (month === '2026-12' && bi === 0) rows.push({ kind: 'income', category: 'حفل ختام الدوري', amount: 5000, description: 'رسوم حفل ختام الدوري' });
      rows.forEach((row, i) => finance.push({
        id: `f-${b.id}-${month}-${i}`, branchId: b.id, month, date: `${month}-${pad2(3 + i * 4)}`,
        ...row, method: row.kind === 'income' ? 'نقدي' : 'تحويل بنكي', isDemo: true,
      }));
    });
  });

  return {
    version: 3, demo: true, generatedAt: new Date().toISOString(),
    branches: BRANCHES, groups: GROUP_DEFS, players, subs, receipts, sessions, attendance, finance,
    counters, settings: { ...DEFAULT_SETTINGS },
  };
}
