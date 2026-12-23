import { icon, num, crestSVG, monthLabel, todayISO, fmtDate } from '../util.js';
import { openSheet, confirmSheet, toast, field, formData, selectField } from '../ui.js';
import { ROLE_LABEL } from '../data.js';
import { ENV, APP_VERSION, BAKED } from '../config.js';
import { SheetsRepository } from '../sheets.js';

export function render(ctx) {
  const s = ctx.store;
  const settings = s.user;
  const isSheets = s.mode === 'sheets';
  const branches = s.state.branches;
  const groups = s.state.groups;
  const prices = s.prices || {};
  const perms = {
    admin: ['كل الفروع واللاعبين', 'الاشتراكات والإيصالات', 'المصروفات والإيرادات', 'التقارير المجمّعة'],
    branch_manager: ['لاعبو الفرع المحدد فقط', 'تحصيل الاشتراكات وإصدار الإيصالات', 'مصروفات وإيرادات الفرع', 'تقرير الفرع'],
    coach: ['لاعبو الفرع المحدد', 'تسجيل حضور التدريبات', 'بدون شاشات الحسابات أو الاشتراكات'],
  }[settings.role];

  const html = `
  <div class="card" style="display:flex;align-items:center;gap:13px">
    <img class="logo-round" style="width:54px;height:54px" src="./assets/brand/logo-192.webp" alt="Lyon Aim" />
    <div style="flex:1">
      <div style="font-size:16px;font-weight:800">${settings.name || 'الإدارة'}</div>
      <div class="row-meta"><span>${ROLE_LABEL[settings.role]}</span><span>${settings.role === 'admin' ? 'كل الفروع' : s.branchName(settings.branchId)}</span></div>
    </div>
    <span class="chip ${isSheets ? 'chip--paid' : 'chip--muted'}"><span class="status-dot ${isSheets ? 'on' : ''}"></span>${isSheets ? 'متصل' : 'ديمو'}</span>
  </div>

  ${BAKED ? `
  <div class="section-title">حالة الاتصال</div>
  <div class="card">
    <div class="info-strip ${ctx.store.offline ? 'info-strip--red' : ''}" style="margin-bottom:0">
      ${icon(ctx.store.offline ? 'alert' : 'shield')}
      ${ctx.store.offline ? 'تعذّر الوصول للبيانات — اضغط إعادة المحاولة' : 'البيانات متصلة — أي تعديل بيتحفظ فورًا ويظهر لكل الأجهزة.'}
    </div>
  </div>` : `
  <div class="section-title">الربط بـ Google Sheets</div>
  <div class="card">
    <div class="info-strip ${isSheets ? '' : 'info-strip--blue'}" style="margin-bottom:12px">
      ${icon(isSheets ? 'shield' : 'info')}
      ${isSheets ? 'التطبيق بيقرأ ويكتب في الشيت عن طريق Apps Script. أي تعديل هنا يظهر على الشيت فورًا.' : 'التطبيق دلوقتي على بيانات ديمو محلية. الصق رابط الـ Web App والتوكن عشان يشتغل على الشيت الحقيقي.'}
    </div>
    <form id="conn-form">
      ${field({ label: 'رابط Web App', name: 'url', value: ENV.API_URL, placeholder: 'https://script.google.com/macros/s/.../exec', hint: 'الرابط اللي بيطلع بعد Deploy → Web app' })}
      <div class="btn-row">
        <button class="btn btn--ghost btn--sm" type="button" id="test-conn">${icon('check')} اختبار</button>
        <button class="btn btn--gold btn--sm" type="submit">حفظ وإعادة تحميل</button>
      </div>
    </form>
    ${isSheets ? `<button class="btn btn--outline btn--block btn--sm" id="to-demo" style="margin-top:10px">التبديل مؤقتًا للوضع الديمو</button>` : ''}
  </div>`}

  <div class="section-title">وضع الاستخدام</div>
  <div class="card">
    <div class="segmented" id="role-seg">
      ${Object.entries(ROLE_LABEL).map(([k, v]) => `<button data-role="${k}" class="${settings.role === k ? 'is-on' : ''}">${v}</button>`).join('')}
    </div>
    ${settings.role !== 'admin' ? `
      <div class="field" style="margin-top:12px">
        <label for="branch-pick">الفرع</label>
        <select class="select" id="branch-pick">
          ${branches.map((b) => `<option value="${b.id}" ${b.id === settings.branchId ? 'selected' : ''}>${b.name}</option>`).join('')}
        </select>
      </div>` : ''}
    <ul style="display:grid;gap:7px;margin-top:12px">
      ${perms.map((p) => `<li style="display:flex;gap:8px;font-size:12.5px;align-items:flex-start"><span style="color:var(--ok);margin-top:1px">${icon('check')}</span><span>${p}</span></li>`).join('')}
    </ul>
    <div class="info-strip" style="margin-top:12px">${icon('info')} الدور هنا بيحدد الشاشات على الجهاز ده. الحماية الفعلية للشيت هي توكن الربط — متشاركوش مع حد مش مسؤول.</div>
  </div>

  <div class="section-title">الفروع ${isSheets ? '' : '<button class="link" id="add-branch" style="font-size:12px">+ إضافة</button>'}</div>
  <div class="list">
    ${branches.map((b) => `
      <div class="row">
        <span class="avatar">${icon('building')}</span>
        <span class="row-main"><span class="row-title">${b.name}</span><span class="row-meta"><span>${b.address || ''}</span>${b.days ? `<span>${b.days}</span>` : ''}<span>${num(s.state.players.filter((p) => p.branchId === b.id && p.status === 'active').length)} لاعب</span></span></span>
        <span class="row-end">${isSheets ? '' : `<button class="icon-btn" style="background:#F2F5FA;color:var(--navy-800);border-color:var(--line)" data-edit-branch="${b.id}" aria-label="تعديل">${icon('edit')}</button>`}</span>
      </div>`).join('')}
  </div>

  <div class="section-title">المجموعات ${isSheets ? '' : '<button class="link" id="add-group" style="font-size:12px">+ إضافة</button>'}</div>
  <div class="list">
    ${groups.map((g) => `
      <div class="row">
        <span class="avatar avatar--gold">${icon('users')}</span>
        <span class="row-main">
          <span class="row-title">${g.name}</span>
          <span class="row-meta"><span>${s.branchName(g.branchId)}</span><span>${g.year || ''}</span><span>${g.days || ''}</span></span>
        </span>
        <span class="row-end">${isSheets ? '' : `<button class="icon-btn" style="background:#F2F5FA;color:var(--navy-800);border-color:var(--line)" data-edit-group="${g.id}" aria-label="تعديل">${icon('edit')}</button>`}</span>
      </div>`).join('')}
  </div>

  <div class="section-title">الأسعار الشهرية</div>
  <div class="card">
    <form id="price-form">
      ${(s.state.branches || []).map((b) => {
        const p = prices[b.id] || {};
        const twoTier = !!(p.civil || p.military);
        return `<div style="border-top:1px solid var(--line);padding-top:10px;margin-top:10px">
          <div style="font-weight:800;font-size:13px;margin-bottom:8px">${b.name || b.short}</div>
          ${twoTier
            ? `<div class="field-row">
                 ${field({ label: 'مدني', name: `p_${b.id}_civil`, value: p.civil || '', type: 'number', inputmode: 'numeric' })}
                 ${field({ label: 'عسكري', name: `p_${b.id}_military`, value: p.military || '', type: 'number', inputmode: 'numeric' })}
               </div>`
            : `<div class="field-row">
                 ${field({ label: 'السعر الشهري', name: `p_${b.id}`, value: p.single || '', type: 'number', inputmode: 'numeric' })}
                 <button type="button" class="btn btn--ghost btn--sm" data-two-tier="${b.id}" style="align-self:flex-end;margin-bottom:6px">فئتين (مدني/عسكري)</button>
               </div>`}
        </div>`;
      }).join('')}
      <button class="btn btn--gold btn--block" type="submit" style="margin-top:14px">حفظ الأسعار</button>
      <div class="hint" style="margin-top:8px">السعر بيتحدد من فرع اللاعب، ولو الفرع له فئتين من فئة اللاعب. بيتطبق على الاشتراكات الجديدة فقط.</div>
    </form>
  </div>

  ${ctx.store.mode === 'sheets' && ctx.store.offline ? `
  <div class="info-strip info-strip--red" style="margin-top:12px">
    ${icon('alert')} تعذّر تحديث البيانات${ctx.store.offlineError ? `: ${ctx.store.offlineError}` : ''}
  </div>
  <button class="btn btn--gold btn--block btn--sm" id="retry-load" style="margin-top:8px">إعادة المحاولة</button>` : ''}

  ${isSheets && s.role === 'admin' ? `
  <div class="section-title">المستخدمون <button class="link" id="add-user" style="font-size:12px">+ إضافة</button></div>
  <div class="list" id="users-list">
    <div class="row"><span class="row-main"><span class="row-title">جارٍ التحميل…</span></span></div>
  </div>` : ''}

  <div class="section-title">النسخ الاحتياطي</div>
  <div class="card">
    <p class="muted-note" style="margin-bottom:12px">صدّر نسخة بملف JSON (تفيدك للمراجعة أو لو حبيت ترجع للوضع الديمو).</p>
    <div class="btn-row">
      <button class="btn btn--gold" id="export-btn">${icon('share')} تصدير نسخة</button>
      ${isSheets ? '' : `<button class="btn btn--ghost" id="import-btn">${icon('file')} استيراد نسخة</button>`}
    </div>
    ${isSheets ? '' : `<input type="file" id="import-file" accept="application/json,.json" style="display:none" />`}
  </div>

  ${isSheets ? '' : `
  <div class="section-title">البيانات التجريبية</div>
  <div class="card">
    <div class="btn-row">
      <button class="btn btn--outline btn--sm" id="reset-demo">${icon('star')} إرجاع الديمو</button>
      <button class="btn btn--danger btn--sm" id="start-empty">${icon('trash')} بدء من الصفر</button>
    </div>
    <div class="info-strip info-strip--red" style="margin-top:12px">${icon('alert')} «بدء من الصفر» يمسح اللاعبين والاشتراكات والحركات من هذا الجهاز فقط.</div>
  </div>`}

  <div class="info-strip" style="margin-top:4px">${icon('info')} إصدار التطبيق على هذا الجهاز: <strong>v${APP_VERSION}</strong>${isSheets ? '' : ' — الوضع التجريبي'}</div>

  <div class="section-title">إضافة التطبيق للشاشة الرئيسية</div>
  <div class="card">
    <ol style="display:grid;gap:8px;font-size:12.5px;padding-inline-start:16px">
      <li>افتح رابط التطبيق في <strong>Safari</strong> على الآيفون.</li>
      <li>اضغط زر المشاركة (المربع اللي فوقه سهم).</li>
      <li>اختار <strong>«إضافة إلى الشاشة الرئيسية»</strong> ثم «إضافة».</li>
      <li>هيفتح بأيقونة مستقلة زي أي تطبيق، وبيفضل شغّال أوفلاين لحد ما تحتاج تحفظ تعديل.</li>
    </ol>
  </div>

  <div class="section-title">عن التطبيق</div>
  <div class="card">
    <div class="about-brand">
      <img class="about-brand__logo" src="./assets/brand/aim-logo-navy-145.png" alt="AIM" width="178" height="48" />
      <div class="about-brand__line">ليون إيم أكاديمي — إحدى شركات AIM</div>
    </div>
    <div style="display:grid;gap:6px;font-size:12.5px">
      <div style="display:flex;justify-content:space-between"><span class="muted-note">الإصدار</span><strong>v${APP_VERSION}</strong></div>
      <div style="display:flex;justify-content:space-between"><span class="muted-note">قاعدة البيانات</span><strong>${isSheets ? 'Google Sheets' : 'ديمو محلي (IndexedDB)'}</strong></div>
      <div style="display:flex;justify-content:space-between"><span class="muted-note">الاستضافة</span><strong>Netlify (ثابت)</strong></div>
      <div style="display:flex;justify-content:space-between"><span class="muted-note">الشهر الحالي</span><strong>${monthLabel(ctx.state.month)}</strong></div>
    </div>
  </div>
  <p class="muted-note" style="text-align:center;margin-top:14px">Lyon Aim Academy — نظام الإدارة · ${todayISO()}</p>`;

  return {
    title: 'الإعدادات',
    html,
    mount(root) {
      const retryBtn = root.querySelector('#retry-load');
      if (retryBtn) retryBtn.onclick = () => { toast('بيتم إعادة المحاولة…'); ctx.store.loadRemote(); };
      /* connection */
      const connForm = root.querySelector('#conn-form');
      const testBtn = root.querySelector('#test-conn');
      if (testBtn && connForm) testBtn.onclick = async () => {
        const data = formData(connForm);
        try {
          const repo = new SheetsRepository({ API_URL: data.url });
          const res = await repo.ping();
          toast('الاتصال ناجح — ' + (res.academy || 'جاهز'), 'ok');
        } catch (err) { toast('فشل الاتصال: ' + err.message, 'error'); }
      };
      if (connForm) connForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const data = formData(connForm);
        if (!data.url) { toast('املأ رابط الـWeb App', 'error'); return; }
        s.connect(data.url);
      });
      const toDemo = root.querySelector('#to-demo');
      if (toDemo) toDemo.onclick = () => s.useDemo();

      /* role + branch */
      root.querySelectorAll('#role-seg [data-role]').forEach((b) => b.addEventListener('click', () => {
        s.saveSettings({ role: b.dataset.role }); ctx.refresh();
      }));
      const branchPick = root.querySelector('#branch-pick');
      if (branchPick) branchPick.addEventListener('change', () => { s.saveSettings({ branchId: branchPick.value }); ctx.refresh(); });

      /* branches */
      const addBranch = root.querySelector('#add-branch');
      if (addBranch) addBranch.onclick = () => branchSheet(ctx, null);
      root.querySelectorAll('[data-edit-branch]').forEach((b) => b.addEventListener('click', () => branchSheet(ctx, s.branch(b.dataset.editBranch))));

      /* groups */
      const addGroup = root.querySelector('#add-group');
      if (addGroup) addGroup.onclick = () => groupSheet(ctx, null);
      root.querySelectorAll('[data-edit-group]').forEach((b) => b.addEventListener('click', () => groupSheet(ctx, s.group(b.dataset.editGroup))));

      /* prices */
      root.querySelectorAll('[data-two-tier]').forEach((btn) => btn.addEventListener('click', () => {
        const bid = btn.dataset.twoTier;
        const p = { ...(s.prices[bid] || {}) };
        if (!p.civil && !p.military) { p.civil = p.single || ''; p.military = ''; delete p.single; }
        s.prices = { ...s.prices, [bid]: p };
        ctx.refresh();
      }));
      root.querySelector('#price-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const data = formData(e.target);
        const map = {};
        Object.keys(data).forEach((k) => {
          if (!k.startsWith('p_')) return;
          const rest = k.slice(2);
          const m = rest.match(/^(.*)_(civil|military)$/);
          const bid = m ? m[1] : rest;
          map[bid] = map[bid] || {};
          if (m) map[bid][m[2]] = data[k];
          else map[bid].single = data[k];
        });
        await s.savePrices(map);
        toast('تم حفظ الأسعار', 'ok');
      });

      /* users (admin only) */
      const usersList = root.querySelector('#users-list');
      if (usersList) {
        const roleLabel = { manager: 'مدير', branch_admin: 'إداري فرع', coach: 'مدرب' };
        const paint = (users) => {
          usersList.innerHTML = users.map((u) => `
            <div class="row">
              <span class="avatar">${icon('users')}</span>
              <span class="row-main">
                <span class="row-title">${u.name}</span>
                <span class="row-meta"><span>${u.phone}</span><span>${roleLabel[u.role] || u.role}</span><span>${u.branch_id ? s.branchName(u.branch_id) : 'كل الفروع'}</span><span>${u.active ? 'مفعّل' : 'موقوف'}</span></span>
              </span>
              <span class="row-end"><button class="icon-btn" data-toggle-user="${u.id}" data-active="${u.active ? '0' : '1'}" aria-label="تفعيل/إيقاف">${u.active ? '⏸' : '▶'}</button></span>
            </div>`).join('') || '<div class="row"><span class="row-main"><span class="row-title">مفيش مستخدمين</span></span></div>';
          usersList.querySelectorAll('[data-toggle-user]').forEach((b) => b.onclick = async () => {
            try { await s.repo.setUserActive(b.dataset.toggleUser, b.dataset.active === '1'); paint(await s.repo.listUsers()); toast('تم التحديث', 'ok'); }
            catch (err) { toast(err.message, 'error'); }
          });
        };
        s.repo.listUsers().then(paint).catch((err) => { usersList.innerHTML = `<div class="row"><span class="row-main"><span class="row-title">${err.message}</span></span></div>`; });

        root.querySelector('#add-user').onclick = () => {
          const { close } = openSheet({
            title: 'إضافة مستخدم',
            body: `<form id="user-form">
              ${field({ label: 'الاسم', name: 'name', required: true })}
              ${field({ label: 'الموبايل', name: 'phone', type: 'tel', inputmode: 'tel', required: true, placeholder: '01xxxxxxxxx' })}
              ${field({ label: 'الرقم السري', name: 'password', type: 'password', inputmode: 'numeric', required: true, placeholder: '٤ أرقام على الأقل' })}
              ${selectField({ label: 'الدور', name: 'role', value: 'branch_admin', options: [{ value: 'manager', label: 'مدير' }, { value: 'branch_admin', label: 'إداري فرع' }, { value: 'coach', label: 'مدرب' }, { value: 'player', label: 'لاعب / ولي أمر' }] })}
              ${selectField({ label: 'الفرع', name: 'branch_id', value: branches[0]?.id || '', options: branches.map((b) => ({ value: b.id, label: b.name })), hint: 'مطلوب لإداري الفرع والمدرب — المدير بيشوف كل الفروع' })}
              ${selectField({ label: 'اللاعب (لو الدور لاعب)', name: 'player_id', value: '', options: [{ value: '', label: '— بدون —' }].concat((s.state.players || []).slice().sort((a, b) => a.fullName.localeCompare(b.fullName, 'ar')).map((p) => ({ value: p.id, label: `${p.fullName} — ${s.branchName(p.branchId)}` }))), hint: 'اللاعب هو اللي بيشوف حضوره واشتراكه وإيصالاته بس' })}
              <button class="btn btn--gold btn--block" type="submit">حفظ</button>
            </form>`,
            onMount(sheet) {
              sheet.querySelector('#user-form').addEventListener('submit', async (e) => {
                e.preventDefault();
                const d = Object.fromEntries(new FormData(e.target));
                try {
                  await s.repo.saveUser({ name: d.name, phone: d.phone, password: d.password, role: d.role, branch_id: d.branch_id, player_id: d.player_id });
                  toast('تم إضافة المستخدم', 'ok');
                  close();
                  s.repo.listUsers().then(paint);
                } catch (err) { toast(err.message, 'error'); }
              });
            },
          });
        };
      }

      /* backup */
      root.querySelector('#export-btn').onclick = async () => {
        try {
          const payload = await s.exportBackup();
          const name = `lyon-aim-backup-${todayISO()}.json`;
          const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
          const file = new File([blob], name, { type: 'application/json' });
          if (navigator.canShare && navigator.canShare({ files: [file] })) {
            await navigator.share({ files: [file], title: 'نسخة احتياطية — Lyon Aim' });
          } else {
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 4000);
          }
          toast('تم تجهيز النسخة الاحتياطية', 'ok');
        } catch (err) {
          if (err && err.name === 'AbortError') return;
          toast('تعذّر التصدير: ' + err.message, 'error');
        }
      };

      const fileInput = root.querySelector('#import-file');
      const importBtn = root.querySelector('#import-btn');
      if (importBtn) importBtn.onclick = () => fileInput.click();
      if (fileInput) fileInput.addEventListener('change', async () => {
        const file = fileInput.files?.[0];
        if (!file) return;
        try {
          const payload = JSON.parse(await file.text());
          const ok = await confirmSheet({
            title: 'استيراد نسخة',
            message: `الملف فيه ${payload?.data?.players?.length ?? 0} لاعب و${payload?.data?.receipts?.length ?? 0} إيصال. هيتم استبدال البيانات الحالية.`,
            confirmText: 'استيراد', danger: true,
          });
          if (!ok) { fileInput.value = ''; return; }
          await s.importBackup(payload);
          toast('تم الاستيراد', 'ok'); ctx.refresh();
        } catch (err) { toast('ملف غير صالح: ' + err.message, 'error'); }
        finally { fileInput.value = ''; }
      });

      const reset = root.querySelector('#reset-demo');
      if (reset) reset.onclick = async () => {
        const ok = await confirmSheet({ title: 'إرجاع الديمو', message: 'هيتم استبدال البيانات الحالية بالبيانات التجريبية الأصلية.', confirmText: 'إرجاع', danger: true });
        if (ok) { await s.resetDemo(); toast('تم إرجاع البيانات التجريبية', 'ok'); ctx.refresh(); }
      };
      const empty = root.querySelector('#start-empty');
      if (empty) empty.onclick = async () => {
        const ok = await confirmSheet({ title: 'بدء من الصفر', message: 'هيتم مسح كل اللاعبين والاشتراكات والحركات من هذا الجهاز.', confirmText: 'مسح', danger: true });
        if (ok) { await s.startEmpty(); toast('تم المسح', 'ok'); ctx.go('/players'); }
      };
    },
  };
}

function branchSheet(ctx, branch) {
  const s = ctx.store;
  const { close } = openSheet({
    title: branch ? 'تعديل فرع' : 'فرع جديد',
    body: `<form id="br-form">
      ${field({ label: 'اسم الفرع', name: 'name', value: branch?.name || '', required: true, placeholder: 'فرع ...' })}
      ${field({ label: 'الاسم المختصر', name: 'short', value: branch?.short || '', placeholder: 'يظهر في الهيدر' })}
      ${field({ label: 'كود الفرع (3 حروف)', name: 'code', value: branch?.code || '', required: true, placeholder: 'FRD', hint: 'يُستخدم في ترقيم الإيصالات' })}
      <button class="btn btn--gold btn--block" type="submit">حفظ</button>
    </form>`,
    onMount(sheet) {
      sheet.querySelector('#br-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const data = formData(e.target);
        try {
          await s.saveBranch({ ...data, id: branch?.id, code: data.code.toUpperCase() });
          close(); toast('تم حفظ الفرع', 'ok'); ctx.refresh();
        } catch (err) { toast(err.message, 'error'); }
      });
    },
  });
}

function groupSheet(ctx, group) {
  const s = ctx.store;
  const branches = s.state.branches;
  const { close } = openSheet({
    title: group ? 'تعديل مجموعة' : 'مجموعة جديدة',
    body: `<form id="gr-form">
      ${field({ label: 'اسم المجموعة', name: 'name', value: group?.name || '', required: true, placeholder: 'مواليد 2016' })}
      ${selectField({ label: 'الفرع', name: 'branchId', value: group?.branchId || branches[0]?.id, options: branches.map((b) => ({ value: b.id, label: b.name })) })}
      <div class="field-row">
        ${field({ label: 'سنة الميلاد', name: 'year', value: group?.year || 2016, type: 'number', inputmode: 'numeric' })}
        ${field({ label: 'المدرب', name: 'coach', value: group?.coach || '' })}
      </div>
      ${field({ label: 'أيام التدريب', name: 'days', value: group?.days || '', placeholder: 'السبت والثلاثاء' })}
      <button class="btn btn--gold btn--block" type="submit">حفظ</button>
    </form>`,
    onMount(sheet) {
      sheet.querySelector('#gr-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          await s.saveGroup({ ...formData(e.target), id: group?.id });
          close(); toast('تم حفظ المجموعة', 'ok'); ctx.refresh();
        } catch (err) { toast(err.message, 'error'); }
      });
    },
  });
}
