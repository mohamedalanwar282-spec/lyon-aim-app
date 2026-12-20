import { icon, money, num, monthLabel, shiftMonth, fmtShort } from '../util.js';
import { emptyState } from '../ui.js';

export function render(ctx) {
  const s = ctx.store;
  const month = ctx.state.month;
  const t = s.totals(month);
  const rows = s.allBranches(month);
  const isAdmin = s.role === 'admin';
  const prev = shiftMonth(month, -1);
  const overdue = s.subs(prev, { status: 'due' }).slice(0, 3);
  const recent = s.receipts({ month }).slice(0, 3);
  const dueNow = s.subs(month, { status: 'due' });
  const rate = t.expected ? Math.round((t.collected / t.expected) * 100) : 0;

  const quick = [
    s.can('collect') && { id: 'subs', icon: 'wallet', label: 'تحصيل' },
    { id: 'attendance', icon: 'clipboard', label: 'حضور' },
    s.can('managePlayers') && { id: 'players?new=1', icon: 'plus', label: 'لاعب جديد' },
    s.can('reports') && { id: 'reports', icon: 'chart', label: 'التقارير' },
  ].filter(Boolean);

  const html = `
  <div class="card card--navy">
    <div class="card-head">
      <div>
        <div class="card-sub">إيراد الاشتراكات · ${monthLabel(month)}</div>
        <div class="hero-amount" style="margin-top:4px">
          <span class="num">${num(t.collected)}</span><span class="cur">ج.م</span>
        </div>
      </div>
      <span class="pill pill--gold">${rate}% تحصيل</span>
    </div>
    <div class="progress"><span style="width:${rate}%"></span></div>
    <div style="display:flex;justify-content:space-between;margin-top:9px;font-size:11.5px;color:#B9C6DA">
      <span>من إجمالي ${money(t.expected)}</span>
      <span>${num(t.subsPaid)} من ${num(t.subsDue)} اشتراك</span>
    </div>
    <div style="display:flex;gap:10px;margin-top:14px">
      <div style="flex:1;background:rgba(255,255,255,.07);border-radius:13px;padding:9px 11px">
        <div style="font-size:10.5px;color:#A9B8CD">متأخرات الشهر</div>
        <div style="font-weight:800;font-size:15px;color:#fff">${money(t.outstanding)}</div>
      </div>
      <div style="flex:1;background:rgba(255,255,255,.07);border-radius:13px;padding:9px 11px">
        <div style="font-size:10.5px;color:#A9B8CD">صافي بعد المصروفات</div>
        <div style="font-weight:800;font-size:15px;color:#F0D27A">${money(t.net)}</div>
      </div>
    </div>
  </div>

  <div class="kpi-grid" style="margin-top:12px">
    <div class="kpi">
      <div class="kpi-label">${icon('users')} لاعبون نشطون</div>
      <div class="kpi-value">${num(t.players)}</div>
      <div class="kpi-foot">${isAdmin ? 'في ' + num(rows.length) + ' فروع' : s.branchName(s.user.branchId)}</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">${icon('wallet')} اشتراكات محصّلة</div>
      <div class="kpi-value"><span class="num-pair" dir="ltr"><bdi>${num(t.subsPaid)}</bdi><small>/ <bdi>${num(t.subsDue)}</bdi></small></span></div>
      <div class="kpi-foot">${num(dueNow.length)} لم يُحصّل بعد</div>
    </div>
    <div class="kpi kpi--gold">
      <div class="kpi-label">${icon('alert')} متأخرات سابقة</div>
      <div class="kpi-value">${money(t.overdueAmount)}</div>
      <div class="kpi-foot">${num(t.overdueCount)} اشتراك متأخر</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">${icon('clipboard')} حضور الشهر</div>
      <div class="kpi-value">${t.attendanceRate}%</div>
      <div class="kpi-foot">متوسط ${isAdmin ? 'كل الفروع' : 'الفرع'}</div>
    </div>
  </div>

  <div class="section-title">إجراءات سريعة</div>
  <div style="display:grid;grid-template-columns:repeat(${quick.length},1fr);gap:8px">
    ${quick.map((q) => `
      <button class="card" style="padding:11px 6px;text-align:center;border-radius:16px" data-go="${q.id}">
        <span style="display:grid;place-items:center;width:34px;height:34px;border-radius:11px;background:var(--gold-100);color:var(--gold-600);margin:0 auto 5px">${icon(q.icon)}</span>
        <span style="font-size:11px;font-weight:800;color:var(--navy-900)">${q.label}</span>
      </button>`).join('')}
  </div>

  <div class="section-title">${isAdmin ? 'تحصيل كل فرع' : 'فرعك'} <span class="link" data-go="reports">التقرير الكامل</span></div>
  <div class="card">
    ${rows.map((b) => `
      <div class="bar-row">
        <span class="name">${b.branchName}</span>
        <span class="bar-track"><span class="${b.collectionRate >= 80 ? 'gold' : ''}" style="width:${b.collectionRate}%"></span></span>
        <span class="val">${num(b.collected)} / ${num(b.expected)}</span>
      </div>`).join('')}
    <div style="display:flex;justify-content:space-between;margin-top:10px;padding-top:10px;border-top:1px solid var(--line);font-size:11.5px;color:var(--muted)">
      <span>إجمالي الإيرادات</span>
      <strong style="color:var(--navy-900)">${money(t.collected + t.otherIncome)}</strong>
    </div>
  </div>

  <div class="section-title">متأخرات تحتاج متابعة <span class="link" data-go="subs">عرض الكل</span></div>
  ${overdue.length ? `<div class="list">
    ${overdue.map(({ player, sub }) => `
      <button class="row" data-go="subs">
        <span class="avatar">${player.fullName.slice(0, 1)}</span>
        <span class="row-main">
          <span class="row-title">${player.fullName}</span>
          <span class="row-meta"><span>${s.group(player.groupId)?.name || ''}</span><span>${monthLabel(sub.month)}</span></span>
        </span>
        <span class="row-end">
          <span class="chip chip--late">${money(sub.amount)}</span>
        </span>
      </button>`).join('')}
  </div>` : `<div class="card">${emptyState('لا توجد متأخرات سابقة', 'كل اشتراكات الشهور الماضية محصّلة', 'check')}</div>`}

  <div class="section-title">أحدث الإيصالات <span class="link" data-go="subs">الاشتراكات</span></div>
  ${recent.length ? `<div class="list">
    ${recent.map((r) => {
      const p = s.player(r.playerId);
      return `<button class="row" data-receipt="${r.id}">
        <span class="avatar avatar--gold">${icon('file')}</span>
        <span class="row-main">
          <span class="row-title">${p?.fullName || ''}</span>
          <span class="row-meta"><span dir="ltr">${r.no}</span><span>${fmtShort(r.paidAt)}</span></span>
        </span>
        <span class="row-end"><strong style="font-size:13px">${money(r.amount)}</strong></span>
      </button>`;
    }).join('')}
  </div>` : `<div class="card">${emptyState('لا إيصالات هذا الشهر بعد', '', 'file')}</div>`}
  `;

  return {
    title: 'لوحة التحكم',
    html,
    mount(root) {
      root.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => {
        const target = b.dataset.go;
        if (target === 'players?new=1') { ctx.state.openNewPlayer = true; ctx.go('/players'); return; }
        ctx.go('/' + target);
      }));
      root.querySelectorAll('[data-receipt]').forEach((b) => b.addEventListener('click', () => ctx.go('/receipt/' + b.dataset.receipt)));
    },
  };
}
