/* التسجيل الذاتي للاعبين: فورم من غير حساب + شاشة مراجعة للمدير */
import { icon, fmtDate, esc } from '../util.js';
import { emptyState, openSheet, field, selectField, toast, confirmSheet } from '../ui.js';
import { shrink } from './photos.js';

export function render(ctx) {
  const s = ctx.store;
  const branches = s.state.branches || [];
  const list = s.registrations || [];
  const branchName = (id) => branches.find((b) => b.id === id)?.name || id;
  const pending = list.filter((r) => String(r.status) === 'pending');

  const html = `
  <div class="card" style="margin-bottom:12px">
    <div style="display:flex;justify-content:space-between;align-items:center">
      <div>
        <div style="font-size:15px;font-weight:800">طلبات التسجيل</div>
        <div class="row-meta">${pending.length} طلب قيد المراجعة · ${list.length} إجمالي</div>
      </div>
      <button class="btn btn--ghost btn--sm" id="refresh-regs">${icon('clock')} تحديث</button>
    </div>
  </div>
  ${list.length ? list.map((r) => `
    <div class="card" style="margin-bottom:10px">
      <div style="display:flex;gap:12px">
        <div id="ph-${esc(r.id)}" style="width:64px;height:64px;border-radius:14px;background:#EEF2F8;flex:0 0 auto;overflow:hidden;display:flex;align-items:center;justify-content:center;color:#98A6BC">${icon('users')}</div>
        <div style="flex:1">
          <div style="font-size:15px;font-weight:800">${esc(r.name)}</div>
          <div class="row-meta">${esc(branchName(r.branch_id))} · مواليد ${esc(String(r.birth_date || '').slice(0, 4))} · <span dir="ltr">${esc(r.whatsapp)}</span></div>
          <div class="row-meta">${fmtDate(r.date)}</div>
        </div>
        <span class="chip ${r.status === 'accepted' ? 'chip--paid' : (r.status === 'rejected' ? 'chip--due' : 'chip--muted')}">
          ${r.status === 'accepted' ? 'مقبول' : (r.status === 'rejected' ? 'مرفوض' : 'قيد المراجعة')}
        </span>
      </div>
      ${r.status === 'pending' ? `<div class="btn-row" style="margin-top:10px">
        <button class="btn btn--gold btn--sm" data-accept="${esc(r.id)}">قبول</button>
        <button class="btn btn--danger btn--sm" data-reject="${esc(r.id)}">رفض</button>
      </div>` : (r.admin_note ? `<div class="muted-note" style="margin-top:8px">ملاحظة: ${esc(r.admin_note)}</div>` : '')}
    </div>`).join('') : `<div class="card">${emptyState('مفيش طلبات لسه', 'اللاعب بيسجل نفسه من شاشة الدخول', 'users')}</div>`}`;

  return {
    title: 'طلبات التسجيل',
    html,
    mount(root) {
      const s2 = ctx.store;
      root.querySelector('#refresh-regs').onclick = () => s2.loadRegistrations();
      /* صور الطلبات بتتجاب واحدة واحدة (المجلد خاص) */
      list.filter((r) => r.has_photo).forEach(async (r) => {
        try {
          const d = await s2.repo.registrationPhoto(r.id);
          const box = root.querySelector(`#ph-${CSS.escape(r.id)}`);
          if (box && d && d.data) box.innerHTML = `<img src="${d.data}" alt="" style="width:100%;height:100%;object-fit:cover" />`;
        } catch (e) { /* ignore */ }
      });
      root.querySelectorAll('[data-accept]').forEach((b) => {
        b.onclick = () => {
          const reg = list.find((r) => r.id === b.dataset.accept);
          const { close } = openSheet({
            title: 'قبول الطلب',
            body: `<form id="accept-form">
              <div class="info-strip" style="margin-bottom:12px">${icon('info')} هيتضاف اللاعب في تاب ${esc(branchName(reg.branch_id))} ويتعمل له حساب دخول.</div>
              ${field({ label: 'الرقم السري للحساب', name: 'password', value: '', placeholder: 'سيبه فاضي ويتولد تلقائيًا' })}
              ${selectField({ label: 'الفئة', name: 'category', value: '', options: [{ value: '', label: '— بدون —' }, { value: 'مدني', label: 'مدني' }, { value: 'عسكري', label: 'عسكري' }] })}
              <button class="btn btn--gold btn--block" type="submit">قبول وإضافة اللاعب</button>
            </form>`,
            onMount(sheet) {
              sheet.querySelector('#accept-form').addEventListener('submit', async (e) => {
                e.preventDefault();
                const d = Object.fromEntries(new FormData(e.target));
                try {
                  const res = await s2.repo.acceptRegistration({ id: reg.id, password: d.password || '', category: d.category || '' });
                  close();
                  openSheet({
                    title: 'تم قبول الطلب',
                    body: `<div class="card" style="margin-bottom:12px">
                        <div style="font-size:13px">اللاعب اتضاف في فرعه، والحساب جاهز.</div>
                        <div style="margin-top:10px;font-size:13px">الموبايل: <strong dir="ltr">${esc(res.phone)}</strong></div>
                        <div style="margin-top:6px;font-size:13px">الرقم السري: <strong dir="ltr" style="font-size:17px">${esc(res.password)}</strong></div>
                        ${res.generated ? '<p class="muted-note" style="margin-top:10px">الرقم ده بيظهر مرة واحدة بس — ابعتله للاعب دلوقتي.</p>' : ''}
                      </div>
                      <button class="btn btn--gold btn--block" id="copy-cred">نسخ بيانات الدخول</button>`,
                    onMount(sheet2) {
                      sheet2.querySelector('#copy-cred').onclick = async () => {
                        try {
                          await navigator.clipboard.writeText(`Lyon Aim Academy\nالموبايل: ${res.phone}\nالرقم السري: ${res.password}\nhttps://mohamedalanwar282-spec.github.io/lyon-aim-app/`);
                          toast('تم النسخ', 'ok');
                        } catch (e) { toast('تعذّر النسخ', 'error'); }
                      };
                    },
                  });
                  s2.loadRegistrations();
                } catch (err) { toast(err.message, 'error'); }
              });
            },
          });
        };
      });
      root.querySelectorAll('[data-reject]').forEach((b) => {
        b.onclick = async () => {
          const ok = await confirmSheet({ title: 'رفض الطلب', message: 'مش هيتضاف لاعب ولا هيتعمل حساب.', confirmText: 'رفض', danger: true });
          if (!ok) return;
          try { await s2.repo.rejectRegistration({ id: b.dataset.reject, note: '' }); toast('تم الرفض', 'ok'); s2.loadRegistrations(); }
          catch (err) { toast(err.message, 'error'); }
        };
      });
    },
  };
}

/* فورم التسجيل الذاتي — بيتفتح من شاشة الدخول */
export function openRegisterForm(store) {
  const branches = store.state.branches || [];
  const { close } = openSheet({
    title: 'سجّل نفسك',
    body: `<form id="reg-form">
      ${field({ label: 'الاسم بالكامل', name: 'name', required: true })}
      ${field({ label: 'تاريخ الميلاد', name: 'birth_date', type: 'date', required: true })}
      ${field({ label: 'رقم الواتساب', name: 'whatsapp', type: 'tel', inputmode: 'tel', required: true, placeholder: '01xxxxxxxxx' })}
      ${selectField({ label: 'الفرع', name: 'branch_id', value: branches[0]?.id || '', options: branches.map((b) => ({ value: b.id, label: b.name })) })}
      <div class="field"><label for="reg-photo">صورة شخصية *</label>
        <input class="input" id="reg-photo" type="file" accept="image/*" capture="user" required />
        <div class="hint">صورة واضحة للاعب — من الكاميرا أو من الصور.</div>
      </div>
      <div id="reg-status" class="muted-note" style="margin:6px 0 10px"></div>
      <button class="btn btn--gold btn--block" type="submit">إرسال الطلب</button>
    </form>`,
    onMount(sheet) {
      const reqId = 'rg-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8);
      sheet.querySelector('#reg-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const form = e.target;
        const d = Object.fromEntries(new FormData(form));
        const file = form.querySelector('#reg-photo').files[0];
        const phone = String(d.whatsapp || '').replace(/[^\d]/g, '');
        const status = form.querySelector('#reg-status');
        const btn = form.querySelector('button[type=submit]');
        if (btn.disabled) return;
        if (!d.name || String(d.name).trim().length < 3) { toast('اكتب الاسم بالكامل', 'error'); return; }
        if (!d.birth_date) { toast('تاريخ الميلاد مطلوب', 'error'); return; }
        if (!(phone.length >= 10 && phone.length <= 15)) { toast('رقم الواتساب غير صحيح', 'error'); return; }
        if (!d.branch_id) { toast('اختار الفرع', 'error'); return; }
        if (!file) { toast('الصورة الشخصية مطلوبة', 'error'); return; }
        btn.disabled = true;
        try {
          let photo = '';
          if (file) { status.textContent = 'بيتم تجهيز الصورة…'; photo = await shrink(file, 1000); }
          status.textContent = 'بيتم الإرسال…';
          const res = await store.repo.register({ name: d.name, birth_date: d.birth_date, whatsapp: d.whatsapp, branch_id: d.branch_id, photo, requestId: reqId });
          if (res && res.duplicate) {
            close();
            openSheet({
              title: 'اللاعب مسجل بالفعل',
              body: `<div class="card"><div style="font-size:14px;font-weight:800;margin-bottom:8px">${res.player_name ? esc(res.player_name) : 'اللاعب ده'} مسجل بالفعل</div>
                <p class="muted-note">مش محتاج تسجّل تاني — كلّم الإدارة لو محتاج بيانات الدخول أو نسيت الرقم السري.</p></div>
                <button class="btn btn--gold btn--block" id="dup-done">تمام</button>`,
              onMount(sh, closeSheet) { sh.querySelector('#dup-done').onclick = () => closeSheet(); },
            });
            return;
          }
          close();
          openSheet({
            title: 'تم إرسال الطلب',
            body: `<div class="card"><div style="font-size:14px;font-weight:800;margin-bottom:8px">وصلنا طلبك</div>
              <p class="muted-note">الإدارة هتراجع الطلب وهتوصلك بيانات الدخول على رقم الواتساب اللي كتبته.</p></div>
              <button class="btn btn--gold btn--block" id="reg-done">تمام</button>`,
            onMount(sheet2, close2) { sheet2.querySelector('#reg-done').onclick = () => close2(); },
          });
        } catch (err) {
          status.textContent = '';
          toast(err.message, 'error');
        } finally { btn.disabled = false; }
      });
    },
  });
}
