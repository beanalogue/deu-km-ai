/* 학교 계정 로그인 (Google Identity Services)
   - GOOGLE_CLIENT_ID 가 비어 있으면 '준비 중' 상태로 남고, 앱은 기기 토큰 방식으로 그대로 동작합니다.
   - 로그인에 성공하면 이름·이메일·사진을 브라우저에 저장하고, 글·예약 작성자 이름을 자동으로 채웁니다.
   - 역할(학생/교원/조교) 화면 구분은 표시용이며, 실제 관리 권한은 지금처럼 조교 PIN이 기준입니다. */
import { GOOGLE_CLIENT_ID, ALLOWED_DOMAINS } from './config.js';

const LS_AUTH = 'deu.km.hub.auth.v1';
let gsiLoading = null;
let callbackFn = null;

export function authConfigured() {
  return !!GOOGLE_CLIENT_ID;
}

export function domainAllowed(email) {
  const d = String(email || '').split('@')[1] || '';
  return ALLOWED_DOMAINS.some((x) => d === x);
}

function decodeJwt(token) {
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(atob(payload).split('').map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)).join(''));
    return JSON.parse(json);
  } catch (e) { return null; }
}

function loadGsi() {
  if (window.google && window.google.accounts && window.google.accounts.id) return Promise.resolve();
  if (gsiLoading) return gsiLoading;
  gsiLoading = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.defer = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('로그인 모듈을 불러오지 못했습니다'));
    document.head.appendChild(s);
  });
  return gsiLoading;
}

function saveUser(u) {
  try { localStorage.setItem(LS_AUTH, JSON.stringify(u)); } catch (e) { /* 저장 실패는 무시 */ }
}

export function getUser() {
  let u = null;
  try { u = JSON.parse(localStorage.getItem(LS_AUTH) || 'null'); } catch (e) { u = null; }
  if (!u) return null;
  if (u.exp && Date.now() / 1000 > u.exp) return null;
  return u;
}

export function signOut() {
  try { localStorage.removeItem(LS_AUTH); } catch (e) { /* ignore */ }
  if (window.google && window.google.accounts && window.google.accounts.id) {
    try { window.google.accounts.id.disableAutoSelect(); } catch (e) { /* ignore */ }
  }
}

/* 클라이언트 ID가 있으면 GIS 초기화. 성공 시 'ready', 없으면 'unset'. */
export async function initAuth(onUser) {
  if (!GOOGLE_CLIENT_ID) return 'unset';
  callbackFn = onUser || null;
  try {
    await loadGsi();
  } catch (e) {
    return 'error';
  }
  window.google.accounts.id.initialize({
    client_id: GOOGLE_CLIENT_ID,
    callback: (res) => {
      const p = decodeJwt(res.credential);
      if (!p) return;
      const user = {
        email: p.email, name: p.name || '', picture: p.picture || '',
        hd: p.hd || '', exp: p.exp, verified: domainAllowed(p.email),
        at: new Date().toISOString(),
      };
      saveUser(user);
      if (callbackFn) callbackFn(user);
    },
    auto_select: false,
    cancel_on_tap_outside: true,
  });
  return 'ready';
}

/* 공식 로그인 버튼을 el 안에 그립니다. */
export async function renderSignInButton(el) {
  const st = await initAuth();
  if (st !== 'ready') return st;
  el.innerHTML = '';
  window.google.accounts.id.renderButton(el, {
    theme: 'outline', size: 'large', shape: 'rect', text: 'signin_with', locale: 'ko', width: 240,
  });
  return 'ready';
}

export function authBadge(user) {
  if (!user) return '';
  if (user.verified) return '<span class="badge green">학교 계정 인증</span>';
  return '<span class="badge ochre">외부 계정</span>';
}
