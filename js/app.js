import { load, loadCached, loadBackground, hasCache, getState, getMe, setMe } from './store.js';
import { $, closeSheet, toast, icon, esc, attr } from './ui.js';
import * as home from './views/home.js';
import * as gems from './views/gems.js';
import * as campus from './views/campus.js';
import * as rooms from './views/rooms.js';
import * as ideas from './views/ideas.js';
import * as guide from './views/guide.js';
import * as adminDashboard from './views/admin-dashboard.js';
import { openMe } from './views/me.js';
import { openWelcome, maybeShowWelcome } from './views/welcome.js';
import { openShare } from './qr.js';
import { getUser, authConfigured, domainAllowed, renderSignInButton, signOut } from './auth.js';

const view = () => document.getElementById('view');

function parseHash() {
  const h = location.hash.replace(/^#\/?/, '') || 'home';
  const [path, query] = h.split('?');
  const parts = path.split('/').filter(Boolean);
  const params = {};
  if (query) {
    query.split('&').forEach((kv) => {
      const [k, v] = kv.split('=');
      params[decodeURIComponent(k)] = decodeURIComponent(v || '');
    });
  }
  return { parts, params };
}

function setNav(tab) {
  document.querySelectorAll('[data-tab]').forEach((a) => {
    a.classList.toggle('on', a.dataset.tab === tab);
  });
}

let current = { tab: 'home', parts: ['home'], params: {} };

function renderRoute(resetScroll) {
  const { parts, params } = parseHash();
  const tab = parts[0] || 'home';
  current = { tab, parts, params };
  setNav(tab);
  const root = view();
  try {
    if (tab === 'home') home.render(root);
    else if (tab === 'store') gems.render(root, params);
    else if (tab === 'campus') campus.render(root, Object.assign({ tab: parts[1] || 'materials' }, params));
    else if (tab === 'rooms') rooms.render(root, params);
    else if (tab === 'ideas') ideas.render(root, params);
    else if (tab === 'guide') guide.render(root, params);
    else if (tab === 'admin') adminDashboard.render(root, params);
    else { location.hash = '#/home'; return; }
  } catch (e) {
    console.error(e);
    root.innerHTML = '<div class="empty" style="margin-top:40px"><strong>화면을 그리지 못했습니다</strong>' + String(e.message || e) + '</div>';
  }
  if (resetScroll) window.scrollTo({ top: 0, behavior: 'auto' });
}

window.addEventListener('hashchange', () => renderRoute(true));

document.addEventListener('app:refresh', () => {
  const y = window.scrollY;
  renderRoute(false);
  window.scrollTo({ top: y });
});

/* 전역 클릭 위임 */
document.addEventListener('click', (e) => {
  const t = e.target;
  const qr = t.closest('[data-qr-gem]');
  if (qr) { e.preventDefault(); e.stopPropagation(); openShare(qr.dataset.qrGem); return; }
  const gem = t.closest('[data-open-gem]');
  if (gem) { e.preventDefault(); gems.openGem(gem.dataset.openGem); return; }
  const mat = t.closest('[data-open-material]');
  if (mat) { e.preventDefault(); campus.openMaterial(mat.dataset.openMaterial); return; }
  const post = t.closest('[data-open-post]');
  if (post) { e.preventDefault(); campus.openPost(post.dataset.openPost); return; }
  const club = t.closest('[data-apply-club]');
  if (club) { e.preventDefault(); campus.openClubApply(club.dataset.applyClub); return; }
});

$('#meBtn').addEventListener('click', openMe);

/* 헤더의 `? 사용법` — 사용 설명서를 언제든 다시 엽니다. */
const helpBtn = $('#helpBtn');
if (helpBtn) helpBtn.addEventListener('click', () => openWelcome({}));
$('#adminBtn').addEventListener('click', () => {
  location.hash = '#/admin';
});
$('#searchBtn').addEventListener('click', () => {
  if (!location.hash.startsWith('#/store')) location.hash = '#/store';
  setTimeout(() => {
    const q = document.querySelector('#q');
    if (q) q.focus();
  }, 200);
});

/* ── 동기 인디케이터 ─────────────────────────────────────────────────────── */
function showSyncBar() {
  const bar = document.getElementById('syncBar');
  if (bar) bar.hidden = false;
}
function hideSyncBar() {
  const bar = document.getElementById('syncBar');
  if (!bar) return;
  bar.classList.add('sync-done');
  setTimeout(() => { bar.hidden = true; bar.classList.remove('sync-done'); }, 350);
}

document.addEventListener('app:bg-refresh', () => {
  hideSyncBar();
  const y = window.scrollY;
  renderRoute(false);
  window.scrollTo({ top: y });
});
document.addEventListener('app:bg-refresh-fail', hideSyncBar);

/* ── 공통 부트 후처리 ────────────────────────────────────────────────────── */
function afterBoot() {
  renderRoute(true);
  if (!getState()) view().innerHTML = '<div class="empty">데이터가 없습니다</div>';
  renderWho();

  // 딥링크: ?gem=<id> 또는 #/store?gem=<id>
  const gp = new URLSearchParams(location.search).get('gem') || new URLSearchParams(location.hash.split('?')[1] || '').get('gem');
  if (gp) {
    if (!location.hash.startsWith('#/store')) location.hash = '#/store';
    setTimeout(() => gems.openGem(gp), 160);
  }

  // 첫 접속 안내 — 로그인한 사람에게는 사용 설명서를 한 번 보여 줍니다.
  if (!maybeShowWelcome() && !localStorage.getItem('deu.km.hub.seen')) {
    localStorage.setItem('deu.km.hub.seen', '1');
    setTimeout(() => toast('처음 오셨네요. 오른쪽 위 사람 아이콘에서 이름과 구분(학부생·대학원생·교원·운영·조교)을 설정하면 내 예약을 볼 수 있습니다'), 700);
  } else {
    localStorage.setItem('deu.km.hub.seen', '1');
  }

  // 미로그인 시 원터치 로그인 게이트 표시
  setTimeout(showLoginGate, 400);
}

async function boot() {
  if (hasCache()) {
    // SWR: 캐시 데이터로 즉시 렌더 → 백그라운드 갱신
    await loadCached();
    afterBoot();
    showSyncBar();
    loadBackground();
  } else {
    // 첫 방문: 스켈레톤 UI 표시 중 → API 완료 후 렌더
    try {
      await load();
    } catch (e) {
      console.error(e);
      view().innerHTML = '<div class="empty" style="margin-top:40px"><strong>데이터를 불러오지 못했습니다</strong>' +
        '잠시 후 새로고침해 주세요. 계속되면 학과사무실(051-890-3305)로 알려 주세요.</div>';
      return;
    }
    afterBoot();
  }
}

function renderWho() {
  const el = document.getElementById('whoBtn');
  if (!el) return;
  const u = getUser();
  if (!u) { el.hidden = true; el.textContent = ''; return; }
  el.hidden = false;
  el.textContent = (u.name || u.email || '').replace(/\s/g, '').slice(0, 1) || '?'.slice(0, 1);
  el.title = u.name ? u.name + ' (' + u.email + ')' : u.email;
}

window.addEventListener('deu:auth', () => {
  renderWho();
  maybeShowWelcome();

  /* 로그인 게이트: 학교 계정이면 닫고, 아니면 오류 표시 후 로그아웃 */
  const gate = document.getElementById('loginGate');
  if (!gate) return;
  const u = getUser();
  if (!u) return;
  if (domainAllowed(u.email)) {
    if (u.name) {
      const me = getMe();
      if (!me.name) setMe(Object.assign({}, me, { name: u.name }));
    }
    gate.remove();
    toast((u.name || u.email) + '님 환영합니다! 학교 계정으로 연동됐습니다.');
  } else {
    const msg = gate.querySelector('#gateMsgArea');
    if (msg) {
      msg.innerHTML = '<div class="alert warn" style="text-align:left;margin:0 0 4px">' +
        icon('info') + '<div><b>' + esc(u.email) + '</b>은 학교 계정이 아닙니다.<br />' +
        '@g.deu.ac.kr 또는 @deu.ac.kr 계정으로 다시 로그인해 주세요.</div></div>';
    }
    signOut();
  }
});

/* ── 원터치 로그인 게이트 ───────────────────────────────────────────────── */
async function showLoginGate() {
  if (!authConfigured()) return;
  if (getUser()) return;
  if (sessionStorage.getItem('deu.km.hub.gate.skip')) return;

  const overlay = document.createElement('div');
  overlay.id = 'loginGate';
  overlay.className = 'login-gate-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', '학교 계정 로그인');
  overlay.innerHTML =
    '<div class="login-gate-card">' +
      '<div class="gate-brand">' +
        '<svg width="54" height="54" viewBox="0 0 100 100" fill="none" stroke="#0F766E" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">' +
          '<defs><clipPath id="gw"><circle cx="50" cy="50" r="32.8"/></clipPath></defs>' +
          '<g clip-path="url(#gw)" stroke-width="2.9">' +
            '<path d="M14 60q9-7.2 18 0t18 0t18 0t18 0"/>' +
            '<path d="M14 69q9-8.2 18 0t18 0t18 0t18 0"/>' +
            '<path d="M14 78q9-6.8 18 0t18 0t18 0t18 0"/>' +
          '</g>' +
          '<path d="M50 62c-.6-6-.6-13 0-20" stroke-width="3"/>' +
          '<path d="M49 44.4c-5.4-2-15.5-8-19.6-16.4 8.2 2.4 17 8.4 19.6 16.4z" fill="#1B4332" stroke="#1B4332" stroke-width="1.2"/>' +
          '<path d="M50.7 43c4.9-2.4 12.7-8.4 15.8-16.4-6.9 3-14.1 8.8-15.8 16.4z" fill="#1B4332" stroke="#1B4332" stroke-width="1.2"/>' +
          '<circle cx="50" cy="50" r="34.6"/>' +
        '</svg>' +
        '<div class="gate-brand-text">' +
          '<strong>동의대학교 한의과대학</strong>' +
          '<small>DEU KM AI HUB &nbsp;·&nbsp; S&amp;R Lab</small>' +
        '</div>' +
      '</div>' +
      '<div class="gate-body">' +
        '<h2>@g.deu.ac.kr 원터치 로그인</h2>' +
        '<p>동의대 계정 한 번으로 이름·예약·학교 계정 인증이 자동 연동됩니다.</p>' +
        '<div id="gateMsgArea"></div>' +
        '<div id="gsiGateArea" class="gsi-wrap gate-gsi"></div>' +
        '<p class="gate-domain-hint">@g.deu.ac.kr · @deu.ac.kr 계정 전용입니다.</p>' +
      '</div>' +
      '<button id="gateSkipBtn" class="btn ghost gate-skip">먼저 둘러보기 →</button>' +
    '</div>';

  document.body.appendChild(overlay);

  overlay.querySelector('#gateSkipBtn').addEventListener('click', () => {
    sessionStorage.setItem('deu.km.hub.gate.skip', '1');
    overlay.remove();
  });

  const st = await renderSignInButton(overlay.querySelector('#gsiGateArea'));
  if (st === 'ready') {
    try { window.google.accounts.id.prompt(); } catch (e) { /* ignore */ }
  } else {
    const area = overlay.querySelector('#gsiGateArea');
    if (area) area.innerHTML = '<p class="small-note" style="margin:0">로그인 모듈을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.</p>';
  }
}

boot();
