/* ألبوم الصور: المدير يرفع، واللاعب يشوف صور فرعه */
import { icon, esc, fmtDate, driveImg } from '../util.js';
import { emptyState, toast, confirmSheet, openSheet, field, selectField } from '../ui.js';

/* تصغير الصورة قبل الرفع (عشان الرفع يبقى سريع على الموبايل) */
export function shrink(file, max = 1400) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      try {
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
        const data = canvas.toDataURL('image/jpeg', 0.82);
        URL.revokeObjectURL(url);
        resolve(data);
      } catch (e) { URL.revokeObjectURL(url); reject(e); }
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('تعذّر قراءة الصورة')); };
    img.src = url;
  });
}

export function render(ctx) {
  const s = ctx.store;
  const isManager = s.role === 'admin';
  const photos = s.photos || [];
  const branches = s.state.branches || [];
  const branchName = (id) => (id ? (branches.find((b) => b.id === id)?.short || id) : 'عامة');

  const html = `
  ${isManager ? `<button class="btn btn--gold btn--block" id="add-photo" style="margin-bottom:12px">${icon('plus')} رفع صور</button>` : ''}
  ${photos.length ? `<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
    ${photos.map((p) => `
      <figure style="margin:0;background:#fff;border-radius:14px;overflow:hidden;box-shadow:0 6px 18px rgba(14,31,66,.08)">
        <img src="${esc(driveImg(p.url))}" alt="${esc(p.caption || '')}" loading="lazy" style="width:100%;aspect-ratio:1/1;object-fit:cover;display:block" />
        <figcaption style="padding:8px 10px">
          <div style="font-size:11.5px;color:#5A6A85">${branchName(p.branch_id)} · ${fmtDate(p.date)}</div>
          ${p.caption ? `<div style="font-size:12px;margin-top:2px">${esc(p.caption)}</div>` : ''}
          ${isManager ? `<button class="btn btn--ghost btn--sm" data-del-photo="${esc(p.id)}" style="margin-top:6px;width:100%">حذف</button>` : ''}
        </figcaption>
      </figure>`).join('')}
  </div>` : `<div class="card">${emptyState(isManager ? 'مفيش صور مرفوعة' : 'مفيش صور لفرعك لسه', isManager ? 'ارفع أول صور للتدريبات' : 'هتظهر هنا أول ما الإدارة ترفع صور', 'star')}</div>`}`;

  return {
    title: 'الصور',
    html,
    mount(root) {
      const add = root.querySelector('#add-photo');
      if (add) add.onclick = () => {
        const { close } = openSheet({
          title: 'رفع صور',
          body: `<form id="photo-form">
            ${selectField({ label: 'الفرع (اختياري)', name: 'branch_id', value: '', hint: 'لو ما اخترتش فرع، الصورة تتحفظ «عامة» وتظهر لكل الفروع.', options: [{ value: '', label: 'عامة (كل الفروع)' }].concat(branches.map((b) => ({ value: b.id, label: b.name }))) })}
            ${field({ label: 'تعليق (اختياري)', name: 'caption', placeholder: 'مثال: تدريب الأحد' })}
            <div class="field"><label for="photo-file">الصور</label>
              <input class="input" id="photo-file" type="file" accept="image/*" multiple />
            </div>
            <div id="upload-status" class="muted-note" style="margin:6px 0 10px"></div>
            <button class="btn btn--gold btn--block" type="submit">رفع</button>
          </form>`,
          onMount(sheet) {
            sheet.querySelector('#photo-form').addEventListener('submit', async (e) => {
              e.preventDefault();
              const form = e.target;
              const d = Object.fromEntries(new FormData(form));
              const input = form.querySelector('#photo-file');
              const files = Array.from(input.files || []);
              const status = form.querySelector('#upload-status');
              if (!files.length) { toast('اختار صورة الأول', 'error'); return; }
              const btn = form.querySelector('button[type=submit]');
              btn.disabled = true;
              try {
                for (let i = 0; i < files.length; i++) {
                  status.textContent = `بيتم رفع صورة ${i + 1} من ${files.length}…`;
                  const data = await shrink(files[i]);
                  await s.repo.savePhoto({ data, name: files[i].name, branch_id: d.branch_id || '', caption: d.caption || '' });
                }
                status.textContent = 'تم الرفع';
                toast('تم رفع الصور', 'ok');
                close();
                s.loadPhotos();
              } catch (err) {
                status.textContent = '';
                toast(err.message, 'error');
              } finally { btn.disabled = false; }
            });
          },
        });
      };
      root.querySelectorAll('[data-del-photo]').forEach((b) => {
        b.onclick = async () => {
          const ok = await confirmSheet({ title: 'حذف الصورة', message: 'هتتشال من الألبوم ومن Drive.', confirmText: 'حذف', danger: true });
          if (!ok) return;
          try { await s.repo.deletePhoto(b.dataset.delPhoto); toast('تم الحذف', 'ok'); s.loadPhotos(); }
          catch (err) { toast(err.message, 'error'); }
        };
      });
    },
  };
}
