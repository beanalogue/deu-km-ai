import { load, getState } from './store.js';
import { $, closeSheet, toast } from './ui.js';
import * as home from './views/home.js';
import * as gems from './views/gems.js';
import * as campus from './views/campus.js';
import * as rooms from './views/rooms.js';
import * as ideas from './views/ideas.js';
import * as guide from './views/guide.js';
import { openMe } from './views/me.js';
import { openWelcome, maybeShowWelcome } from './views/welcome.js';
import { openShare } from './qr.js';
import { getUser } from './auth.js';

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
  if (!location.hash.startsWith('#/rooms')) location.hash = '#/rooms';
  setTimeout(() => {
    const btn = document.querySelector('#adminIn');
    if (btn) btn.click();
  }, 220);
});
$('#searchBtn').addEventListener('click', () => {
  if (!location.hash.startsWith('#/store')) location.hash = '#/store';
  setTimeout(() => {
    const q = document.querySelector('#q');
    if (q) q.focus();
  }, 200);
});

async function boot() {
  try {
    await load();
  } catch (e) {
    console.error(e);
    view().innerHTML = '<div class="empty" style="margin-top:40px"><strong>데이터를 불러오지 못했습니다</strong>' +
      '잠시 후 새로고침해 주세요. 계속되면 학과사무실(051-890-3305)로 알려 주세요.</div>';
    return;
  }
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
window.addEventListener('deu:auth', renderWho);

/* 로그인하면 첫 접속이면 사용 설명서를 띄웁니다. */
window.addEventListener('deu:auth', () => { maybeShowWelcome(); });

boot();
