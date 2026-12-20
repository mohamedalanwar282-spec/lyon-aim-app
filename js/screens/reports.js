import { icon, money, num, monthLabel, shiftMonth, pct } from '../util.js';
import { toast, emptyState } from '../ui.js';

const ui = { month: '' };

export function render(ctx) {
  const s = ctx.store;
  if (!s.can('reports')) return { title: 'التقارير', html: emptyState('لا تملك صلاحية التقارير', 'التقارير متاحة للمدير وإداري الفرع', 'shield') };
  const month = ctx.state.month;
  const rows = s.allBranches(month);
  const t = s.totals(month);
  const isAdmin = s.role === 'admin';
  const income = t.collected + t.otherIncome;
  const entries = s.finance(month, {});
  const byCat = {};
  entries.filter((e) => e.kind === 'expense').forEach((e) => { byCat[e.category] = (byCat[e.category] || 0) + e.amount; });
  const maxCat = Math.max(1, ...Object.values(byCat));
  const best = [...rows].sort((a, b) => b.collectionRate - a.collectionRate)[0];

  const html = `
  <div class="month-switch">
    <button data-shift="-1">${icon('back')}</button>
    <div class="m">${monthLabel(month)}<small>${isAdmin ? 'تقرير مجمّع — كل الفروع' : 'تقرير الفرع'}</small></div>
    <button data-shift="1">${icon('next')}</button>
  </div>

  <div class="card card--navy" style="margin-top:12px">
    <div class="card-head">
      <div>
        <div class="card-sub">إجمالي الإيرادات</div>
        <div class="hero-amount"><span class="num">${num(income)}</span><span class="cur">ج.م</span></div>
      </div>
      <span class="pill pill--gold">${t.expected ? Math.round((t.collected / t.expected) * 100) : 0}% تحصيل</span>
    </div>
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:12px">
      <div style="background:rgba(255,255,255,.07);border-radius:12px;padding:8px 10px">
        <div style="font-size:10px;color:#A9B8CD">اشتراكات</div>
        <div style="font-weight:800;font-size:13.5px">${num(t.collected)}</div>
      </div>
      <div style="background:rgba(255,255,255,.07);border-radius:12px;padding:8px 10px">
        <div style="font-size:10px;color:#A9B8CD">مصروفات</div>
        <div style="font-weight:800;font-size:13.5px;color:#F3B9AE">${num(t.expenses)}</div>
      </div>
      <div style="background:rgba(255,255,255,.07);border-radius:12px;padding:8px 10px">
        <div style="font-size:10px;color:#A9B8CD">الصافي</div>
        <div style="font-weight:800;font-size:13.5px;color:#F0D27A">${num(t.net)}</div>
      </div>
    </div>
  </div>

  <div class="section-title">${isAdmin ? 'مقارنة الفروع' : 'تفاصيل الفرع'}</div>
  <div class="card" style="padding:12px 10px">
    <table class="table">
      <thead>
        <tr>
          <th>الفرع</th><th class="num">لاعبون</th><th class="num">محصّل</th><th class="num">مصروفات</th><th class="num">صافي</th>
        </tr>
      </thead>
      <tbody>
        ${rows.map((b) => `
          <tr>
            <td>${b.branchName}</td>
            <td class="num">${num(b.players)}</td>
            <td class="num">${num(b.collected)}</td>
            <td class="num">${num(b.expenses)}</td>
            <td class="num" style="color:${b.net >= 0 ? 'var(--ok)' : 'var(--danger)'};font-weight:800">${num(b.net)}</td>
          </tr>`).join('')}
      </tbody>
      <tfoot>
        <tr>
          <td>الإجمالي</td>
          <td class="num">${num(t.players)}</td>
          <td class="num">${num(t.collected)}</td>
          <td class="num">${num(t.expenses)}</td>
          <td class="num">${num(t.net)}</td>
        </tr>
      </tfoot>
    </table>
  </div>

  <div class="section-title">نسبة التحصيل لكل فرع</div>
  <div class="card">
    ${rows.map((b) => `
      <div class="bar-row">
        <span class="name">${b.branchName}</span>
        <span class="bar-track"><span class="${b.collectionRate >= 80 ? 'gold' : ''}" style="width:${b.collectionRate}%"></span></span>
        <span class="val">${b.collectionRate}% · ${num(b.subsPaid)}/${num(b.subsDue)}</span>
      </div>`).join('')}
    ${best ? `<div class="info-strip" style="margin-top:12px">${icon('star')} أعلى تحصيل: ${best.branchName} بنسبة ${best.collectionRate}% — متأخرات ${money(best.outstanding)}</div>` : ''}
  </div>

  <div class="section-title">المصروفات حسب البند</div>
  <div class="card">
    ${Object.keys(byCat).length ? Object.entries(byCat).sort((a, b) => b[1] - a[1]).map(([cat, val]) => `
      <div class="bar-row">
        <span class="name" style="font-size:11px">${cat}</span>
        <span class="bar-track"><span style="width:${Math.round((val / maxCat) * 100)}%"></span></span>
        <span class="val">${num(val)}</span>
      </div>`).join('') : '<p class="muted-note">لا مصروفات مسجّلة.</p>'}
  </div>

  <div class="section-title">مؤشرات التشغيل</div>
  <div class="kpi-grid">
    <div class="kpi"><div class="kpi-label">${icon('users')} لاعبون</div><div class="kpi-value">${num(t.players)}</div><div class="kpi-foot">${num(rows.length)} ${isAdmin ? 'فروع' : 'فرع'}</div></div>
    <div class="kpi"><div class="kpi-label">${icon('clipboard')} حضور الشهر</div><div class="kpi-value">${t.attendanceRate}%</div><div class="kpi-foot">متوسط</div></div>
    <div class="kpi kpi--gold"><div class="kpi-label">${icon('alert')} متأخرات سابقة</div><div class="kpi-value">${money(t.overdueAmount)}</div><div class="kpi-foot">${num(t.overdueCount)} اشتراك</div></div>
    <div class="kpi"><div class="kpi-label">${icon('wallet')} إيرادات أخرى</div><div class="kpi-value">${money(t.otherIncome)}</div><div class="kpi-foot">غير الاشتراكات</div></div>
  </div>

  <div class="btn-row no-print" style="margin-top:16px">
    <button class="btn btn--gold" id="share-report">${icon('share')} مشاركة التقرير</button>
    <button class="btn btn--ghost" id="print-report">${icon('print')} طباعة</button>
  </div>
  <p class="muted-note" style="margin-top:10px;text-align:center">تقرير تجريبي مبني على بيانات ديمو — لا يُستخدم كتقرير مالي رسمي.</p>`;

  return {
    title: 'التقارير',
    html,
    mount(root) {
      root.querySelectorAll('[data-shift]').forEach((b) => b.addEventListener('click', () => {
        ctx.state.month = shiftMonth(ctx.state.month, Number(b.dataset.shift)); ctx.refresh();
      }));
      const text = `تقرير Lyon Aim — ${monthLabel(month)}\nإيرادات: ${money(income)}\nمصروفات: ${money(t.expenses)}\nالصافي: ${money(t.net)}\nتحصيل: ${num(t.subsPaid)}/${num(t.subsDue)} اشتراك\nحضور: ${t.attendanceRate}%`;
      root.querySelector('#share-report').onclick = async () => {
        if (navigator.share) { try { await navigator.share({ title: 'تقرير ' + monthLabel(month), text }); return; } catch { /* cancelled */ } }
        try { await navigator.clipboard.writeText(text); toast('تم نسخ ملخص التقرير', 'ok'); } catch { toast('المشاركة غير متاحة', 'error'); }
      };
      root.querySelector('#print-report').onclick = () => window.print();
    },
  };
}
