/* الأخبار: المدير ينشر، اللاعب يقرأ أخبار فرعه بس */
import { icon, fmtDate, esc, todayISO, driveImg } from '../util.js';
import { shrink } from './photos.js';
import { emptyState, openSheet, field, selectField, toast, confirmSheet } from '../ui.js';

export function render(ctx) {
  const s = ctx.store;
  const isManager = s.role === 'admin';
  const posts = s.news || [];
  const branches = s.state.branches || [];
  const branchName = (id) => (id ? (branches.find((b) => b.id === id)?.short || id) : 'كل الفروع');

  const today = todayISO();
  const events = (s.events || []).slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const nextEvent = events.filter((e) => String(e.date || '') >= today)[0] || null;
  const eventCard = isManager ? `
  <div class="card" style="margin-bottom:12px">
    <div style="display:flex;justify-content:space-between;align-items:center">
      <div style="font-size:14px;font-weight:800">${icon('star')} الإيفنت القادم</div>
      <button class="btn btn--ghost btn--sm" id="edit-event">${nextEvent ? 'تعديل' : 'إضافة'}</button>
    </div>
    ${nextEvent ? `<div style="margin-top:8px;font-size:13px"><strong>${esc(nextEvent.title)}</strong><div class="row-meta">${fmtDate(nextEvent.date, true)}${nextEvent.time ? ' · ' + esc(nextEvent.time) : ''}${nextEvent.place ? ' · ' + esc(nextEvent.place) : ''}</div></div>
      <button class="btn btn--danger btn--sm" id="del-event" style="margin-top:8px">حذف الإيفنت</button>` : `<p class="muted-note" style="margin-top:6px">مفيش إيفنت — أضف واحد يظهر للاعبين.</p>`}
  </div>` : '';
  const html = `
  ${eventCard}
  ${isManager ? `<button class="btn btn--gold btn--block" id="new-post" style="margin-bottom:12px">${icon('plus')} خبر جديد</button>` : ''}
  ${posts.length ? posts.map((n) => `
    <div class="card" style="margin-bottom:12px">
      ${n.image_url ? `<img src="${esc(driveImg(n.image_url))}" alt="" style="width:100%;border-radius:14px;margin-bottom:10px;display:block" loading="lazy" />` : ''}
      <div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start">
        <div>
          <div style="font-size:15.5px;font-weight:800">${esc(n.title || '')}</div>
          <div class="row-meta" style="margin-top:3px">${fmtDate(n.date)} · ${branchName(n.branch_id)}</div>
        </div>
        ${String(n.status) === 'draft' ? `<span class="chip chip--muted">مسودّة</span>` : ''}
      </div>
      <p style="font-size:13px;line-height:1.9;margin-top:8px;white-space:pre-wrap">${esc(n.body || '')}</p>
      ${isManager ? `<div class="btn-row" style="margin-top:10px">
        <button class="btn btn--ghost btn--sm" data-edit="${esc(n.id)}">${icon('settings')} تعديل</button>
        <button class="btn btn--danger btn--sm" data-del="${esc(n.id)}">حذف</button>
      </div>` : ''}
    </div>`).join('') : `<div class="card">${emptyState(isManager ? 'مفيش أخبار منشورة' : 'مفيش أخبار لفرعك لسه', isManager ? 'اضغط «خبر جديد» واكتب أول خبر' : 'هتظهر هنا أول ما الإدارة تنشر', 'info')}</div>`}`;

  const form = (post) => `
    <form id="post-form">
      ${field({ label: 'العنوان', name: 'title', value: post?.title || '', required: true })}
      <div class="field"><label for="body">النص</label><textarea class="input" id="body" name="body" rows="5" required>${esc(post?.body || '')}</textarea></div>
      ${selectField({ label: 'الفرع', name: 'branch_id', value: post?.branch_id || '', options: [{ value: '', label: 'كل الفروع' }].concat(branches.map((b) => ({ value: b.id, label: b.name }))) })}
      ${field({ label: 'تاريخ الخبر', name: 'date', value: (post?.date || '').slice(0, 10), type: 'date' })}
      ${selectField({ label: 'الحالة', name: 'status', value: post?.status || 'published', options: [{ value: 'published', label: 'منشور' }, { value: 'draft', label: 'مسودّة' }] })}
      <button class="btn btn--gold btn--block" type="submit">حفظ الخبر</button>
    </form>`;

  const openForm = (post) => {
    const { close } = openSheet({
      title: post ? 'تعديل الخبر' : 'خبر جديد',
      body: form(post),
      onMount(sheet) {
        sheet.querySelector('#post-form').addEventListener('submit', async (e) => {
          e.preventDefault();
          const d = Object.fromEntries(new FormData(e.target));
          try {
            await s.repo.saveNews({ ...(post || {}), ...d });
            toast('تم الحفظ', 'ok');
            close();
            s.loadNews();
          } catch (err) { toast(err.message, 'error'); }
        });
      },
    });
  };

  return {
    title: 'الأخبار',
    html,
    mount(root) {
      const evBtn = root.querySelector('#edit-event');
      if (evBtn) evBtn.onclick = () => openEventForm(s, nextEvent, branches);
      const delBtn = root.querySelector('#del-event');
      if (delBtn) delBtn.onclick = async () => {
        const ok = await confirmSheet({ title: 'حذف الإيفنت', message: 'هيتشال من صفحة كل اللاعبين.', confirmText: 'حذف', danger: true });
        if (!ok) return;
        try { await s.repo.deleteEvent(nextEvent.id); toast('تم الحذف', 'ok'); s.loadEvents(); }
        catch (err) { toast(err.message, 'error'); }
      };
      const add = root.querySelector('#new-post');
      if (add) add.onclick = () => openForm(null);
      root.querySelectorAll('[data-edit]').forEach((b) => {
        b.onclick = () => openForm(posts.find((p) => p.id === b.dataset.edit));
      });
      root.querySelectorAll('[data-del]').forEach((b) => {
        b.onclick = async () => {
          const ok = await confirmSheet({ title: 'حذف الخبر', message: 'هيتشال من عند كل اللاعبين.', confirmText: 'حذف', danger: true });
          if (!ok) return;
          try { await s.repo.deleteNews(b.dataset.del); toast('تم الحذف', 'ok'); s.loadNews(); }
          catch (err) { toast(err.message, 'error'); }
        };
      });
    },
  };
}


/* فورم الإيفنت (للمدير) */
function openEventForm(s, ev, branches) {
  const { close } = openSheet({
    title: ev ? 'تعديل الإيفنت' : 'إيفنت جديد',
    body: `<form id="event-form">
      ${field({ label: 'عنوان الإيفنت', name: 'title', value: ev?.title || '', required: true })}
      <div class="field-row">
        ${field({ label: 'التاريخ', name: 'date', type: 'date', value: (ev?.date || '').slice(0, 10), required: true })}
        ${field({ label: 'الميعاد', name: 'time', value: ev?.time || '', placeholder: '5:00 م' })}
      </div>
      ${field({ label: 'المكان', name: 'place', value: ev?.place || '', placeholder: 'ملعب الأكاديمية' })}
      <div class="field"><label for="ev-body">وصف قصير</label><textarea class="input" id="ev-body" name="body" rows="3">${esc(ev?.body || '')}</textarea></div>
      ${selectField({ label: 'الفرع', name: 'branch_id', value: ev?.branch_id || '', options: [{ value: '', label: 'كل الفروع' }].concat(branches.map((b) => ({ value: b.id, label: b.name }))) })}
      <div class="field"><label for="ev-photo">صورة (اختياري)</label><input class="input" id="ev-photo" type="file" accept="image/*" /></div>
      <div id="ev-status" class="muted-note" style="margin:6px 0 10px"></div>
      <button class="btn btn--gold btn--block" type="submit">حفظ الإيفنت</button>
    </form>`,
    onMount(sheet) {
      sheet.querySelector('#event-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const form = e.target;
        const d = Object.fromEntries(new FormData(form));
        const file = form.querySelector('#ev-photo').files[0];
        const status = form.querySelector('#ev-status');
        const btn = form.querySelector('button[type=submit]');
        btn.disabled = true;
        try {
          let image_url = ev?.image_url || '';
          if (file) {
            status.textContent = 'بيتم رفع الصورة…';
            const data = await shrink(file, 1200);
            const up = await s.repo.uploadImage({ data, name: file.name, branch_id: d.branch_id || '' });
            image_url = up.url;
          }
          const evTime = String(d.time || '').trim();
          await s.repo.saveEvent({ ...(ev || {}), ...d, time: evTime ? "'" + evTime : '', image_url });
          toast('تم حفظ الإيفنت', 'ok');
          close();
          s.loadEvents();
        } catch (err) { status.textContent = ''; toast(err.message, 'error'); }
        finally { btn.disabled = false; }
      });
    },
  });
}
