import { icon, money, num, fmtDate, initials, monthLabel, shiftMonth, esc } from '../util.js';
import { openSheet, confirmSheet, toast, field, selectField, formData, emptyState } from '../ui.js';

const ui = { q: '', branchId: '', groupId: '' };

export function render(ctx, route) {
  if (route.param) return detail(ctx, route.param);
  const s = ctx.store;
  const isAdmin = s.role === 'admin';
  const branches = s.state.branches.filter((b) => s.scopeBranchIds().includes(b.id));
  const groups = s.visibleGroups();
  const canEdit = s.can('managePlayers');

  const html = `
  <div class="page-head">
    <div>
      <p id="players-count" style="font-size:13px;font-weight:700;color:var(--muted)"></p>
    </div>
    ${canEdit ? `<button class="btn btn--gold btn--sm" id="add-player">${icon('plus')} لاعب جديد</button>` : `<span class="chip chip--muted">عرض فقط</span>`}
  </div>

  <div class="search-wrap">
    ${icon('search')}
    <input class="input" id="player-search" type="search" placeholder="ابحث بالاسم أو ولي الأمر أو الهاتف" value="${esc(ui.q)}" />
  </div>

  <div class="filters" id="branch-filters">
    <button class="filter ${ui.branchId === '' ? 'is-active' : ''}" data-branch="">كل الفروع</button>
    ${branches.map((b) => `<button class="filter ${ui.branchId === b.id ? 'is-active' : ''}" data-branch="${b.id}">${b.short}</button>`).join('')}
  </div>
  <select class="select" id="group-select" style="margin-bottom:4px;font-size:13px;font-weight:700;padding:10px 12px">
    <option value="">كل المجموعات</option>
    ${groups.filter((g) => !ui.branchId || g.branchId === ui.branchId).map((g) => `<option value="${g.id}" ${ui.groupId === g.id ? 'selected' : ''}>${g.name} — ${s.branchName(g.branchId)}</option>`).join('')}
  </select>

  <div class="list" id="players-list"></div>`;

  const paint = (root) => {
    const list = root.querySelector('#players-list');
    const rows = s.players({ q: ui.q, branchId: ui.branchId, groupId: ui.groupId });
    root.querySelector('#players-count').textContent = `${num(rows.length)} لاعب · ${ui.groupId ? s.group(ui.groupId)?.name : 'كل المجموعات'}`;
    list.innerHTML = rows.length ? rows.map((p) => `
      <button class="row" data-player="${p.id}">
        <span class="avatar">${initials(p.fullName)}</span>
        <span class="row-main">
          <span class="row-title">${esc(p.fullName)}</span>
          <span class="row-meta">
            <span>${s.group(p.groupId)?.name || '—'}</span>
            ${s.group(p.groupId)?.name?.includes(String(p.birthYear)) ? '' : `<span>مواليد ${p.birthYear}</span>`}
            ${isAdmin ? `<span>${s.branchName(p.branchId)}</span>` : ''}
          </span>
        </span>
        <span class="row-end">
          ${p.status === 'active' ? '<span class="chip chip--paid">نشط</span>' : '<span class="chip chip--muted">مؤرشف</span>'}
          ${icon('next')}
        </span>
      </button>`).join('') : emptyState('لا يوجد لاعبون مطابقون', 'جرّب كلمة بحث أخرى أو أضف لاعبًا جديدًا');
    list.querySelectorAll('[data-player]').forEach((b) => b.addEventListener('click', () => ctx.go('/players/' + b.dataset.player)));
  };

  return {
    title: 'اللاعبون',
    html,
    mount(root) {
      paint(root);
      const search = root.querySelector('#player-search');
      search.addEventListener('input', () => { ui.q = search.value; paint(root); });
      root.querySelectorAll('#branch-filters [data-branch]').forEach((b) => b.addEventListener('click', () => {
        ui.branchId = b.dataset.branch; ui.groupId = '';
        root.querySelectorAll('#branch-filters .filter').forEach((x) => x.classList.toggle('is-active', x === b));
        ctx.refresh();
      }));
      const groupSelect = root.querySelector('#group-select');
      groupSelect.addEventListener('change', () => { ui.groupId = groupSelect.value; ctx.refresh(); });
      const add = root.querySelector('#add-player');
      if (add) add.addEventListener('click', () => playerForm(ctx, null));
      if (ctx.state.openNewPlayer) { ctx.state.openNewPlayer = false; playerForm(ctx, null); }
    },
  };
}

export function playerForm(ctx, player) {
  const s = ctx.store;
  const isAdmin = s.role === 'admin';
  const branches = s.state.branches.filter((b) => s.scopeBranchIds().includes(b.id));
  const branchId = player?.branchId || (isAdmin ? branches[0].id : s.user.branchId);
  const groupsFor = (bid) => s.state.groups.filter((g) => g.branchId === bid);
  const { close } = openSheet({
    title: player ? 'تعديل بيانات اللاعب' : 'تسجيل لاعب جديد',
    body: `
      <form id="player-form">
        ${field({ label: 'اسم اللاعب', name: 'fullName', value: player?.fullName || '', required: true, placeholder: 'الاسم كما في شهادة الميلاد' })}
        <div class="field-row">
          ${field({ label: 'سنة الميلاد', name: 'birthYear', value: player?.birthYear || 2016, type: 'number', inputmode: 'numeric', required: true })}
          ${field({ label: 'رقم القميص', name: 'jerseyNo', value: player?.jerseyNo || '', type: 'number', inputmode: 'numeric' })}
        </div>
        ${isAdmin ? selectField({ label: 'الفرع', name: 'branchId', value: branchId, options: branches.map((b) => ({ value: b.id, label: b.address ? `${b.name} — ${b.address}` : b.name })) }) : `<input type="hidden" name="branchId" value="${branchId}" />`}
        <div id="group-slot">
          ${selectField({ label: 'المجموعة', name: 'groupId', value: player?.groupId || '', options: groupsFor(branchId).map((g) => ({ value: g.id, label: g.name })), required: true })}
        </div>
        <div class="field-row">
          ${field({ label: 'اسم ولي الأمر', name: 'guardianName', value: player?.guardianName || '', required: true })}
          ${selectField({ label: 'صلة القرابة', name: 'guardianRelation', value: player?.guardianRelation || 'الأب', options: ['الأب', 'الأم', 'ولي الأمر'].map((v) => ({ value: v, label: v })) })}
        </div>
        ${field({ label: 'هاتف ولي الأمر', name: 'guardianPhone', value: player?.guardianPhone || '', type: 'tel', inputmode: 'tel', required: true, placeholder: '01xxxxxxxxx' })}
        ${selectField({ label: 'الفئة', name: 'category', value: player?.category || '', options: [{ value: '', label: '— بدون —' }, { value: 'مدني', label: 'مدني' }, { value: 'عسكري', label: 'عسكري' }], hint: 'بتفرق في السعر للفروع اللي لها فئتين (زي الفردوس)' })}
        ${selectField({ label: 'الحالة', name: 'status', value: player?.status || 'active', options: [{ value: 'active', label: 'نشط' }, { value: 'archived', label: 'مؤرشف' }] })}
        <div class="field">
          <label for="f-note">ملاحظات</label>
          <textarea class="input" id="f-note" name="note" rows="2" placeholder="اختياري">${player?.note || ''}</textarea>
        </div>
        <div class="info-strip" style="margin-bottom:12px">${icon('info')} البيانات تجريبية في هذه المرحلة — لا تُدخل بيانات لاعبين حقيقيين قبل ربط قاعدة البيانات.</div>
        <button class="btn btn--gold btn--block" type="submit">${player ? 'حفظ التعديلات' : 'تسجيل اللاعب'}</button>
      </form>`,
    onMount(sheet) {
      const form = sheet.querySelector('#player-form');
      const branchSelect = form.querySelector('[name="branchId"]');
      if (branchSelect && branchSelect.tagName === 'SELECT') {
        branchSelect.addEventListener('change', () => {
          const gs = groupsFor(branchSelect.value);
          sheet.querySelector('#group-slot').innerHTML = selectField({ label: 'المجموعة', name: 'groupId', value: gs[0]?.id || '', options: gs.map((g) => ({ value: g.id, label: g.name })), required: true });
        });
      }
      const submitBtn = form.querySelector('button[type=submit]');
      const reqId = 'pl-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8);
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (submitBtn.disabled) return;
        const data = formData(form);
        data.birthYear = Number(data.birthYear);
        data.jerseyNo = data.jerseyNo ? Number(data.jerseyNo) : '';
        submitBtn.disabled = true;
        try {
          const saved = await s.savePlayer({ ...data, ...(player ? { id: player.id } : {}), requestId: reqId });
          close();
          toast(player ? 'تم حفظ التعديلات' : 'تم تسجيل اللاعب', 'ok');
          ctx.go('/players/' + saved.id);
          if (location.hash.includes('/players/' + saved.id)) ctx.refresh();
        } catch (err) {
          toast(err.message, 'error');
          submitBtn.disabled = false;
        }
      });
    },
  });
}

function detail(ctx, id) {
  const s = ctx.store;
  const p = s.player(id);
  if (!p) return { title: 'لاعب', html: emptyState('اللاعب غير موجود', '', 'users') };
  const group = s.group(p.groupId);
  const months = [ctx.state.month, shiftMonth(ctx.state.month, -1), shiftMonth(ctx.state.month, -2)];
  const subs = months.map((m) => ({ m, sub: s.subFor(p.id, m) }));
  const sessions = s.sessions({ groupId: p.groupId }).slice(0, 6);
  const att = sessions.map((ses) => ({ ses, rec: s.attendanceFor(ses.id).find((a) => a.playerId === p.id) }));
  const present = att.filter((a) => a.rec && (a.rec.status === 'present' || a.rec.status === 'late')).length;
  const rate = att.length ? Math.round((present / att.length) * 100) : 0;

  const html = `
  <button class="btn btn--ghost btn--sm" id="back-btn" style="margin-bottom:12px">${icon('back')} كل اللاعبين</button>
  <div class="card" style="display:flex;gap:13px;align-items:center">
    <div class="avatar avatar--gold" style="width:58px;height:58px;border-radius:18px;font-size:20px">${initials(p.fullName)}</div>
    <div style="flex:1;min-width:0">
      <div style="font-size:18px;font-weight:800">${esc(p.fullName)}</div>
      <div class="row-meta" style="margin-top:3px">
        <span>${group?.name || '—'}</span><span>${s.branchName(p.branchId)}</span>
      </div>
      <div style="margin-top:7px;display:flex;gap:6px;flex-wrap:wrap">
        <span class="chip chip--gold">قميص <span dir="ltr">#${p.jerseyNo || '—'}</span></span>
        ${p.status === 'active' ? '<span class="chip chip--paid">نشط</span>' : '<span class="chip chip--muted">مؤرشف</span>'}
      </div>
    </div>
  </div>

  <div class="section-title">بيانات اللاعب</div>
  <div class="card" style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
    <div><div class="kpi-label">سنة الميلاد</div><div style="font-weight:800">${p.birthYear}</div></div>
    <div><div class="kpi-label">تاريخ الانضمام</div><div style="font-weight:800;font-size:12.5px">${fmtDate(p.joinedAt)}</div></div>
    <div><div class="kpi-label">المجموعة</div><div style="font-weight:800">${group?.name || '—'}</div></div>
    <div><div class="kpi-label">مواعيد التدريب</div><div style="font-weight:800">${group?.days || '—'}</div></div>
  </div>

  <div class="section-title">ولي الأمر</div>
  <div class="card">
    <div style="display:flex;align-items:center;gap:11px">
      <div class="avatar">${initials(p.guardianName)}</div>
      <div style="flex:1">
        <div style="font-weight:800">${esc(p.guardianName)}</div>
        <div class="row-meta"><span>${p.guardianRelation}</span><span dir="ltr">${p.guardianPhone}</span></div>
      </div>
      <a class="icon-btn" style="background:var(--gold-100);color:var(--gold-600);border-color:#EEDFB2" href="tel:${p.guardianPhone}" aria-label="اتصال">${icon('phone')}</a>
    </div>
  </div>

  <div class="section-title">الاشتراكات</div>
  <div class="list">
    ${subs.map(({ m, sub }) => `
      <div class="row">
        <span class="avatar avatar--gold">${icon('wallet')}</span>
        <span class="row-main">
          <span class="row-title">${monthLabel(m)}</span>
          <span class="row-meta"><span>${sub ? money(sub.amount) : 'غير مستحق'}</span></span>
        </span>
        <span class="row-end">
          ${sub?.status === 'paid' ? `<button class="chip chip--paid" data-receipt="${sub.receiptId}">مدفوع · إيصال</button>` : '<span class="chip chip--due">غير مدفوع</span>'}
        </span>
      </div>`).join('')}
  </div>

  <div class="section-title">آخر ${att.length} تدريبات · حضور ${rate}%</div>
  <div class="card" style="display:flex;gap:6px;flex-wrap:wrap">
    ${att.map(({ ses, rec }) => {
      const st = rec?.status || 'absent';
      const label = { present: 'حاضر', absent: 'غائب', late: 'متأخر', excused: 'بعذر' }[st];
      const cls = { present: 'chip--paid', absent: 'chip--late', late: 'chip--due', excused: 'chip' }[st];
      return `<span class="chip ${cls}">${ses.date.slice(8)}/${ses.date.slice(5, 7)} · ${label}</span>`;
    }).join('')}
  </div>

  ${s.can('managePlayers') ? `<div class="btn-row" style="margin-top:16px">
    <button class="btn btn--gold" id="edit-player">${icon('edit')} تعديل البيانات</button>
    <button class="btn btn--danger" id="archive-player">${icon('trash')} أرشفة</button>
  </div>` : `<div class="info-strip" style="margin-top:16px">${icon('shield')} صلاحيتك تسمح بعرض البيانات وتسجيل الحضور فقط.</div>`}
  `;

  return {
    title: p.fullName,
    html,
    mount(root) {
      root.querySelector('#back-btn').onclick = () => ctx.go('/players');
      root.querySelectorAll('[data-receipt]').forEach((b) => b.addEventListener('click', () => ctx.go('/receipt/' + b.dataset.receipt)));
      const edit = root.querySelector('#edit-player');
      if (edit) edit.onclick = () => playerForm(ctx, p);
      const arch = root.querySelector('#archive-player');
      if (arch) arch.onclick = async () => {
        const ok = await confirmSheet({ title: 'أرشفة اللاعب', message: `سيتم إخفاء ${p.fullName} من القوائم النشطة مع الاحتفاظ بسجله.`, confirmText: 'أرشفة', danger: true });
        if (ok) { await s.archivePlayer(p.id); toast('تم أرشفة اللاعب'); ctx.go('/players'); }
      };
    },
  };
}
