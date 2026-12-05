import { SEED, DEMO_GEM_IDS, NOTICES_SEED } from './seed.js';
import { normalizeMe, toast } from './ui.js';
import { API_URL, DEMO_ADMIN_PIN } from './config.js';

const LS_STATE = 'deu.km.hub.state.v1';
const LS_ME = 'deu.km.hub.me.v1';
const SS_PIN = 'deu.km.hub.pin';
const LS_DEV = 'deu.km.hub.device.v1';
const LS_CACHE = 'deu.km.hub.bootstrap.cache.v2';
const LS_MY_GEMS = 'deu.km.hub.mygems.v1';
const LS_MAT_REQ = 'deu.km.hub.matreq.v1';

let state = null;
let mode = API_URL ? 'live' : 'local';
let busy = false;

function clone(o) { return JSON.parse(JSON.stringify(o)); }

export function deviceId() {
  let d = localStorage.getItem(LS_DEV);
  if (!d) {
    d = 'dev-' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
    localStorage.setItem(LS_DEV, d);
  }
  return d;
}

/* ── 내가 만든 Gem 추적 (device 기준 localStorage) ─────────────────────── */
function addMyGem(id) {
  if (!id) return;
  try {
    const list = JSON.parse(localStorage.getItem(LS_MY_GEMS) || '[]');
    if (list.indexOf(id) < 0) list.push(id);
    localStorage.setItem(LS_MY_GEMS, JSON.stringify(list));
  } catch (e) {}
}
export function getMyGemIds() {
  try { return JSON.parse(localStorage.getItem(LS_MY_GEMS) || '[]'); } catch (e) { return []; }
}

/* ── 학생 자료 요청 (localStorage 전용, 백엔드 미구현) ─────────────────── */
export function getMatRequests(room) {
  try {
    const list = JSON.parse(localStorage.getItem(LS_MAT_REQ) || '[]');
    return room ? list.filter((r) => r.room === room) : list;
  } catch (e) { return []; }
}
function saveMatRequests(list) {
  try { localStorage.setItem(LS_MAT_REQ, JSON.stringify(list)); } catch (e) {}
}

/* 동아리 신청을 본인 계정 기준으로 찾기 위한 값들.
   서버에는 Google 로그인 이메일(email)과 기기 토큰(device)을 함께 보냅니다. */
const LS_AUTH = 'deu.km.hub.auth.v1';
const LS_OVERLAY = 'deu.km.hub.cluboverlay.v1';

export function myEmail() {
  try {
    const u = JSON.parse(localStorage.getItem(LS_AUTH) || 'null');
    return u && u.email ? String(u.email).toLowerCase() : '';
  } catch (e) { return ''; }
}

/* 동아리 전용 기능(신청·승인·글)은 백엔드가 아직 모를 수 있습니다.
   서버가 거절하면 이 브라우저에 먼저 쌓아 두고(오버레이), 서버가 받으면 이 오버레이는
   같은 id/동아리 기준으로 서버 값이 이저니다. 백엔드를 올려도 자동으로 정리됩니다. */
function readOverlay() {
  try {
    const o = JSON.parse(localStorage.getItem(LS_OVERLAY) || 'null') || {};
    return { apps: Array.isArray(o.apps) ? o.apps : [], posts: Array.isArray(o.posts) ? o.posts : [] };
  } catch (e) { return { apps: [], posts: [] }; }
}
function writeOverlay(o) {
  try { localStorage.setItem(LS_OVERLAY, JSON.stringify(o)); } catch (e) { /* ignore */ }
}
function addOverlayApp(a) {
  if (!a || !a.clubId) return;
  const o = readOverlay();
  const item = Object.assign({}, a, { status: a.status === 'received' ? 'pending' : a.status });
  o.apps = o.apps.filter((x) => String(x.id) !== String(item.id) && String(x.clubId) !== String(item.clubId));
  o.apps.push(item);
  writeOverlay(o);
}
function addOverlayPost(p) {
  if (!p || !p.id) return;
  const o = readOverlay();
  o.posts = o.posts.filter((x) => String(x.id) !== String(p.id));
  o.posts.push(p);
  writeOverlay(o);
}

/* 동아리 신청 상태를 정리합니다 — 받은 신청 · 내 신청 · 동아리별 인원.
   상태 코드: pending(대기중) · approved(승인됨) · rejected(반려). */
function normalizeClubs(s) {
  const mail = myEmail();
  const dev = deviceId();
  const overlay = readOverlay();
  if (!Array.isArray(s.clubApps)) s.clubApps = [];
  mergeClubs(s.clubs);
  s.clubApps.forEach((a) => { if (a.status === 'received') a.status = 'pending'; });

  // 오버레이(이 브라우저에 먼저 저장한 신청)를 서버 값 위에 올립니다.
  overlay.apps.forEach((a) => {
    const item = Object.assign({}, a, { status: a.status === 'received' ? 'pending' : a.status });
    const i = s.clubApps.findIndex((x) => String(x.id) === String(item.id) || String(x.clubId) === String(item.clubId));
    if (i >= 0) s.clubApps[i] = Object.assign({}, s.clubApps[i], item);
    else s.clubApps.push(item);
  });

  const mine = (Array.isArray(s.myClubApps) && s.myClubApps.length)
    ? s.myClubApps.slice()
    : s.clubApps.filter((a) =>
        (a.email && mail && String(a.email).toLowerCase() === mail) ||
        (!a.email && a.device && a.device === dev));

  const byClub = {};
  mine.forEach((a) => { if (a && a.clubId) byClub[a.clubId] = a; });
  overlay.apps.forEach((a) => {
    if (a.email && mail && String(a.email).toLowerCase() === mail) byClub[a.clubId] = a;
    else if (!a.email && dev && a.device === dev) byClub[a.clubId] = a;
  });
  s.myClubApps = Object.keys(byClub).map((k) => byClub[k]);

  s.clubs = (s.clubs || []).map((c) => {
    const list = s.clubApps.filter((a) => String(a.clubId) === String(c.id));
    const members = list.filter((a) => a.status === 'approved').length;
    const pending = list.filter((a) => a.status === 'pending').length;
    return Object.assign({}, c, {
      members: Math.max(typeof c.members === 'number' ? c.members : 0, members),
      pending: Math.max(typeof c.pending === 'number' ? c.pending : 0, pending),
    });
  });
}

/* 오버레이에 쌓인 동아리 글도 화면에 합칩니다. */
function withOverlayPosts(posts) {
  const overlay = readOverlay();
  const list = Array.isArray(posts) ? posts.slice() : [];
  overlay.posts.forEach((p) => {
    if (!list.some((x) => String(x.id) === String(p.id))) list.push(p);
  });
  return list;
}

export function myClubApp(clubId) {
  return (getState().myClubApps || []).find((a) => String(a.clubId) === String(clubId)) || null;
}
export function isClubMember(clubId) {
  const a = myClubApp(clubId);
  return !!a && a.status === 'approved';
}
export function isClubLeader(club) {
  const mail = myEmail();
  return !!(club && club.leaderEmail && mail && String(club.leaderEmail).toLowerCase() === mail);
}
export function clubStats(clubId) {
  const s = getState();
  const c = (s.clubs || []).find((x) => String(x.id) === String(clubId)) || {};
  const list = (s.clubApps || []).filter((a) => String(a.clubId) === String(clubId));
  return {
    members: typeof c.members === 'number' ? c.members : list.filter((a) => a.status === 'approved').length,
    pending: typeof c.pending === 'number' ? c.pending : list.filter((a) => a.status === 'pending').length,
  };
}

/* 프로필은 역할에 맞게 정리해서 돌려줍니다(교원·조교에게 학년이 남지 않도록). */
export function getMe() {
  let me = null;
  try { me = JSON.parse(localStorage.getItem(LS_ME)); } catch (e) { me = null; }
  return normalizeMe(me || { name: '', role: 'student', grade: '본3' });
}
export function setMe(me) { localStorage.setItem(LS_ME, JSON.stringify(me)); }

export function getPin() { return sessionStorage.getItem(SS_PIN) || ''; }
export function setPin(pin) {
  if (pin) sessionStorage.setItem(SS_PIN, pin);
  else sessionStorage.removeItem(SS_PIN);
}
export function isAdmin() { return !!getPin(); }

function emptyState() {
  const s = clone(SEED);
  s.myLikes = {};
  s.myVotes = {};
  s.clubApps = s.clubApps || [];
  s.meta = { updatedAt: new Date().toISOString() };
  return s;
}

function readLocal() {
  const raw = localStorage.getItem(LS_STATE);
  if (!raw) return emptyState();
  try {
    const s = JSON.parse(raw);
    const base = emptyState();
    return Object.assign(base, s, { meta: s.meta || base.meta });
  } catch (e) { return emptyState(); }
}
function writeLocal() {
  state.meta = { updatedAt: new Date().toISOString() };
  localStorage.setItem(LS_STATE, JSON.stringify(state));
}

export function resetLocal() {
  localStorage.removeItem(LS_STATE);
  state = readLocal();
  writeLocal();
}

/* 서버가 questions를 주면 그 값이 우선합니다. */
function mergeQuestions(gems) {
  (gems || []).forEach((g) => {
    if (g.questions) return;
    const seed = SEED.gems.find((x) => x.id === g.id);
    if (seed && seed.questions) g.questions = seed.questions;
  });
}

/* 동아리 소개·활동 안내 칸이 비어 있으면 앱 내장 문구로 채웁니다.
   (시트 Clubs에 intro·activity·meet·leaderName 값이 있으면 그 값이 우선합니다.) */
function mergeClubs(clubs) {
  (clubs || []).forEach((c) => {
    const seed = SEED.clubs.find((x) => String(x.id) === String(c.id));
    if (!seed) return;
    ['intro', 'activity', 'meet', 'leaderName', 'description', 'contact'].forEach((k) => {
      if (!c[k]) c[k] = seed[k] || '';
    });
  });
}

/* demo 칸이 비어 있으면 앱 내장 목록으로 '예시'를 판단합니다. */
function mergeDemo(gems) {
  (gems || []).forEach((g) => {
    if (g.demo === '' || g.demo === undefined || g.demo === null) {
      g.demo = DEMO_GEM_IDS.indexOf(g.id) >= 0;
    }
  });
}

/* 공지 시트가 비어 있으면 앱 내장 안내(예시)를 씁니다. */
function mergeNotices(notices) {
  if (Array.isArray(notices) && notices.length) return notices;
  return NOTICES_SEED.slice();
}

export function getState() { if (!state) state = readLocal(); return state; }
export function getMode() { return mode; }

/* ---------- bootstrap cache (SWR) ---------- */
function readCache() {
  try { const raw = localStorage.getItem(LS_CACHE); return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
}
function writeCache(d) {
  try { localStorage.setItem(LS_CACHE, JSON.stringify(d)); } catch (e) {}
}
export function hasCache() { return !!localStorage.getItem(LS_CACHE); }

function applyBootstrap(d) {
  state = Object.assign(emptyState(), d);
  if (!state.myLikes) state.myLikes = {};
  if (!state.myVotes) state.myVotes = {};
  mergeQuestions(state.gems);
  mergeDemo(state.gems);
  state.notices = mergeNotices(d.notices);
  state.posts = withOverlayPosts(state.posts);
  normalizeClubs(state);
  return state;
}

export async function loadCached() {
  const d = readCache();
  if (!d) return null;
  applyBootstrap(d);
  return state;
}

export async function loadBackground() {
  if (mode !== 'live') return;
  try {
    const d = await call('bootstrap');
    applyBootstrap(d);
    writeCache(d);
    document.dispatchEvent(new CustomEvent('app:bg-refresh'));
  } catch (e) {
    console.warn('백그라운드 갱신 실패:', e.message);
    document.dispatchEvent(new CustomEvent('app:bg-refresh-fail'));
  }
}

/* ---------- network ---------- */
async function call(action, payload = {}) {
  const body = JSON.stringify({ action, payload, device: deviceId(), pin: getPin(), email: myEmail() });
  const res = await fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body,
    redirect: 'follow',
  });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const json = await res.json();
  if (!json || json.ok === false) throw new Error((json && json.error) || '요청을 처리하지 못했습니다');
  return json.data;
}

export async function load() {
  if (mode === 'live') {
    try {
      const d = await call('bootstrap');
      applyBootstrap(d);
      writeCache(d);
      return state;
    } catch (e) {
      console.warn('API 연결 실패, 체험 모드로 전환:', e.message);
      mode = 'local';
      state = readLocal();
      state.offline = true;
      state.posts = withOverlayPosts(state.posts);
      normalizeClubs(state);
      return state;
    }
  }
  state = readLocal();
  mergeDemo(state.gems);
  state.notices = mergeNotices(state.notices);
  state.posts = withOverlayPosts(state.posts);
  normalizeClubs(state);
  return state;
}

/* ---------- helpers ---------- */
/* 서버(백엔드)가 아직 모를 수 있는 기능 — 알 수 없는 action 응답이면 이 브라우저에서 먼저 처리합니다. */
const CLUB_SOFT_ACTIONS = {
  'club.apply': 1, 'club.decide': 1, 'club.post.create': 1,
  'material.request.create': 1, 'material.request.resolve': 1,
};

const uid = (p) => p + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const nowISO = () => new Date().toISOString();

function overlaps(a, b) {
  return a.date === b.date && a.start < b.end && b.start < a.end;
}

function localMutate(action, p) {
  const s = state;
  switch (action) {
    case 'like': {
      const g = s.gems.find((x) => x.id === p.gemId);
      if (!g) throw new Error('Gem을 찾을 수 없습니다');
      if (s.myLikes[p.gemId]) { g.likes = Math.max(0, g.likes - 1); delete s.myLikes[p.gemId]; }
      else { g.likes += 1; s.myLikes[p.gemId] = true; }
      return { gem: g, liked: !!s.myLikes[p.gemId] };
    }
    case 'gem.run': {
      const g = s.gems.find((x) => x.id === p.gemId);
      if (!g) throw new Error('Gem을 찾을 수 없습니다');
      g.runs = (g.runs || 0) + 1;
      return { gemId: g.id, runs: g.runs };
    }
    case 'gem.create': {
      if (!p.title || !p.prompt) throw new Error('이름과 프롬프트는 필요합니다');
      const g = {
        id: uid('gem'), title: p.title.trim(), tagline: (p.tagline || '').trim(),
        author: (p.author || '익명').trim(), role: p.role || 'student', category: p.category || '강의·학습',
        aiStage: Number(p.aiStage) || 3, official: false, link: (p.link || '').trim(),
        prompt: p.prompt, usage: (p.usage || '').trim(), tags: (p.tags || []).slice(0, 4),
        likes: 0, createdAt: nowISO(),
      };
      s.gems.unshift(g);
      addMyGem(g.id);
      return { gem: g };
    }
    case 'material.create': {
      const m = { id: uid('mat'), room: p.room, type: p.type || '참고자료', title: p.title, author: p.author || '익명', url: p.url || '', note: p.note || '', createdAt: nowISO() };
      s.materials.unshift(m);
      return { material: m };
    }
    case 'post.create': {
      const post = { id: uid('p'), grade: p.grade, author: p.author || '익명', title: p.title, body: p.body, createdAt: nowISO(), comments: [] };
      s.posts.unshift(post);
      return { post };
    }
    case 'comment.create': {
      const post = s.posts.find((x) => x.id === p.postId);
      if (!post) throw new Error('글을 찾을 수 없습니다');
      const c = { id: uid('c'), author: p.author || '익명', body: p.body, createdAt: nowISO() };
      (post.comments = post.comments || []).push(c);
      return { comment: c, post };
    }
    case 'club.apply': {
      if (!p.name || !p.motivation) throw new Error('이름과 지원 동기는 필요합니다');
      const clubId = String(p.clubId);
      const mine = s.clubApps.filter((a) => String(a.clubId) === clubId && a.status !== 'rejected' &&
        ((p.email && String(a.email).toLowerCase() === String(p.email).toLowerCase()) || (!p.email && a.device === deviceId())));
      if (mine.length) throw new Error('이미 신청한 동아리입니다. 승인 결과는 이 화면에서 확인할 수 있습니다');
      const a = {
        id: uid('app'), clubId, name: p.name, studentId: p.studentId || '', grade: p.grade || '',
        motivation: p.motivation, status: 'pending', email: p.email || '', device: deviceId(),
        createdAt: nowISO(), decidedAt: '', memo: '',
      };
      s.clubApps.push(a);
      if (!Array.isArray(s.myClubApps)) s.myClubApps = [];
      s.myClubApps.push(a);
      return { application: a };
    }
    case 'club.decide': {
      const a = s.clubApps.find((x) => x.id === p.id);
      if (!a) throw new Error('신청을 찾을 수 없습니다');
      if (p.status !== 'approved' && p.status !== 'rejected') throw new Error('승인 또는 반려만 가능합니다');
      const club = (s.clubs || []).find((c) => String(c.id) === String(a.clubId));
      const mail = myEmail();
      const allowed = isAdmin() || !!(club && club.leaderEmail && mail && String(club.leaderEmail).toLowerCase() === mail);
      if (!allowed) throw new Error('동아리장 또는 관리자만 승인·반려할 수 있습니다');
      a.status = p.status;
      a.decidedAt = nowISO();
      a.memo = p.memo || '';
      return { application: a };
    }
    case 'club.post.create': {
      if (!p.title || !p.body) throw new Error('제목과 내용을 채워 주세요');
      const post = {
        id: uid('cp'), grade: '동아리:' + String(p.clubId), kind: p.kind === 'notice' ? 'notice' : 'post',
        author: p.author || '익명', title: p.title, body: p.body, createdAt: nowISO(), comments: [],
      };
      s.posts.unshift(post);
      return { post };
    }
    case 'idea.create': {
      const i = { id: uid('idea'), title: p.title, body: p.body || '', author: p.author || '익명', createdAt: nowISO(), votes: 0 };
      s.ideas.unshift(i);
      return { idea: i };
    }
    case 'idea.vote': {
      const i = s.ideas.find((x) => x.id === p.ideaId);
      if (!i) throw new Error('제안을 찾을 수 없습니다');
      if (s.myVotes[p.ideaId]) { i.votes = Math.max(0, i.votes - 1); delete s.myVotes[p.ideaId]; }
      else { i.votes += 1; s.myVotes[p.ideaId] = true; }
      return { idea: i, voted: !!s.myVotes[p.ideaId] };
    }
    case 'reserve.create': {
      if (!p.name || !p.purpose) throw new Error('신청자와 사용 목적은 필요합니다');
      const req = { id: uid('res'), roomId: p.roomId, date: p.date, start: p.start, end: p.end, purpose: p.purpose.trim(), applicant: p.name.trim(), dept: (p.dept || '').trim(), phone: (p.phone || '').trim(), status: 'pending', createdAt: nowISO(), memo: '' };
      const hit = s.reservations.find((r) => r.roomId === req.roomId && r.status !== 'rejected' && overlaps(r, req));
      if (hit) throw new Error('이미 신청된 시간과 겹칩니다');
      s.reservations.push(req);
      return { reservation: req };
    }
    case 'admin.decide': {
      if (p.pin !== (getPin() || DEMO_ADMIN_PIN)) throw new Error('조교 PIN이 맞지 않습니다');
      const r = s.reservations.find((x) => x.id === p.id);
      if (!r) throw new Error('예약을 찾을 수 없습니다');
      r.status = p.status;
      r.memo = p.memo || '';
      r.decidedAt = nowISO();
      return { reservation: r };
    }
    case 'material.request.create': {
      if (!p.room || !p.title) throw new Error('교실과 요청 제목이 필요합니다');
      const req = {
        id: uid('mreq'), room: p.room, title: p.title.trim(), body: (p.body || '').trim(),
        author: (p.author || '학생').trim(), createdAt: nowISO(), status: 'open', adminNote: '',
      };
      const reqs = getMatRequests();
      reqs.unshift(req);
      saveMatRequests(reqs);
      return { request: req };
    }
    case 'material.request.resolve': {
      if (!p.id) throw new Error('요청 ID가 없습니다');
      const list = getMatRequests();
      const idx = list.findIndex((r) => String(r.id) === String(p.id));
      if (idx >= 0) list[idx] = Object.assign({}, list[idx], { status: p.status || 'done', adminNote: (p.adminNote || '').trim() });
      saveMatRequests(list);
      return { id: p.id, status: p.status || 'done' };
    }
    case 'admin.room.save': {
      if (p.pin !== (getPin() || DEMO_ADMIN_PIN)) throw new Error('조교 PIN이 맞지 않습니다');
      const cur = s.rooms.find((x) => x.id === p.room.id);
      if (cur) Object.assign(cur, p.room);
      else s.rooms.push(Object.assign({ id: uid('room') }, p.room));
      return { room: p.room };
    }
    default:
      throw new Error('알 수 없는 요청: ' + action);
  }
}

export async function act(action, payload = {}) {
  if (busy) throw new Error('처리 중입니다');
  busy = true;
  try {
    if (mode === 'live') {
      try {
        const d = await call(action, payload);
        // 동아리 신청은 서버가 내 신청 목록을 돌려주기 전에도 화면에 남도록 적어 둡니다.
        if (action === 'club.apply' && d && d.application) {
          addOverlayApp(Object.assign({}, d.application, { email: payload.email || myEmail() }));
        }
        // Gem 등록 시 내 Gem 목록에 추가합니다.
        if (action === 'gem.create' && d && d.gem && d.gem.id) addMyGem(d.gem.id);
        await load();
        return d;
      } catch (err) {
        /* 백엔드가 아직 모르는 기능(동아리·자료요청 등)은 화면이 멈추지 않도록
           이 브라우저에서 먼저 동작하게 합니다. 백엔드를 올리면 자동으로 서버 저장으로 바뀝니다. */
        if (CLUB_SOFT_ACTIONS[action] && /알 수 없는 action|unknown action/i.test(String(err.message || ''))) {
          const out = localMutate(action, payload);
          if (action === 'club.apply' && out && out.application) addOverlayApp(out.application);
          if (action === 'club.decide' && out && out.application) addOverlayApp(out.application);
          if (action === 'club.post.create' && out && out.post) addOverlayPost(out.post);
          normalizeClubs(state);
          if (action === 'club.apply' || action === 'club.decide' || action === 'club.post.create') {
            toast('동아리 저장소가 아직 업데이트 전이라 이 브라우저에만 저장했습니다');
          }
          return out;
        }
        throw err;
      }
    }
    const out = localMutate(action, payload);
    if (action === 'club.apply' && out && out.application) addOverlayApp(out.application);
    if (action === 'club.decide' && out && out.application) addOverlayApp(out.application);
    if (action === 'club.post.create' && out && out.post) addOverlayPost(out.post);
    writeLocal();
    normalizeClubs(state);
    return out;
  } finally {
    busy = false;
  }
}

/* 실행수 집계 — 전체 상태를 다시 불러오지 않고 숫자만 갱신합니다. */
export async function trackGemRun(gemId) {
  const s = getState();
  const g = s.gems.find((x) => x.id === gemId);
  if (!g) return 0;
  const before = g.runs || 0;
  g.runs = before + 1;
  if (mode === 'live') {
    try {
      const d = await call('gem.run', { gemId });
      if (d && typeof d.runs === 'number') g.runs = d.runs;
    } catch (e) {
      g.runs = before;
      console.warn('실행수 집계 실패:', e.message);
    }
  } else {
    writeLocal();
  }
  return g.runs;
}

export async function adminLogin(pin) {
  if (mode === 'live') {
    const d = await call('admin.login', { pin });
    if (d && d.ok) { setPin(pin); return true; }
    return false;
  }
  if (pin === DEMO_ADMIN_PIN) { setPin(pin); return true; }
  return false;
}

export function publicStats() {
  const s = state;
  const today = new Date().toISOString().slice(0, 10);
  const todayRes = s.reservations.filter((r) => r.date === today && r.status !== 'rejected').length;
  const weekPosts = s.posts.filter((p) => String(p.grade || '').indexOf('동아리:') !== 0 && (Date.now() - new Date(p.createdAt).getTime()) < 7 * 864e5).length;
  const likes = s.gems.reduce((a, g) => a + (g.likes || 0), 0);
  const runs = s.gems.reduce((a, g) => a + (g.runs || 0), 0);
  return { gems: s.gems.length, todayRes, weekPosts, likes, runs, rooms: s.rooms.filter((r) => r.active).length };
}
