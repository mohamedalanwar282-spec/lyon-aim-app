/* اشتراكات الشهر: مراجعة إيصالات اللاعبين وتأكيد السداد (مدير/إداري فرع) */
import { icon, money, fmtDate, esc, monthKey, monthLabel, shiftMonth } from '../util.js';
import { emptyState, toast, confirmSheet, openSheet } from '../ui.js';

export function render(ctx) {
  const s = ctx.store;
  const month = ctx.state.month || monthKey(new Date());
  const branches = s.state.branches || [];
  const myBranch = s.role === 'branch_manager' ? s.settings.branchId : '';
  const [branchId, setBranchId] = ctx.state.claimsBranch !== undefined ? [ctx.state.claimsBranch, (v) => { ctx.state.claimsBranch = v; }] : [myBranch, (v) => { ctx.state.claimsBranch = v; }];

  const all = s.claims || [];
  const rows = all
    .filter((c) => String(c.month || '').slice(0, 7) === month)
    .filter((c) => !branchId || c.branch_id === branchId)
    .sort((a, b) => String(a.status).localeCompare(String(b.status)));

  const pending = rows.filter((r) => r.status === 'pending').length;
  const branchName = (id) => branches.find((b) => b.id === id)?.short || '—';

  const html = `
  <div class="card" style="margin-bottom:12px">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
      <button class="btn btn--ghost btn--sm" id="prev-month">${icon('back')}</button>
      <div style="text-align:center">
        <div style="font-size:15px;font-weight:800">${monthLabel(month)}</div>
        <div class="row-meta">${pending} إيصال مستني مراجعة</div>
      </div>
      <button class="btn btn--ghost btn--sm" id="next-month">${icon('back')}‎</button>
    </div>
    <div class="field" style="margin-top:12px">
      <label for="branch-filter">الفرع</label>
      <select class="select" id="branch-filter">
        ${s.role === 'admin' ? `<option value="">كل الفروع</option>` : ''}
        ${branches.map((b) => `<option value="${b.id}" ${b.id === branchId ? 'selected' : ''}>${esc(b.name)}</option>`).join('')}
      </select>
    </div>
  </div>

  ${rows.length ? rows.map((r) => `
    <div class="card" style="margin-bottom:10px">
      <div style="display:flex;gap:12px">
        <div id="ph-${esc(r.id)}" style="width:56px;height:56px;border-radius:14px;background:#EEF2F8;flex:0 0 auto;overflow:hidden;display:flex;align-items:center;justify-content:center;color:#98A6BC">${icon('users')}</div>
        <div style="flex:1">
          <div style="font-size:14.5px;font-weight:800">${esc(r.player_name)}</div>
          <div class="row-meta">${esc(branchName(r.branch_id))} · مواليد ${esc(String(r.birth_year || '—'))} · <span dir="ltr">${esc(r.phone || '—')}</span></div>
          <div class="row-meta">${r.amount ? money(r.amount) : 'المبلغ غير محدد'} · ${fmtDate(String(r.created_at || '').slice(0, 10))}</div>
        </div>
        <span class="chip ${r.status === 'approved' ? 'chip--paid' : (r.status === 'rejected' ? 'chip--due' : 'chip--muted')}">
          ${r.status === 'approved' ? 'مؤكد' : (r.status === 'rejected' ? 'مرفوض' : 'مراجعة')}
        </span>
      </div>
      ${r.has_image ? `<img id="img-${esc(r.id)}" alt="إيصال" style="width:100%;max-height:200px;object-fit:contain;border-radius:12px;background:#F3F6FB;margin-top:10px;display:block;cursor:zoom-in" />` : `<div class="muted-note" style="margin-top:8px">مفيش صورة إيصال</div>`}
      ${r.status === 'pending' ? `<div class="btn-row" style="margin-top:10px">
        <button class="btn btn--gold btn--sm" data-confirm="${esc(r.id)}">تأكيد السداد</button>
        <button class="btn btn--danger btn--sm" data-reject="${esc(r.id)}">رفض</button>
      </div>` : (r.receipt_id ? `<div class="muted-note" style="margin-top:8px">اتعمل إيصال رقم ${esc(r.receipt_id)}</div>` : '')}
    </div>`).join('') : `<div class="card">${emptyState('مفيش إيصالات مرفوعة الشهر ده', 'اللاعب بيرفع إيصاله من شاشته الشخصية', 'wallet')}</div>`}`;

  return {
    title: 'اشتراكات الشهر',
    html,
    mount(root) {
      const s2 = ctx.store;
      root.querySelector('#prev-month').onclick = () => { ctx.state.month = shiftMonth(month, -1); ctx.refresh(); };
      root.querySelector('#next-month').onclick = () => { ctx.state.month = shiftMonth(month, 1); ctx.refresh(); };
      const bf = root.querySelector('#branch-filter');
      if (bf) bf.onchange = () => { ctx.state.claimsBranch = bf.value; ctx.refresh(); };
      rows.filter((r) => r.has_image).forEach(async (r) => {
        try {
          const d = await s2.repo.claimPhoto(r.id);
          if (!d || !d.data) return;
          const img = root.querySelector(`#img-${CSS.escape(r.id)}`);
          if (img) {
            img.src = d.data;
            img.onclick = () => openSheet({ title: 'إيصال السداد', body: `<img src="${d.data}" style="width:100%;border-radius:12px;display:block" />` });
          }
          const ph = root.querySelector(`#ph-${CSS.escape(r.id)}`);
          if (ph) ph.innerHTML = `<img src="${d.data}" style="width:100%;height:100%;object-fit:cover" />`;
        } catch (e) { /* ignore */ }
      });
      root.querySelectorAll('[data-confirm]').forEach((b) => {
        b.onclick = async () => {
          const ok = await confirmSheet({ title: 'تأكيد السداد', message: 'هيتسجل الاشتراك ويتعمل إيصال مرقّم للاعب.', confirmText: 'تأكيد' });
          if (!ok) return;
          try { const r = await s2.repo.confirmClaim(b.dataset.confirm); toast('تم التأكيد — إيصال ' + (r.receipt?.no || ''), 'ok'); s2.loadClaims(); }
          catch (err) { toast(err.message, 'error'); }
        };
      });
      root.querySelectorAll('[data-reject]').forEach((b) => {
        b.onclick = async () => {
          const ok = await confirmSheet({ title: 'رفض الإيصال', message: 'هيتسجل مرفوض ويفضل الاشتراك متأخر.', confirmText: 'رفض', danger: true });
          if (!ok) return;
          try { await s2.repo.rejectClaim(b.dataset.reject, ''); toast('تم الرفض', 'ok'); s2.loadClaims(); }
          catch (err) { toast(err.message, 'error'); }
        };
      });
    },
  };
}
