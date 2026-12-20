import { icon, money, fmtDate, monthLabel, esc } from '../util.js';
import { crestSVG } from '../util.js';
import { toast, emptyState } from '../ui.js';

export function render(ctx, route) {
  const s = ctx.store;
  const r = s.receipt(route.param);
  if (!r) return { title: 'إيصال', html: emptyState('الإيصال غير موجود', '', 'file') };
  const p = s.player(r.playerId);
  const group = s.group(p.groupId);
  const shareText = `إيصال ${r.no} — Lyon Aim Academy\nاللاعب: ${p.fullName}\nعن شهر: ${monthLabel(r.month)}\nالمبلغ: ${money(r.amount)}\nالتاريخ: ${fmtDate(r.paidAt)}`;

  const html = `
  <button class="btn btn--ghost btn--sm no-print" id="back-btn" style="margin-bottom:12px">${icon('back')} رجوع</button>

  <div class="receipt-page">
    <div class="receipt-wrap">
      <div class="receipt-head">
        ${crestSVG()}
        <div style="flex:1">
          <div class="rh-name">Lyon Aim Academy</div>
          <div class="rh-sub">أكاديمية ليون إيم · كرة القدم</div>
        </div>
        <div style="text-align:left">
          <div class="receipt-no" dir="ltr">${r.no}</div>
          <div style="font-size:10px;color:var(--muted);margin-top:4px;text-align:left">إيصال استلام</div>
        </div>
      </div>

      <div class="receipt-lines">
        <div class="rl"><span class="k">التاريخ</span><span class="v">${fmtDate(r.paidAt, true)}</span></div>
        <div class="rl"><span class="k">اللاعب</span><span class="v">${esc(p.fullName)}</span></div>
        <div class="rl"><span class="k">ولي الأمر</span><span class="v">${esc(p.guardianName)}</span></div>
        <div class="rl"><span class="k">الفرع</span><span class="v">${s.branchName(r.branchId)}</span></div>
        <div class="rl"><span class="k">المجموعة</span><span class="v">${group?.name || '—'}</span></div>
        <div class="rl"><span class="k">عن شهر</span><span class="v">${monthLabel(r.month)}</span></div>
        <div class="rl"><span class="k">طريقة الدفع</span><span class="v">${r.method}</span></div>
        <div class="rl"><span class="k">المستلم</span><span class="v">${esc(r.issuedBy)}</span></div>
      </div>

      <div class="receipt-total">
        <span style="font-size:12px;color:#B9C6DA">المبلغ المستلم</span>
        <span class="amt">${money(r.amount)}</span>
      </div>

      <div class="receipt-sign">
        <div><div class="line"></div>توقيع المستلم</div>
        <div><div class="line"></div>ختم الأكاديمية</div>
      </div>
      <div class="receipt-watermark">صادر من نظام إدارة Lyon Aim · نسخة تجريبية (بيانات ديمو) · ${r.no}</div>
    </div>
  </div>

  <div class="btn-row no-print" style="margin-top:14px">
    <button class="btn btn--gold" id="print-btn">${icon('print')} طباعة / PDF</button>
    <button class="btn btn--ghost" id="share-btn">${icon('share')} مشاركة</button>
  </div>
  <p class="muted-note no-print" style="margin-top:10px;text-align:center">
    على الآيفون: من قائمة الطباعة اضغط «مشاركة» أعلى المعاينة ثم «حفظ في الملفات» لحفظ الإيصال PDF.
  </p>`;

  return {
    title: 'إيصال استلام',
    html,
    mount(root) {
      root.querySelector('#back-btn').onclick = () => history.length > 1 ? history.back() : ctx.go('/subs');
      root.querySelector('#print-btn').onclick = () => window.print();
      root.querySelector('#share-btn').onclick = async () => {
        if (navigator.share) {
          try { await navigator.share({ title: 'إيصال ' + r.no, text: shareText }); return; } catch { /* cancelled */ }
        } else {
          try { await navigator.clipboard.writeText(shareText); toast('تم نسخ بيانات الإيصال', 'ok'); } catch { toast('المشاركة غير متاحة', 'error'); }
        }
      };
    },
  };
}
