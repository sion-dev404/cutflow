// 작은 DOM 도우미들
import { icon } from './icons.js';
export function h(tag, attrs = {}, ...children) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
    else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'html') e.innerHTML = v;
    else if (k === 'value' || k === 'checked' || k === 'selected') e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    e.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return e;
}

export const $ = (s, r = document) => r.querySelector(s);
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

export function fmtTime(sec, frac = true) {
  if (!isFinite(sec) || sec < 0) sec = 0;
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  if (!frac) return `${m}:${String(Math.floor(s)).padStart(2, '0')}`;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

let toastBox;
export function toast(msg, ms = 2400) {
  if (!toastBox) { toastBox = h('div', { class: 'toasts' }); document.body.append(toastBox); }
  const t = h('div', { class: 'toast' }, msg);
  toastBox.append(t);
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 300); }, ms);
}

export function modal({ title, body, actions = [], wide = false, onClose }) {
  const close = () => { wrap.remove(); onClose?.(); };
  const box = h('div', { class: 'modal' + (wide ? ' wide' : '') },
    h('div', { class: 'modal-head' }, h('h3', {}, title), h('button', { class: 'icon-btn', title: '닫기', onclick: close }, icon('close', 18))),
    h('div', { class: 'modal-body' }, body),
    actions.length ? h('div', { class: 'modal-foot' }, actions.map(a =>
      h('button', { class: 'btn ' + (a.primary ? 'primary' : ''), onclick: () => { if (a.onClick?.() !== false) close(); } }, a.label))) : null);
  const wrap = h('div', { class: 'modal-wrap', onpointerdown: e => { if (e.target === wrap) close(); } }, box);
  document.body.append(wrap);
  return close;
}

export function confirmBox(title, msg, okLabel = '확인') {
  return new Promise(res => {
    let done = false;
    modal({
      title, body: h('p', {}, msg),
      actions: [{ label: '취소', onClick: () => { done = true; res(false); } }, { label: okLabel, primary: true, onClick: () => { done = true; res(true); } }],
      onClose: () => { if (!done) res(false); },
    });
  });
}

export function promptBox(title, value = '') {
  return new Promise(res => {
    const inp = h('input', { class: 'inp', value });
    let done = false;
    const close = modal({
      title, body: inp,
      actions: [{ label: '취소', onClick: () => { done = true; res(null); } }, { label: '확인', primary: true, onClick: () => { done = true; res(inp.value); } }],
      onClose: () => { if (!done) res(null); },
    });
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { done = true; res(inp.value); close(); } });
    setTimeout(() => { inp.focus(); inp.select(); }, 30);
  });
}

export function download(blob, name) {
  const a = h('a', { href: URL.createObjectURL(blob), download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
