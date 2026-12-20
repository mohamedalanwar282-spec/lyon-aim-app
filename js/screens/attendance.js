import { icon, num, fmtDate, initials, todayISO, esc } from '../util.js';
import { toast, emptyState } from '../ui.js';

const ui = { groupId: '', date: '' };

const LABEL = { present: 'حاضر', absent: 'غائب', late: 'متأخر', excused: 'بعذر' };
const ORDER = ['present', 'late', 'excused', 'absent'];

export function render(ctx) {
  const s = ctx.store;
  const groups = s.visibleGroups();
  if (!groups.length) return { title: 'الحضور', html: emptyState('لا توجد مجموعات متاحة لحسابك', '', 'clipboard') };
  if (!ui.groupId || !groups.some((g) => g.id === ui.groupId)) ui.groupId = groups[0].id;
  if (!ui.date) {
    const latest = s.sessions({ groupId: ui.groupId })[0];
    ui.date = latest?.date || todayISO();
  }
  const group = s.group(ui.groupId);
  const session = s.sessionFor(ui.groupId, ui.date);
  const roster = s.players({ groupId: ui.groupId });
  const records = session ? s.attendanceFor(session.id) : [];
  const draft = {};
  roster.forEach((p) => { draft[p.id] = records.find((r) => r.playerId === p.id)?.status || 'present'; });
  const counts = ORDER.reduce((acc, k) => ({ ...acc, [k]: Object.values(draft).filter((v) => v === k).length }), {});
  const recent = s.sessions({}).slice(0, 6);

  const html = `
  <select class="select" id="group-select" style="font-size:13.5px;font-weight:800;padding:11px 12px">
    ${groups.map((g) => `<option value="${g.id}" ${g.id === ui.groupId ? 'selected' : ''}>${g.name} — ${s.branchName(g.branchId)}</option>`).join('')}
  </select>

  <div class="card" style="padding:12px">
    <div style="display:flex;align-items:center;gap:10px">
      <span class="avatar avatar--gold">${icon('calendar')}</span>
      <div style="flex:1">
        <div style="font-weight:800;font-size:13.5px">${fmtDate(ui.date, true)}</div>
        <div class="row-meta"><span>${group.name}</span><span>${group.days}</span><span>${s.branchName(group.branchId)}</span></div>
      </div>
    </div>
    <div style="display:flex;align-items:center;gap:8px;margin-top:10px">
      <span style="font-size:11.5px;font-weight:700;color:var(--muted)">تاريخ التدريب</span>
      <input type="date" id="date-input" value="${ui.date}" class="input" style="flex:1;padding:9px 10px;font-size:12.5px;font-weight:700" />
    </div>
  </div>

  ${session ? `
    <div class="kpi-grid" style="margin-top:12px;grid-template-columns:repeat(4,1fr);gap:7px">
      ${ORDER.map((k) => `
        <div class="kpi" style="padding:9px 8px;border-radius:14px;text-align:center">
          <div class="kpi-value" style="font-size:19px" data-count="${k}">${counts[k]}</div>
          <div class="kpi-label" style="justify-content:center;font-size:10px">${LABEL[k]}</div>
        </div>`).join('')}
    </div>

    <div class="section-title">قائمة اللاعبين <span class="chip ${session.marked ? 'chip--paid' : 'chip--due'}">${session.marked ? 'محفوظ' : 'لم يُحفظ'}</span></div>
    <div class="list" id="roster">
      ${roster.map((p) => `
        <div class="card" style="padding:10px 12px" data-row="${p.id}">
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px">
            <span class="avatar" style="width:30px;height:30px;border-radius:10px;font-size:11px">${initials(p.fullName)}</span>
            <strong style="font-size:13px">${esc(p.fullName)}</strong>
            <span class="chip chip--muted" style="margin-inline-start:auto" data-badge="${p.id}">${LABEL[draft[p.id]]}</span>
          </div>
          <div class="segmented">
            ${ORDER.map((k) => `<button data-set="${p.id}" data-v="${k}" class="${draft[p.id] === k ? 'is-on' : ''}" data-v2="${k}">${LABEL[k]}</button>`).join('')}
          </div>
        </div>`).join('')}
    </div>
    <div style="position:sticky;bottom:calc(var(--nav-h) + env(safe-area-inset-bottom) + 8px);margin-top:14px;z-index:30">
      <button class="btn btn--gold btn--block" id="save-attendance" style="box-shadow:0 10px 24px rgba(201,162,39,.35)">${icon('check')} حفظ حضور ${num(roster.length)} لاعب</button>
    </div>
  ` : `
    <div class="card" style="margin-top:12px;text-align:center;padding:24px 16px">
      ${icon('calendar')}
      <p style="font-weight:800;margin-top:6px">لا يوجد تدريب مسجّل في هذا التاريخ</p>
      <p class="muted-note" style="margin:6px 0 14px">ابدأ تدريبًا لهذه المجموعة وسيظهر كل لاعبيها بحالة «حاضر» افتراضيًا.</p>
      <button class="btn btn--gold" id="start-session">${icon('plus')} بدء تدريب ${group.name}</button>
    </div>`}

  <div class="section-title">آخر التدريبات</div>
  <div class="list">
    ${recent.map((ses) => {
      const g = s.group(ses.groupId);
      const recs = s.attendanceFor(ses.id);
      const present = recs.filter((r) => r.status === 'present' || r.status === 'late').length;
      const rate = recs.length ? Math.round((present / recs.length) * 100) : 0;
      return `<button class="row" data-open="${ses.groupId}|${ses.date}">
        <span class="avatar">${icon('clipboard')}</span>
        <span class="row-main">
          <span class="row-title">${g?.name || ''}</span>
          <span class="row-meta"><span>${fmtDate(ses.date)}</span><span>${s.branchName(ses.branchId)}</span></span>
        </span>
        <span class="row-end">
          ${ses.marked ? `<span class="chip chip--paid">${rate}% حضور</span>` : '<span class="chip chip--due">لم يُحفظ</span>'}
        </span>
      </button>`;
    }).join('')}
  </div>`;

  return {
    title: 'الحضور',
    html,
    mount(root) {
      const groupSelect = root.querySelector('#group-select');
      groupSelect.addEventListener('change', () => { ui.groupId = groupSelect.value; ui.date = ''; ctx.refresh(); });
      const dateInput = root.querySelector('#date-input');
      dateInput.addEventListener('change', () => { ui.date = dateInput.value; ctx.refresh(); });

      root.querySelectorAll('[data-set]').forEach((b) => b.addEventListener('click', () => {
        const pid = b.dataset.set, val = b.dataset.v;
        const row = root.querySelector(`[data-row="${pid}"]`);
        row.querySelectorAll('[data-set]').forEach((x) => x.classList.toggle('is-on', x === b));
        const badge = root.querySelector(`[data-badge="${pid}"]`);
        badge.textContent = LABEL[val];
        badge.className = 'chip ' + ({ present: 'chip--paid', absent: 'chip--late', late: 'chip--due', excused: 'chip--muted' }[val]);
        badge.style.marginInlineStart = 'auto';
        draft[pid] = val;
        ORDER.forEach((k) => {
          const el = root.querySelector(`[data-count="${k}"]`);
          if (el) el.textContent = Object.values(draft).filter((v) => v === k).length;
        });
      }));

      const start = root.querySelector('#start-session');
      if (start) start.onclick = async () => {
        await s.createSession({ groupId: ui.groupId, date: ui.date });
        toast('تم بدء التدريب', 'ok');
        ctx.refresh();
      };

      const save = root.querySelector('#save-attendance');
      if (save) save.onclick = async () => {
        try {
          await s.saveAttendance(session.id, roster.map((p) => ({ playerId: p.id, status: draft[p.id] })));
          toast('تم حفظ الحضور', 'ok');
          ctx.refresh();
        } catch (err) { toast(err.message, 'error'); }
      };

      root.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', () => {
        const [gid, date] = b.dataset.open.split('|');
        ui.groupId = gid; ui.date = date; ctx.refresh();
      }));
    },
  };
}
