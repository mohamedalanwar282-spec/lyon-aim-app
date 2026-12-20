/* بوابة اللاعب: حضوره، اشتراكه، إيصالاته، وبياناته — هو بس */
import { icon, money, num, monthKey, monthLabel, fmtDate, pct, esc, todayISO, driveImg } from '../util.js';
import { emptyState, openSheet, field, toast } from '../ui.js';
import { shrink } from './photos.js';

export function render(ctx) {
  const s = ctx.store;
  const d = s.my || {};
  const p = d.player || null;
  const branch = d.branch || null;
  if (!p) {
    return {
      title: 'حسابي',
      html: `<div class="card">${emptyState('جارٍ تحميل بياناتك…', 'لو فضلت كده، اضغط تحديث', 'users')}</div>`,
    };
  }

  const att = (d.attendance || []).slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const present = att.filter((a) => String(a.status) === 'present').length;
  const rate = pct(present, att.length);
  const month = monthKey(new Date());
  const subs = (d.subscriptions || []).filter((x) => String(x.month || '').slice(0, 7) === month);
  const paid = subs.some((x) => String(x.status) === 'paid');
  const receipts = (d.receipts || []).slice().sort((a, b) => String(b.paid_at || '').localeCompare(String(a.paid_at || '')));
  const price = s.prices && s.prices[p.branch_id] ? s.prices[p.branch_id] : null;
  const claims = d.claims || [];
  const myClaim = claims.filter((c) => String(c.month || '').slice(0, 7) === month)[0] || null;
  const claimStatus = myClaim ? String(myClaim.status) : '';
  const statusLabel = paid ? 'مدفوع (مؤكد)' : (claimStatus === 'pending' ? 'مستني مراجعة' : 'متأخر');
  const statusChip = paid ? 'chip--paid' : (claimStatus === 'pending' ? 'chip--muted' : 'chip--due');
  const today = todayISO();
  const upcoming = (s.events || [])
    .filter((e) => String(e.date || '') >= today)
    .filter((e) => !e.branch_id || e.branch_id === p.branch_id)
    .sort((a, b) => String(a.date).localeCompare(String(b.date)))[0] || null;

  const html = `
  ${upcoming ? `
  <div class="card" style="padding:0;overflow:hidden;margin-bottom:12px">
    ${upcoming.image_url ? `<img src="${esc(driveImg(upcoming.image_url))}" alt="" style="width:100%;height:150px;object-fit:cover;display:block" loading="lazy" />` : ''}
    <div style="padding:13px 14px">
      <div class="pill pill--gold" style="margin-bottom:8px">الإيفنت القادم</div>
      <div style="font-size:16.5px;font-weight:800">${esc(upcoming.title || '')}</div>
      <div class="row-meta" style="margin-top:5px">${fmtDate(upcoming.date, true)}${/^\d{1,2}:\d{2}$/.test(String(upcoming.time || '').replace(/^'/, '')) ? ' · ' + esc(String(upcoming.time).replace(/^'/, '')) : ''}${upcoming.place ? ' · ' + esc(upcoming.place) : ''}</div>
      ${upcoming.body ? `<p style="font-size:13px;line-height:1.8;margin-top:8px">${esc(upcoming.body)}</p>` : ''}
    </div>
  </div>` : ''}
  <div class="card card--navy">
    <div class="card-head">
      <div>
        <div class="card-sub">${esc(branch ? branch.name : '')}</div>
        <div style="font-size:19px;font-weight:800;margin-top:4px">${esc(p.full_name)}</div>
        <div style="font-size:12px;color:#B9C6DA;margin-top:4px">${esc(p.category || '')}${p.birth_year ? ' · مواليد ' + p.birth_year : ''}</div>
      </div>
      <span class="pill ${paid ? 'pill--gold' : ''}" style="${paid ? '' : 'background:rgba(221,35,38,.18);color:#FFB4B5'}">${statusLabel}</span>
    </div>
    <div style="display:flex;gap:10px;margin-top:14px">
      <div style="flex:1;background:rgba(255,255,255,.07);border-radius:13px;padding:9px 11px">
        <div style="font-size:11px;color:#B9C6DA">نسبة الحضور</div>
        <div style="font-size:17px;font-weight:800;margin-top:2px">${rate}%</div>
      </div>
      <div style="flex:1;background:rgba(255,255,255,.07);border-radius:13px;padding:9px 11px">
        <div style="font-size:11px;color:#B9C6DA">تدريبات حضرتها</div>
        <div style="font-size:17px;font-weight:800;margin-top:2px">${num(present)} من ${num(att.length)}</div>
      </div>
    </div>
  </div>

  <div class="section-title">اشتراك ${monthLabel(month)}</div>
  <div class="card">
    <div class="row">
      <span class="row-main"><span class="row-title">${statusLabel}</span>
        <span class="row-meta">${subs.length ? 'سُجّل في ' + fmtDate(subs[0].paid_at || subs[0].due_date || '') : (price ? 'قيمة الاشتراك ' + money(price.civil || price.military || price.single || 0) : 'لسه ما اتحصلش')}</span></span>
      <span class="chip ${statusChip}">${statusLabel}</span>
    </div>
    ${!paid ? `<div style="margin-top:12px">
      ${myClaim && myClaim.has_image ? `<div style="font-size:12px;color:#5A6A85;margin-bottom:6px">الإيصال المرفوع:</div>
      <img id="my-claim-img" alt="" style="width:100%;max-height:220px;object-fit:contain;border-radius:12px;background:#F3F6FB;display:block" />` : ''}
      <button class="btn ${claimStatus === 'pending' ? 'btn--ghost' : 'btn--gold'} btn--block btn--sm" id="upload-receipt" style="margin-top:10px">
        ${claimStatus === 'pending' ? 'استبدال صورة الإيصال' : (claimStatus === 'rejected' ? 'إعادة رفع الإيصال' : 'ارفع صورة إيصال السداد')}
      </button>
      ${claimStatus === 'rejected' && myClaim.note ? `<div class="muted-note" style="margin-top:6px">ملاحظة الإدارة: ${esc(myClaim.note)}</div>` : ''}
      <div class="muted-note" style="margin-top:6px">بعد الرفع الحالة تبقى «مستني مراجعة» لحد ما الإدارة تأكد.</div>
    </div>` : ''}
  </div>

  <div class="section-title">إيصالاتي</div>
  ${receipts.length ? `<div class="list">${receipts.map((r) => `
    <div class="row">
      <span class="row-main">
        <span class="row-title">إيصال ${esc(r.no || '')}</span>
        <span class="row-meta">${monthLabel(String(r.month || '').slice(0, 7))} · ${fmtDate(r.paid_at)}</span>
      </span>
      <span class="row-amount">${money(r.amount)}</span>
    </div>`).join('')}</div>` : `<div class="card">${emptyState('مفيش إيصالات لسه', 'هتظهر هنا أول ما يتم تحصيل اشتراكك', 'wallet')}</div>`}

  <div class="section-title">سجل الحضور</div>
  ${att.length ? `<div class="list">${att.slice(0, 20).map((a) => `
    <div class="row">
      <span class="row-main"><span class="row-title">${fmtDate(a.date, true)}</span></span>
      <span class="chip ${String(a.status) === 'present' ? 'chip--paid' : 'chip--due'}">${String(a.status) === 'present' ? 'حضر' : 'غائب'}</span>
    </div>`).join('')}</div>` : `<div class="card">${emptyState('مفيش حضور مسجّل لسه', '', 'clipboard')}</div>`}

  <div class="section-title">بياناتي</div>
  <div class="card">
    <div style="display:grid;gap:8px;font-size:13px">
      <div style="display:flex;justify-content:space-between"><span class="muted-note">الاسم</span><strong>${esc(p.full_name)}</strong></div>
      <div style="display:flex;justify-content:space-between"><span class="muted-note">سنة الميلاد</span><strong>${p.birth_year || '—'}</strong></div>
      <div style="display:flex;justify-content:space-between"><span class="muted-note">الفئة</span><strong>${esc(p.category || '—')}</strong></div>
      <div style="display:flex;justify-content:space-between"><span class="muted-note">هاتف ولي الأمر</span><strong dir="ltr">${esc(p.guardian_phone || '—')}</strong></div>
      <div style="display:flex;justify-content:space-between"><span class="muted-note">الفرع</span><strong>${esc(branch ? branch.short || branch.name : '—')}</strong></div>
    </div>
    <button class="btn btn--ghost btn--block btn--sm" id="edit-profile" style="margin-top:12px">${icon('settings')} تعديل هاتف ولي الأمر</button>
  </div>
  <p class="muted-note" style="text-align:center;margin-top:14px">لو فيه بيانات غلط، كلّم إدارة الأكاديمية.</p>`;

  return {
    title: 'حسابي',
    html,
    mount(root) {
      const claimImg = root.querySelector('#my-claim-img');
      if (claimImg && myClaim) {
        s.repo.claimPhoto(myClaim.id).then((r) => { if (r && r.data) claimImg.src = r.data; }).catch(() => {});
      }
      const upBtn = root.querySelector('#upload-receipt');
      if (upBtn) upBtn.onclick = () => {
        const { close } = openSheet({
          title: 'رفع إيصال السداد',
          body: `<form id="receipt-form">
            <div class="field"><label for="rc-file">صورة الإيصال *</label>
              <input class="input" id="rc-file" type="file" accept="image/*" capture="environment" required />
              <div class="hint">صوّر الإيصال بوضوح — بيتم ضغط الصورة تلقائيًا.</div>
            </div>
            ${field({ label: 'المبلغ (اختياري)', name: 'amount', type: 'number', inputmode: 'numeric', value: price ? String(price.civil || price.military || price.single || '') : '' })}
            <div id="rc-status" class="muted-note" style="margin:6px 0 10px"></div>
            <button class="btn btn--gold btn--block" type="submit">إرسال للمراجعة</button>
          </form>`,
          onMount(sheet) {
            sheet.querySelector('#receipt-form').addEventListener('submit', async (e) => {
              e.preventDefault();
              const form = e.target;
              const d2 = Object.fromEntries(new FormData(form));
              const file = form.querySelector('#rc-file').files[0];
              const status = form.querySelector('#rc-status');
              const b = form.querySelector('button[type=submit]');
              if (!file) { toast('اختار صورة الإيصال', 'error'); return; }
              b.disabled = true;
              try {
                status.textContent = 'بيتم تجهيز الصورة…';
                const image = await shrink(file, 1200);
                status.textContent = 'بيتم الإرسال…';
                await s.repo.uploadReceipt({ month, amount: Number(d2.amount) || 0, image });
                toast('تم إرسال الإيصال للمراجعة', 'ok');
                close();
                s.loadPlayerData();
              } catch (err) { status.textContent = ''; toast(err.message, 'error'); }
              finally { b.disabled = false; }
            });
          },
        });
      };
      const btn = root.querySelector('#edit-profile');
      if (!btn) return;
      btn.onclick = () => {
        const { close } = openSheet({
          title: 'تعديل بياناتي',
          body: `<form id="profile-form">
            ${field({ label: 'هاتف ولي الأمر', name: 'guardian_phone', value: p.guardian_phone || '', type: 'tel', inputmode: 'tel' })}
            ${field({ label: 'ملاحظة', name: 'note', value: p.note || '', placeholder: 'اختياري' })}
            <button class="btn btn--gold btn--block" type="submit">حفظ</button>
          </form>`,
          onMount(sheet) {
            sheet.querySelector('#profile-form').addEventListener('submit', async (e) => {
              e.preventDefault();
              const d2 = Object.fromEntries(new FormData(e.target));
              try {
                await s.repo.saveMyProfile({ guardian_phone: d2.guardian_phone, note: d2.note });
                toast('تم الحفظ', 'ok');
                close();
                s.loadPlayerData();
              } catch (err) { toast(err.message, 'error'); }
            });
          },
        });
      };
    },
  };
}
