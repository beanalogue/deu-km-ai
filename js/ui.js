import { ROLES } from './seed.js';

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

export function esc(v) {
  return String(v == null ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
export function attr(v) { return esc(v).replace(/\n/g, '&#10;'); }

const P = {
  heart: '<path d="M12 20s-7-4.3-7-9a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 4.7-7 9-7 9z"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M16.5 16.5 21 21"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  right: '<path d="m9 6 6 6-6 6"/>',
  left: '<path d="m15 6-6 6 6 6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  check: '<path d="m5 13 4 4L19 7"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  external: '<path d="M14 4h6v6"/><path d="M20 4 10 14"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 11h18"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  users: '<circle cx="9" cy="8" r="3.2"/><path d="M3 19c.8-3.4 3-5.2 6-5.2s5.2 1.8 6 5.2"/><path d="M16 5.5a3 3 0 0 1 0 5.6"/><path d="M18 19c-.3-2.4-1.2-4-2.6-5"/>',
  pin: '<path d="M12 21s6-5.6 6-10.5A6 6 0 0 0 6 10.5C6 15.4 12 21 12 21z"/><circle cx="12" cy="10.3" r="2.2"/>',
  message: '<path d="M20 15a2 2 0 0 1-2 2H8l-4 3V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2z"/>',
  vote: '<path d="M12 19V5"/><path d="m6 11 6-6 6 6"/>',
  edit: '<path d="M4 20h4l10-10a2.8 2.8 0 0 0-4-4L4 16z"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2 2 2 0 1 1-4 0 1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 4.6 15a2 2 0 1 1 0-4 1.7 1.7 0 0 0 1.2-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 11.5 4a2 2 0 1 1 4 0 1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1A1.7 1.7 0 0 0 22 11a2 2 0 0 1-2.6 4z"/>',
  shield: '<path d="M12 3l7 3v6c0 4.4-3 8.1-7 9-4-.9-7-4.6-7-9V6z"/><path d="m9 12 2 2 4-4"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  spark: '<path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>',
  download: '<path d="M12 4v11"/><path d="m7 11 5 5 5-5"/><path d="M5 20h14"/>',
  arrowUp: '<path d="M12 19V5"/><path d="m6 11 6-6 6 6"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>',
  book: '<path d="M5 4h9a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M17 7h2v13h-2"/>',
  lock: '<rect x="4" y="10" width="16" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v1M20 20h1M14 20h1"/>',
  play: '<path d="M7 5l12 7-12 7z"/>',
  share: '<circle cx="6" cy="12" r="2.4"/><circle cx="18" cy="6" r="2.4"/><circle cx="18" cy="18" r="2.4"/><path d="m8.2 10.9 7.6-3.8M8.2 13.1l7.6 3.8"/>',
  google: '<path d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3z"/><path d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.7-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22z"/><path d="M6.4 14c-.2-.6-.3-1.3-.3-2s.1-1.4.3-2V7.4H3.1a10 10 0 0 0 0 9.2z"/><path d="M12 5.9c1.5 0 2.8.5 3.8 1.5l2.8-2.8A10 10 0 0 0 3.1 7.4L6.4 10c.8-2.4 3-4.1 5.6-4.1z"/>',
};

export function icon(name, cls = '') {
  const body = P[name] || '';
  return '<svg viewBox="0 0 24 24" aria-hidden="true" class="' + cls + '">' + body + '</svg>';
}

export function toast(msg) {
  const root = $('#toastRoot');
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = icon('check') + '<span>' + esc(msg) + '</span>';
  root.appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .25s'; }, 2200);
  setTimeout(() => el.remove(), 2600);
}

export function refresh() { document.dispatchEvent(new Event('app:refresh')); }

let lastFocus = null;
export function openSheet({ title, sub, body, onMount, wide }) {
  closeSheet();
  lastFocus = document.activeElement;
  const root = $('#modalRoot');
  const back = document.createElement('div');
  back.className = 'modal-back';
  back.innerHTML =
    '<div class="sheet" role="dialog" aria-modal="true" aria-label="' + attr(title) + '"' + (wide ? ' style="max-width:720px"' : '') + '>' +
      '<div class="grab" aria-hidden="true"></div>' +
      '<div class="sheet-head"><div><h2>' + esc(title) + '</h2>' + (sub ? '<p class="sub">' + esc(sub) + '</p>' : '') + '</div>' +
      '<button class="x" data-close aria-label="닫기">' + icon('close') + '</button></div>' +
      '<div class="sheet-body">' + body + '</div>' +
    '</div>';
  root.appendChild(back);
  document.body.style.overflow = 'hidden';
  back.addEventListener('click', (e) => { if (e.target === back) closeSheet(); });
  back.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', closeSheet));
  if (onMount) onMount(back.firstElementChild);
  const focusable = back.querySelector('input,textarea,select,button:not([data-close])');
  if (focusable) setTimeout(() => focusable.focus({ preventScroll: true }), 60);
  return back.firstElementChild;
}
export function closeSheet() {
  const root = $('#modalRoot');
  if (root.firstChild) {
    root.innerHTML = '';
    document.body.style.overflow = '';
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }
}
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });

export async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (e) { /* fall through */ }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
  ta.remove();
  return ok;
}

const DOW = ['일', '월', '화', '수', '목', '금', '토'];
export function fmtDate(iso, withYear = false) {
  if (!iso) return '';
  const d = new Date(iso.length === 10 ? iso + 'T00:00:00' : iso);
  if (isNaN(d)) return iso;
  const base = (d.getMonth() + 1) + '월 ' + d.getDate() + '일';
  return withYear ? d.getFullYear() + '. ' + base : base;
}
export function fmtRel(iso) {
  const t = new Date(iso).getTime();
  const diff = Date.now() - t;
  if (diff < 6e4) return '방금';
  if (diff < 36e5) return Math.floor(diff / 6e4) + '분 전';
  if (diff < 864e5) return Math.floor(diff / 36e5) + '시간 전';
  if (diff < 7 * 864e5) return Math.floor(diff / 864e5) + '일 전';
  return fmtDate(iso);
}
export function todayStr() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
export function addDays(iso, n) {
  const d = new Date(iso + 'T00:00:00');
  d.setDate(d.getDate() + n);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
export function dowOf(iso) { return DOW[new Date(iso + 'T00:00:00').getDay()]; }

export function initials(name) {
  const n = String(name || '?').replace(/\s/g, '');
  return n.slice(0, 1) || '?';
}

export function aiBadge(stage) {
  const map = { 1: 'AIAS 1 · 사용 금지', 2: 'AIAS 2 · AI 기획', 3: 'AIAS 3 · AI 협업', 4: 'AIAS 4 · 전면 활용', 5: 'AIAS 5 · AI 분석' };
  return '<span class="badge line">' + esc(map[stage] || 'AIAS ' + stage) + '</span>';
}
/* ── 사용자 구분(역할) 도우미 ────────────────────────────────────────────
   역할마다 물어야 하는 값이 다릅니다. 학부생은 예1~본4, 대학원생은 석·박사 과정,
   교원·운영·조교는 학년을 묻지 않습니다. 화면마다 같은 규칙을 쓰도록 모았습니다. */
export function roleMeta(role) {
  for (let i = 0; i < ROLES.length; i++) if (ROLES[i].value === role) return ROLES[i];
  return ROLES[0];
}
export function roleLabel(role) { return roleMeta(role).label; }
export function gradesFor(role) {
  const m = roleMeta(role);
  return m.grades ? m.grades.slice() : [];
}
export function gradeLabelFor(role) { return roleMeta(role).gradeLabel || '학년'; }
export function defaultGrade(role) { return roleMeta(role).defaultGrade || ''; }

/* 저장된 프로필을 역할에 맞춰 정리합니다.
   - 교원·운영·조교에게는 학년을 남기지 않습니다(예전에 저장된 값도 지웁니다).
   - 역할에 없는 학년 값(예: 대학원생인데 '본3')은 그 역할의 기본값으로 바꿉니다.
   - 학부 학년(gradeMemo)과 대학원 과정(gradMemo)을 따로 기억해, 역할을 오가도 되살립니다. */
export function normalizeMe(me) {
  const m = Object.assign({ name: '', role: 'student', grade: '', gradeMemo: '', gradMemo: '' }, me || {});
  m.role = roleMeta(m.role).value;
  const list = gradesFor(m.role);
  if (!list.length) { m.grade = ''; return m; }
  const memoKey = m.role === 'grad' ? 'gradMemo' : 'gradeMemo';
  if (list.indexOf(m.grade) < 0) {
    m.grade = list.indexOf(m[memoKey]) >= 0 ? m[memoKey] : defaultGrade(m.role);
  }
  m[memoKey] = m.grade;
  return m;
}

export function roleBadge(role) {
  const v = roleMeta(role).value;
  if (v === 'faculty') return '<span class="badge green">교원</span>';
  if (v === 'staff') return '<span class="badge ochre">운영·조교</span>';
  if (v === 'grad') return '<span class="badge line">대학원생</span>';
  return '<span class="badge">학부생</span>';
}

/* 프로필 배지 — 학년은 학년이 있는 역할에서만, 학번은 학부생에게만 붙습니다. */
export function profileChips(me) {
  const m = normalizeMe(me);
  return roleBadge(m.role) +
    (m.grade ? '<span class="badge gray">' + esc(m.grade) + '</span>' : '') +
    (m.cohort && m.role === 'student' ? '<span class="badge line">' + esc(m.cohort) + '</span>' : '');
}

/* 예약·동아리 신청 폼의 소속 기본값 */
export function deptFor(role) {
  const v = roleMeta(role).value;
  if (v === 'faculty') return '한의과대학';
  if (v === 'staff') return '학과사무실';
  if (v === 'grad') return '한의학과 대학원';
  return '한의학과';
}

/* 예약 목적 입력 예시 — 역할에 맞는 예시를 씁니다 */
export function purposeExample(role) {
  const v = roleMeta(role).value;
  if (v === 'faculty') return '예: 교수회의';
  if (v === 'staff') return '예: 학과 업무 협의';
  if (v === 'grad') return '예: 대학원 세미나 준비';
  return '예: 본3 조별 발표 준비';
}
export const CAT_ICON = {
  '학사·규정': '🏛️', '강의·학습': '📚', '논문·연구': '🔬', '임상·국시': '🩺', '행정·업무': '🗂️', '생활': '☕',
};
export function catIcon(c) { return CAT_ICON[c] || '✨'; }
