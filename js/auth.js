/* 학교 계정 로그인 (Google Identity Services)
   - GOOGLE_CLIENT_ID 가 비어 있으면 '준비 중' 상태로 남고, 앱은 기기 토큰 방식으로 그대로 동작합니다.
   - 로그인에 성공하면 이름·이메일·사진을 브라우저에 저장하고, 글·예약 작성자 이름을 자동으로 채웁니다.
   - 역할(학생/교원/조교) 화면 구분은 표시용이며, 실제 관리 권한은 지금처럼 조교 PIN이 기준입니다. */
import { GOOGLE_CLIENT_ID, ALLOWED_DOMAINS } from './config.js';

const LS_AUTH = 'deu.km.hub.auth.v1';
let gsiLoading = null;
let callbackFn = null;
let gsiInitialized = false;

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
  if (!gsiInitialized) {
    gsiInitialized = true;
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
        window.dispatchEvent(new Event('deu:auth'));
      },
      auto_select: true,
      cancel_on_tap_outside: true,
    });
  }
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

/* ── Google 서비스 링크의 계정 고정 ──────────────────────────────────────
   브라우저에 구글 계정이 여러 개 로그인돼 있으면 아무 표시 없는 링크는 0번(맨 처음
   로그인한) 계정으로 열립니다. 학생·교원 대부분이 개인 지메일을 0번으로 두고 있어서
   Gem·드라이브 링크가 개인 계정으로 열리던 문제를 여기서 막습니다.
     ① 허브에 학교 계정(@g.deu.ac.kr·@deu.ac.kr)으로 로그인 → 링크에 authuser=<학교 이메일>
     ② 아직 학교 계정이 없거나 외부 계정 → Google 계정 선택창(AccountChooser)을 거쳐
        사용자가 @g.deu.ac.kr을 직접 고르고 들어갑니다.
   authuser는 이메일 주소를 받습니다(숫자 인덱스와 달리 로그인 순서가 바뀌어도 유지).
   Gemini의 /u/1/ 경로는 경로가 우선하므로 함께 지웁니다. 2026-12-05 */
const GOOGLE_HOSTS = new Set([
  'gemini.google.com', 'aistudio.google.com', 'notebooklm.google.com',
  'drive.google.com', 'docs.google.com', 'sheets.google.com', 'slides.google.com',
  'forms.google.com', 'sites.google.com', 'groups.google.com', 'mail.google.com',
  'calendar.google.com', 'meet.google.com', 'keep.google.com', 'classroom.google.com',
  'colab.research.google.com', 'script.google.com', 'photos.google.com', 'jamboard.google.com',
]);

function absoluteUrl(url) {
  const raw = String(url || '').trim();
  if (!raw) return '';
  // 'drive.google.com/...' 처럼 스킴 없이 저장된 값도 받아 줍니다.
  return /^[\w.-]+\.google\.com(\/|$)/.test(raw) ? 'https://' + raw : raw;
}

export function isGoogleServiceUrl(url) {
  const abs = absoluteUrl(url);
  if (!abs) return false;
  try { return GOOGLE_HOSTS.has(new URL(abs).hostname); } catch (e) { return false; }
}

/* 허브에 로그인한 학교 계정 이메일(없으면 ''). */
export function schoolEmail() {
  const u = getUser();
  return u && domainAllowed(u.email) ? u.email : '';
}

/* 학교 계정 이메일을 authuser로 붙입니다. 기존 /u/N/ 경로와 authuser는 지웁니다.
   email을 '' 로 주면 계정 지정 없이 경로만 정리한 주소를 돌려줍니다. */
export function withGoogleAuth(url, email) {
  const abs = absoluteUrl(url);
  if (!abs || !isGoogleServiceUrl(abs)) return String(url || '').trim();
  try {
    const u = new URL(abs);
    u.pathname = u.pathname.replace(/\/u\/\d+(?=\/|$)/, '');
    u.searchParams.delete('authuser');
    const mail = email === undefined ? schoolEmail() : email;
    if (mail) u.searchParams.set('authuser', mail);
    // '@'는 쿼리에서 인코딩하지 않아도 되고, 구글 예시 주소와 같은 모양으로 둡니다.
    return u.toString().replace(/%40/g, '@');
  } catch (e) { return String(url || '').trim(); }
}

/* 학교 계정이 없을 때 거쳐 갈 Google 계정 선택창 주소. */
export function googleChooserUrl(url) {
  if (!isGoogleServiceUrl(url)) return String(url || '').trim();
  return 'https://accounts.google.com/AccountChooser?continue=' + encodeURIComponent(withGoogleAuth(url, ''));
}

/* 화면·앵커에서 Google 링크를 열 때 쓰는 최종 주소.
   학교 계정으로 로그인했으면 그 계정으로 바로, 아니면 계정 선택창을 거칩니다. */
export function googleServiceUrl(url) {
  const abs = absoluteUrl(url);
  if (!abs || !isGoogleServiceUrl(abs)) return String(url || '').trim();
  const mail = schoolEmail();
  if (mail) return withGoogleAuth(abs, mail);
  return googleChooserUrl(abs);
}

/* 런처·자료 화면에 띄울 한 줄 안내. */
export function googleAccountNote() {
  const u = getUser();
  if (u && domainAllowed(u.email)) {
    return { tone: 'ok', html: '지금 학교 계정 <b>' + esc(u.email) + '</b>으로 열립니다.' };
  }
  if (u) {
    return {
      tone: 'warn',
      html: '지금 로그인한 계정은 <b>' + esc(u.email) + '</b>(외부 계정)입니다. 링크를 열면 Google 계정 선택창이 뜨니 <b>@g.deu.ac.kr</b>을 골라 주세요.',
    };
  }
  return {
    tone: 'warn',
    html: '아직 학교 계정으로 로그인하지 않았습니다. 링크를 열면 Google 계정 선택창이 뜨니 <b>@g.deu.ac.kr</b>을 고르세요. 오른쪽 위 사람 아이콘에서 로그인해 두면 다음부터는 바로 열립니다.',
  };
}

/* One Tap을 명시적으로 띄웁니다. initAuth 완료 후 호출하세요. */
export function promptOneTap() {
  if (window.google && window.google.accounts && window.google.accounts.id) {
    try { window.google.accounts.id.prompt(); } catch (e) { /* ignore */ }
  }
}

function esc(v) {
  return String(v == null ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
