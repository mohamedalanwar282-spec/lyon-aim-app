import { icon, money, num, monthLabel, shiftMonth, fmtShort, todayISO, esc } from '../util.js';
import { openSheet, toast, field, selectField, formData, emptyState, confirmSheet } from '../ui.js';

const ui = { branchId: '' };
const CATS = {
  income: ['رسوم تسجيل', 'أطقم ومعدات', 'حفل ختام الدوري', 'رعاية', 'أخرى'],
  expense: ['ملعب ومرافق', 'مكافآت الجهاز الفني', 'كرات وأدوات', 'مواصلات وباصات', 'مستلزمات إدارية', 'أخرى'],
};

export function render(ctx) {
  const s = ctx.store;
  if (!s.can('finance')) return { title: 'المالية', html: emptyState('لا تملك صلاحية الوصول للحسابات', 'الحسابات متاحة للمدير وإداري الفرع فقط', 'shield') };
  const month = ctx.state.month;
  const isAdmin = s.role === 'admin';
  const branches = s.state.branches.filter((b) => s.scopeBranchIds().includes(b.id));
  const rows = s.allBranches(month).filter((b) => !ui.branchId || b.branchId === ui.branchId);
  const totals = rows.reduce((t, b) => ({
    collected: t.collected + b.collected, other: t.other + b.otherIncome, expenses: t.expenses + b.expenses,
    net: t.net + b.net,
  }), { collected: 0, other: 0, expenses: 0, net: 0 });
  const entries = s.finance(month, { branchId: ui.branchId });
  const byCat = {};
  entries.filter((e) => e.kind === 'expense').forEach((e) => { byCat[e.category] = (byCat[e.category] || 0) + e.amount; });
  const maxCat = Math.max(1, ...Object.values(byCat));

  const html = `
  <div class="month-switch">
    <button data-shift="-1">${icon('back')}</button>
    <div class="m">${monthLabel(month)}<small>حسابات الشهر</small></div>
    <button data-shift="1">${icon('next')}</button>
  </div>

  ${isAdmin ? `<div class="filters">
    <button class="filter ${ui.branchId === '' ? 'is-active' : ''}" data-branch="">كل الفروع</button>
    ${branches.map((b) => `<button class="filter ${ui.branchId === b.id ? 'is-active' : ''}" data-branch="${b.id}">${b.short}</button>`).join('')}
  </div>` : ''}

  <div class="card card--navy" style="margin-top:12px">
    <div class="card-sub">صافي الشهر بعد المصروفات</div>
    <div class="hero-amount"><span class="num">${num(totals.net)}</span><span class="cur">ج.م</span></div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:9px;margin-top:13px">
      <div style="background:rgba(255,255,255,.07);border-radius:13px;padding:9px 11px">
        <div style="font-size:10.5px;color:#A9B8CD">إيرادات</div>
        <div style="font-weight:800">${money(totals.collected + totals.other)}</div>
        <div style="font-size:10px;color:#8FA1B9">اشتراكات ${num(totals.collected)} + أخرى ${num(totals.other)}</div>
      </div>
      <div style="background:rgba(255,255,255,.07);border-radius:13px;padding:9px 11px">
        <div style="font-size:10.5px;color:#A9B8CD">مصروفات</div>
        <div style="font-weight:800;color:#F3B9AE">${money(totals.expenses)}</div>
        <div style="font-size:10px;color:#8FA1B9">${num(entries.filter((e) => e.kind === 'expense').length)} حركة</div>
      </div>
    </div>
  </div>

  <button class="btn btn--gold btn--block" id="add-entry" style="margin-top:12px">${icon('plus')} تسجيل إيراد أو مصروف</button>

  <div class="section-title">توزيع المصروفات</div>
  <div class="card">
    ${Object.keys(byCat).length ? Object.entries(byCat).sort((a, b) => b[1] - a[1]).map(([cat, val]) => `
      <div class="bar-row">
        <span class="name" style="font-size:11px">${cat}</span>
        <span class="bar-track"><span style="width:${Math.round((val / maxCat) * 100)}%"></span></span>
        <span class="val">${num(val)}</span>
      </div>`).join('') : '<p class="muted-note">لا مصروفات مسجّلة هذا الشهر.</p>'}
  </div>

  <div class="section-title">الحركات المالية</div>
  ${entries.length ? `<div class="list">
    ${entries.map((e) => `
      <div class="row" data-entry="${e.id}">
        <span class="avatar" style="${e.kind === 'income' ? 'background:var(--ok-bg);border-color:#BFE6D5;color:var(--ok)' : 'background:var(--danger-bg);border-color:#F5CDC7;color:var(--danger)'}">${icon(e.kind === 'income' ? 'arrowDown' : 'arrowUp')}</span>
        <span class="row-main">
          <span class="row-title">${esc(e.category)}</span>
          <span class="row-meta"><span>${fmtShort(e.date)}</span><span>${e.description || e.method}</span>${isAdmin ? `<span>${s.branchName(e.branchId)}</span>` : ''}</span>
        </span>
        <span class="row-end">
          <strong dir="ltr" style="font-size:13px;color:${e.kind === 'income' ? 'var(--ok)' : 'var(--danger)'}">
            ${e.kind === 'income' ? '+' : '−'}${num(e.amount)}
          </strong>
        </span>
      </div>`).join('')}
  </div>` : `<div class="card">${emptyState('لا حركات مالية هذا الشهر', 'سجّل أول إيراد أو مصروف', 'chart')}</div>`}
  `;

  return {
    title: 'المالية',
    html,
    mount(root) {
      root.querySelectorAll('[data-shift]').forEach((b) => b.addEventListener('click', () => {
        ctx.state.month = shiftMonth(ctx.state.month, Number(b.dataset.shift)); ctx.refresh();
      }));
      root.querySelectorAll('[data-branch]').forEach((b) => b.addEventListener('click', () => {
        ui.branchId = b.dataset.branch; ctx.refresh();
      }));
      root.querySelector('#add-entry').onclick = () => entrySheet(ctx, ui.branchId);
    },
  };
}

function entrySheet(ctx, branchId) {
  const s = ctx.store;
  const branches = s.state.branches.filter((b) => s.scopeBranchIds().includes(b.id));
  const { close } = openSheet({
    title: 'حركة مالية جديدة',
    body: `
      <form id="entry-form">
        <div class="field">
          <label>النوع</label>
          <div class="segmented" id="kind-seg">
            <button type="button" class="is-on" data-kind="expense">مصروف</button>
            <button type="button" data-kind="income">إيراد</button>
          </div>
        </div>
        <div id="cat-slot">${selectField({ label: 'البند', name: 'category', options: CATS.expense.map((c) => ({ value: c, label: c })) })}</div>
        ${field({ label: 'المبلغ (ج.م)', name: 'amount', type: 'number', inputmode: 'decimal', required: true, placeholder: '0' })}
        ${field({ label: 'التاريخ', name: 'date', type: 'date', value: todayISO(), required: true })}
        ${s.role === 'admin' ? selectField({ label: 'الفرع', name: 'branchId', value: branchId || branches[0].id, options: branches.map((b) => ({ value: b.id, label: b.name })) }) : `<input type="hidden" name="branchId" value="${s.user.branchId}" />`}
        ${selectField({ label: 'طريقة الدفع', name: 'method', value: 'نقدي', options: ['نقدي', 'تحويل بنكي', 'محفظة إلكترونية'].map((v) => ({ value: v, label: v })) })}
        ${field({ label: 'الوصف', name: 'description', placeholder: 'مثال: إيجار ملعب شهر ديسمبر' })}
        <button class="btn btn--gold btn--block" type="submit">حفظ الحركة</button>
      </form>`,
    onMount(sheet) {
      const form = sheet.querySelector('#entry-form');
      let kind = 'expense';
      sheet.querySelectorAll('#kind-seg button').forEach((b) => b.addEventListener('click', () => {
        kind = b.dataset.kind;
        sheet.querySelectorAll('#kind-seg button').forEach((x) => x.classList.toggle('is-on', x === b));
        sheet.querySelector('#cat-slot').innerHTML = selectField({ label: 'البند', name: 'category', options: CATS[kind].map((c) => ({ value: c, label: c })) });
      }));
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const data = formData(form);
        try {
          await s.addFinance({ ...data, kind, amount: Number(data.amount) });
          close(); toast('تم حفظ الحركة المالية', 'ok'); ctx.refresh();
        } catch (err) { toast(err.message, 'error'); }
      });
    },
  });
}
