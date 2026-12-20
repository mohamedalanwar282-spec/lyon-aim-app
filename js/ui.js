/* UI primitives: toast, bottom sheet, confirm */
import { icon, qs } from './util.js';

export function toast(message, type = '') {
  const root = qs('#toast-root');
  if (!root) return;
  const el = document.createElement('div');
  el.className = `toast ${type ? 'toast--' + type : ''}`;
  el.textContent = message;
  root.appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .2s'; }, 2200);
  setTimeout(() => el.remove(), 2500);
}

export function openSheet({ title, body, onMount, dismissible = true, className = '' }) {
  const root = qs('#sheet-root');
  const backdrop = document.createElement('div');
  backdrop.className = 'sheet-backdrop';
  const sheet = document.createElement('div');
  sheet.className = `sheet ${className}`;
  sheet.innerHTML = `
    <div class="sheet-grip"></div>
    <div class="sheet-head">
      <div class="sheet-title">${title}</div>
      <button class="sheet-close" aria-label="إغلاق">${icon('close')}</button>
    </div>
    <div class="sheet-body">${body}</div>`;
  root.appendChild(backdrop);
  root.appendChild(sheet);
  const close = () => { backdrop.remove(); sheet.remove(); document.body.style.overflow = ''; };
  document.body.style.overflow = 'hidden';
  sheet.querySelector('.sheet-close').addEventListener('click', close);
  if (dismissible) backdrop.addEventListener('click', close);
  if (onMount) onMount(sheet, close);
  return { close, sheet };
}

export function confirmSheet({ title = 'تأكيد', message, confirmText = 'تأكيد', danger = false }) {
  return new Promise((resolve) => {
    const { close } = openSheet({
      title,
      body: `
        <p class="muted-note" style="font-size:13.5px;margin-bottom:16px">${message}</p>
        <div class="btn-row">
          <button class="btn btn--ghost" data-x="no">إلغاء</button>
          <button class="btn ${danger ? 'btn--danger' : 'btn--gold'}" data-x="yes">${confirmText}</button>
        </div>`,
      onMount(sheet) {
        sheet.querySelector('[data-x="no"]').onclick = () => { close(); resolve(false); };
        sheet.querySelector('[data-x="yes"]').onclick = () => { close(); resolve(true); };
      },
    });
  });
}

export const field = ({ label, name, value = '', type = 'text', placeholder = '', hint = '', required = false, inputmode = '' }) => `
  <div class="field">
    <label for="f-${name}">${label}${required ? ' *' : ''}</label>
    <input class="input" id="f-${name}" name="${name}" type="${type}" value="${value ?? ''}" placeholder="${placeholder}"
      ${inputmode ? `inputmode="${inputmode}"` : ''} ${required ? 'required' : ''} />
    ${hint ? `<div class="hint">${hint}</div>` : ''}
  </div>`;

export const selectField = ({ label, name, options, value = '', required = false, hint = '' }) => `
  <div class="field">
    <label for="f-${name}">${label}${required ? ' *' : ''}</label>
    <select class="select" id="f-${name}" name="${name}" ${required ? 'required' : ''}>
      ${options.map((o) => `<option value="${o.value}" ${String(o.value) === String(value) ? 'selected' : ''}>${o.label}</option>`).join('')}
    </select>
    ${hint ? `<div class="hint">${hint}</div>` : ''}
  </div>`;

export const formData = (form) => {
  const out = {};
  new FormData(form).forEach((v, k) => { out[k] = typeof v === 'string' ? v.trim() : v; });
  return out;
};

export const emptyState = (text, sub = '', iconName = 'users') => `
  <div class="empty">${icon(iconName)}<p>${text}</p>${sub ? `<small>${sub}</small>` : ''}</div>`;
