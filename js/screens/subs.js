import { icon, money, num, monthLabel, shiftMonth, initials, esc } from '../util.js';
import { openSheet, toast, field, selectField, emptyState } from '../ui.js';

const ui = { status: '', q: '' };

export function render(ctx) {
  const s = ctx.store;
  const month = ctx.state.month;
  const t = s.totals(month);
  const rows = s.subs(month, { status: ui.status, q: ui.q })
    .sort((a, b) => (a.sub.status === b.sub.status ? a.player.fullName.localeCompare(b.player.fullName, 'ar') : a.sub.status === 'paid' ? 1 : -1));
  const due = rows.filter((r) => r.sub.status !== 'paid');
  const rate = t.expected ? Math.round((t.collected / t.expected) * 100) : 0;
  const canCollect = s.can('collect');

  const html = `
  <div class="month-switch">
    <button data-shift="-1" aria-label="الشهر السابق">${icon('back')}</button>
    <div class="m">${monthLabel(month)}<small>اشتراكات الشهر</small></div>
    <button data-shift="1" aria-label="الشهر التالي">${icon('next')}</button>
  </div>

  <div class="card card--navy" style="margin-top:12px">
    <div class="card-head">
      <div>
        <div class="card-sub">المحصّل هذا الشهر</div>
        <div class="hero-amount"><span class="num">${num(t.collected)}</span><span class="cur">ج.م</span></div>
      </div>
      <span class="pill pill--gold">${rate}%</span>
    </div>
    <div class="progress"><span style="width:${rate}%"></span></div>
    <div style="display:flex;gap:10px;margin-top:13px">
      <div style="flex:1;background:rgba(255,255,255,.07);border-radius:13px;padding:8px 11px">
        <div style="font-size:10.5px;color:#A9B8CD">مدفوع</div>
        <div style="font-weight:800">${num(t.subsPaid)} اشتراك</div>
      </div>
      <div style="flex:1;background:rgba(255,255,255,.07);border-radius:13px;padding:8px 11px">
        <div style="font-size:10.5px;color:#A9B8CD">غير مدفوع</div>
        <div style="font-weight:800;color:#F0D27A">${num(t.subsDue - t.subsPaid)} اشتراك</div>
      </div>
      <div style="flex:1;background:rgba(255,255,255,.07);border-radius:13px;padding:8px 11px">
        <div style="font-size:10.5px;color:#A9B8CD">متأخرات سابقة</div>
        <div style="font-weight:800">${money(t.overdueAmount)}</div>
      </div>
    </div>
  </div>

  <div class="search-wrap" style="margin-top:14px">
    ${icon('search')}
    <input class="input" id="sub-search" type="search" placeholder="ابحث باسم اللاعب أو ولي الأمر" value="${esc(ui.q)}" />
  </div>

  <div class="filters" id="sub-filters">
    ${[['', 'الكل'], ['due', 'غير مدفوع'], ['paid', 'مدفوع']].map(([v, l]) => `
      <button class="filter ${ui.status === v ? 'is-active' : ''}" data-status="${v}">${l}</button>`).join('')}
    <span class="filter" style="pointer-events:none;background:#F7F9FD">${num(rows.length)} لاعب</span>
  </div>

  <div class="list" id="subs-list"></div>`;

  const paint = (root) => {
    const list = root.querySelector('#subs-list');
    const current = s.subs(month, { status: ui.status, q: ui.q })
      .sort((a, b) => (a.sub.status === b.sub.status ? a.player.fullName.localeCompare(b.player.fullName, 'ar') : a.sub.status === 'paid' ? 1 : -1));
    list.innerHTML = current.length ? current.map(({ player, sub }) => `
      <div class="row" data-sub="${sub.id}">
        <span class="avatar">${initials(player.fullName)}</span>
        <span class="row-main">
          <span class="row-title">${esc(player.fullName)}</span>
          <span class="row-meta">
            <span>${s.group(player.groupId)?.name || ''}</span>
            <span>${money(sub.amount)}</span>
            ${s.role === 'admin' ? `<span>${s.branchName(player.branchId)}</span>` : ''}
          </span>
        </span>
        <span class="row-end">
          ${sub.status === 'paid'
            ? `<button class="chip chip--paid" data-receipt="${sub.receiptId}">مدفوع ${icon('file')}</button>`
            : canCollect ? `<button class="btn btn--gold btn--sm" data-pay="${sub.id}">تحصيل</button>` : '<span class="chip chip--due">غير مدفوع</span>'}
        </span>
      </div>`).join('') : emptyState('لا توجد اشتراكات مطابقة', 'غيّر الفلتر أو الشهر', 'wallet');

    list.querySelectorAll('[data-pay]').forEach((b) => b.addEventListener('click', (e) => {
      e.stopPropagation();
      const { player, sub } = current.find((x) => x.sub.id === b.dataset.pay);
      paySheet(ctx, player, sub);
    }));
    list.querySelectorAll('[data-receipt]').forEach((b) => b.addEventListener('click', (e) => {
      e.stopPropagation();
      ctx.go('/receipt/' + b.dataset.receipt);
    }));
    list.querySelectorAll('[data-sub]').forEach((row) => row.addEventListener('click', () => {
      const item = current.find((x) => x.sub.id === row.dataset.sub);
      if (item) ctx.go('/players/' + item.player.id);
    }));
  };

  return {
    title: 'الاشتراكات',
    html,
    mount(root) {
      paint(root);
      root.querySelectorAll('[data-shift]').forEach((b) => b.addEventListener('click', () => {
        ctx.state.month = shiftMonth(ctx.state.month, Number(b.dataset.shift));
        ctx.refresh();
      }));
      const search = root.querySelector('#sub-search');
      search.addEventListener('input', () => { ui.q = search.value; paint(root); });
      root.querySelectorAll('#sub-filters [data-status]').forEach((b) => b.addEventListener('click', () => {
        ui.status = b.dataset.status;
        root.querySelectorAll('#sub-filters [data-status]').forEach((x) => x.classList.toggle('is-active', x === b));
        paint(root);
      }));
    },
  };
}

export function paySheet(ctx, player, sub) {
  const s = ctx.store;
  const { close } = openSheet({
    title: 'تحصيل اشتراك',
    body: `
      <div class="card" style="box-shadow:none;border:1px solid var(--line);padding:12px;margin-bottom:14px">
        <div style="display:flex;align-items:center;gap:10px">
          <span class="avatar avatar--gold">${initials(player.fullName)}</span>
          <div style="flex:1">
            <div style="font-weight:800">${esc(player.fullName)}</div>
            <div class="row-meta"><span>${s.group(player.groupId)?.name || ''}</span><span>${s.branchName(player.branchId)}</span></div>
          </div>
          <span class="chip chip--gold">${monthLabel(sub.month)}</span>
        </div>
      </div>
      <form id="pay-form">
        ${sub.needsCategory ? `<div class="info-strip" style="margin-bottom:10px">${icon('info')} الفرع ده له سعرين — اختار الفئة الأول.</div>
        <div class="segmented" id="cat-pick" style="margin-bottom:12px">
          <button type="button" class="seg ${sub.amount === sub.priceOptions?.civil ? 'is-active' : ''}" data-cat="مدني" data-amount="${sub.priceOptions?.civil || ''}">مدني${sub.priceOptions?.civil ? ` · ${sub.priceOptions.civil}` : ''}</button>
          <button type="button" class="seg ${sub.amount === sub.priceOptions?.military ? 'is-active' : ''}" data-cat="عسكري" data-amount="${sub.priceOptions?.military || ''}">عسكري${sub.priceOptions?.military ? ` · ${sub.priceOptions.military}` : ''}</button>
        </div>` : ''}
        ${sub.priceMissing ? `<div class="info-strip info-strip--red" style="margin-bottom:10px">${icon('alert')} مفيش سعر متسجل لفرع اللاعب — اكتب المبلغ يدوي أو ظبط الأسعار من الإعدادات.</div>` : ''}
        ${field({ label: 'المبلغ المحصّل (ج.م)', name: 'amount', value: sub.amount || '', type: 'number', inputmode: 'decimal', required: true })}
        ${selectField({ label: 'طريقة الدفع', name: 'method', value: 'نقدي', options: ['نقدي', 'تحويل بنكي', 'محفظة إلكترونية'].map((v) => ({ value: v, label: v })) })}
        ${field({ label: 'ملاحظة على الإيصال', name: 'note', placeholder: 'اختياري' })}
        <div class="info-strip" style="margin-bottom:12px">${icon('shield')} بعد التأكيد يصدر إيصال مرقّم تلقائيًا، ويُقفل اشتراك هذا الشهر فلا يمكن تحصيله مرتين.</div>
        <button class="btn btn--gold btn--block" type="submit">تأكيد التحصيل وإصدار الإيصال</button>
      </form>`,
    onMount(sheet) {
      const form = sheet.querySelector('#pay-form');
      const catPick = sheet.querySelector('#cat-pick');
      if (catPick) {
        catPick.addEventListener('click', (e) => {
          const btn = e.target.closest('[data-cat]');
          if (!btn) return;
          catPick.querySelectorAll('.seg').forEach((b) => b.classList.remove('is-active'));
          btn.classList.add('is-active');
          const amountInput = form.querySelector('[name="amount"]');
          if (btn.dataset.amount && amountInput) amountInput.value = btn.dataset.amount;
          catPick.dataset.picked = btn.dataset.cat;
        });
      }
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const data = Object.fromEntries(new FormData(form));
        try {
          if (sub.needsCategory && catPick && !catPick.dataset.picked && !player.category) {
            toast('اختار الفئة الأول (مدني / عسكري)', 'error');
            return;
          }
          if (sub.needsCategory && catPick && catPick.dataset.picked && player.category !== catPick.dataset.picked) {
            await s.savePlayer({ ...player, category: catPick.dataset.picked });
          }
          const receipt = await s.collect({ playerId: player.id, month: sub.month, amount: data.amount, method: data.method, note: data.note });
          close();
          toast(`تم التحصيل · إيصال ${receipt.no}`, 'ok');
          ctx.go('/receipt/' + receipt.id);
        } catch (err) { toast(err.message, 'error'); }
      });
    },
  });
}
