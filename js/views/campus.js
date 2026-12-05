import { act, getState, getMe, myEmail, myClubApp, isClubMember, isClubLeader, clubStats, isAdmin, getMatRequests } from '../store.js';
import { materialRow, postRow, clubCard, statusBadge, placeLabel } from '../cards.js';
import { esc, attr, icon, toast, openSheet, closeSheet, refresh, fmtRel, fmtDate, initials, gradesFor, gradeLabelFor } from '../ui.js';
import { COHORT_BOARDS, GRADE_TO_COHORT, COHORT_TO_GRADE } from '../seed.js';
import { renderInfo } from './notices.js';
import { googleServiceUrl, googleAccountNote, isGoogleServiceUrl } from '../auth.js';

const M = { room: '전체' };
let loungeGrade = '';

/* 한의과대학 교실 기본 목록 — 시트에 없어도 필터에 나타납니다 */
const DEFAULT_CLASSROOMS = [
  '한방내과', '한방신경정신과', '침구학', '상한론', '방제학', '본초학',
  '한방부인과', '한방소아과', '한방안이비인후과', '사상의학',
];

/* ── 과대(학기 시즌제) localStorage 헬퍼 ──────────────────────────────
   구조: { current: '2026-2학기', seasons: { '2026-2학기': { '22학번': { name, email }, … } } } */
const LS_REPS = 'deu.km.hub.reps.v2';
function getRepsData() {
  try { return JSON.parse(localStorage.getItem(LS_REPS)) || { current: '2026-2학기', seasons: {} }; }
  catch (e) { return { current: '2026-2학기', seasons: {} }; }
}
function saveRepsData(d) { try { localStorage.setItem(LS_REPS, JSON.stringify(d)); } catch (e) {} }
function getReps(season) {
  const d = getRepsData();
  return (d.seasons && d.seasons[season]) || {};
}
function setRep(season, cohort, rep) {
  const d = getRepsData();
  if (!d.seasons) d.seasons = {};
  if (!d.seasons[season]) d.seasons[season] = {};
  if (rep && rep.name) d.seasons[season][cohort] = rep;
  else delete d.seasons[season][cohort];
  saveRepsData(d);
}
function setCurrentSeason(s) { const d = getRepsData(); d.current = s; saveRepsData(d); }

/* 내 정보에서 구분을 바꾸면 라운지를 그 구분의 기본 게시판으로 다시 엽니다. */
window.addEventListener('deu:role', () => { loungeGrade = ''; });

export function render(root, params) {
  const tab = (params && params.tab) || 'materials';
  const s = getState();

  const subtabs =
    '<div class="subtabs">' +
      '<a href="#/campus/materials" class="' + (tab === 'materials' ? 'on' : '') + '">교실 자료실</a>' +
      '<a href="#/campus/lounges" class="' + (tab === 'lounges' ? 'on' : '') + '">학년 라운지</a>' +
      '<a href="#/campus/clubs" class="' + (tab === 'clubs' ? 'on' : '') + '">동아리</a>' +
      '<a href="#/campus/info" class="' + (tab === 'info' ? 'on' : '') + '">학사 정보</a>' +
    '</div>';

  if (tab === 'lounges') return renderLounges(root, subtabs);
  if (tab === 'clubs') return renderClubs(root, subtabs);
  if (tab === 'club') return renderClubSpace(root, subtabs, params && params.id);
  if (tab === 'info') return renderInfo(root, subtabs);

  const dynamicRooms = Array.from(new Set(s.materials.map((m) => m.room)));
  const allRooms = Array.from(new Set(DEFAULT_CLASSROOMS.concat(dynamicRooms)));
  const roomChips = ['전체'].concat(allRooms);
  let list = s.materials.slice();
  if (M.room !== '전체') list = list.filter((m) => m.room === M.room);
  list.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));

  const admin = isAdmin();
  const requests = getMatRequests(M.room === '전체' ? '' : M.room);

  root.innerHTML = subtabs +
    '<div class="page-head"><div><h1>교실 자료실</h1><p>교수·교실이 공개한 강의안, NotebookLM 소스, 참고자료를 모았습니다.</p></div>' +
    '<button class="btn primary" id="newMat">' + icon('plus') + '자료 올리기</button></div>' +
    '<div class="chips scroll" style="margin-bottom:14px">' +
      roomChips.map((r) => '<button class="chip' + (M.room === r ? ' on' : '') + '" data-room="' + esc(r) + '">' + esc(r) + '</button>').join('') +
    '</div>' +
    (M.room !== '전체' ? '<div class="classroom-banner"><strong>' + esc(M.room) + '</strong> 자료실</div>' : '') +
    (list.length ? '<div class="rows">' + list.map(materialRow).join('') + '</div>'
      : '<div class="empty"><strong>자료가 없습니다</strong>해당 교실의 첫 자료를 올려 보세요.</div>') +
    '<p class="small-note" style="margin-top:14px">자료 링크는 공개 가능한 것만 올려 주세요. 환자 정보·미공개 연구 데이터는 올리지 않습니다.</p>' +
    renderMatRequests(requests, M.room, admin);

  root.querySelectorAll('[data-room]').forEach((b) => b.addEventListener('click', () => { M.room = b.dataset.room; refresh(); }));
  root.querySelector('#newMat').addEventListener('click', openMaterialForm);
  const newReqBtn = root.querySelector('#newMatReq');
  if (newReqBtn) newReqBtn.addEventListener('click', () => openMatRequestForm(M.room));
  root.querySelectorAll('[data-resolve-req]').forEach((b) => b.addEventListener('click', () => resolveMatRequest(b.dataset.resolveReq)));
}

function renderLounges(root, subtabs) {
  const s = getState();
  const me = getMe();
  if (!loungeGrade) loungeGrade = defaultBoard(me);

  // 선택된 게시판 포스트: 새 학번 형식(26학번 등) + 구 학년 형식(예1~본4) 모두 포함합니다.
  const legacyGrades = Object.entries(GRADE_TO_COHORT)
    .filter(([, c]) => c === loungeGrade)
    .map(([g]) => g);
  const list = s.posts.filter((p) => {
    const g = String(p.grade || '');
    return g === loungeGrade || legacyGrades.indexOf(g) >= 0;
  }).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));

  const repsData = getRepsData();
  const season = repsData.current || '2026-2학기';
  const reps = getReps(season);
  const admin = isAdmin();

  // ── 과대 현황판 ───────────────────────────────────────────────────────
  const studentCohorts = COHORT_BOARDS.filter((c) => c !== '대학원');
  const repsRows = studentCohorts.map((c) => {
    const grade = COHORT_TO_GRADE[c] || '';
    const rep = reps[c];
    return '<div class="rep-entry">' +
      '<div class="rep-entry-label">' + esc(c) + (grade ? ' · ' + esc(grade) : '') + '</div>' +
      (rep && rep.name
        ? '<div class="rep-entry-name">🏅 ' + esc(rep.name) + '</div>' +
          (rep.email ? '<div class="rep-entry-email"><a href="mailto:' + esc(rep.email) + '" title="공지 메일 보내기">📧 ' + esc(rep.email) + '</a></div>' : '')
        : '<div class="rep-entry-name" style="color:var(--faint)">미정</div>') +
    '</div>';
  }).join('');

  const repsSection =
    '<div class="reps-overview">' +
      '<div class="reps-overview-head">' +
        '<span>🏅 ' + esc(season) + ' 과대 현황</span>' +
        (admin ? '<button class="btn sm" id="editRepsBtn">과대 지정</button>' : '') +
      '</div>' +
      '<div class="reps-grid">' + repsRows + '</div>' +
    '</div>';

  // ── 현재 라운지 과대 배너 ─────────────────────────────────────────────
  const curRep = loungeGrade !== '대학원' ? reps[loungeGrade] : null;
  const repBanner = (curRep && curRep.name)
    ? '<div class="rep-banner">🏅 ' + esc(season) + ' 과대: <strong>' + esc(curRep.name) + '</strong>' +
        (curRep.email ? ' · <a href="mailto:' + esc(curRep.email) + '" style="color:var(--brand)">' + esc(curRep.email) + '</a>' : '') + '</div>'
    : '';

  root.innerHTML = subtabs +
    '<div class="page-head"><div><h1>동기 라운지</h1><p>같은 학번(동기)끼리 질문·스터디 모집·시험 정보를 나눕니다. 진급해도 동기방 글이 유지됩니다.</p></div>' +
    '<button class="btn primary" id="newPost">' + icon('plus') + '글쓰기</button></div>' +
    repsSection +
    '<div class="chips scroll" style="margin-bottom:14px">' +
      COHORT_BOARDS.map((g) => '<button class="chip' + (loungeGrade === g ? ' on' : '') + '" data-grade="' + esc(g) + '">' + esc(g) + '</button>').join('') +
    '</div>' +
    repBanner +
    (list.length ? '<div class="rows">' + list.map(postRow).join('') + '</div>'
      : '<div class="empty"><strong>' + esc(loungeGrade) + ' 라운지가 조용합니다</strong>첫 글을 남겨 보세요.</div>');

  root.querySelectorAll('[data-grade]').forEach((b) => b.addEventListener('click', () => { loungeGrade = b.dataset.grade; refresh(); }));
  root.querySelector('#newPost').addEventListener('click', () => openPostForm(loungeGrade));
  const erb = root.querySelector('#editRepsBtn');
  if (erb) erb.addEventListener('click', openRepsEdit);
}

/* 열어 줄 라운지 기본값 — 학번(cohort) 설정 → 학년 매핑 → 대학원 → 기본값 */
function defaultBoard(me) {
  if (me.cohort && COHORT_BOARDS.indexOf(me.cohort) >= 0) return me.cohort;
  if (me.role === 'grad') return '대학원';
  if (me.grade && GRADE_TO_COHORT[me.grade]) return GRADE_TO_COHORT[me.grade];
  return '22학번';
}

function renderClubs(root, subtabs) {
  const s = getState();
  const mine = (s.myClubApps || []);
  const mineRow = mine.length
    ? '<section class="section"><div class="section-head"><h2>내 동아리</h2><span class="more">신청한 동아리 ' + mine.length + '곳</span></div>' +
      '<div class="club-grid">' + mine.map((a) => {
        const c = s.clubs.find((x) => String(x.id) === String(a.clubId));
        if (!c) return '';
        return '<a class="club-mine" href="#/campus/club?id=' + encodeURIComponent(c.id) + '">' +
          '<strong>' + esc(c.name) + '</strong>' +
          '<span>' + clubStatusChip(a.status) + '</span>' +
          '<small>' + (a.status === 'approved' ? '동아리 게시판을 쓸 수 있습니다' : a.status === 'pending' ? '동아리장 확인을 기다리고 있습니다' : '반려된 신청입니다 — 다시 신청할 수 있습니다') + '</small>' +
        '</a>';
      }).join('') + '</div></section>'
    : '';

  root.innerHTML = subtabs +
    '<div class="page-head"><div><h1>동아리</h1><p>동아리마다 전용 공간에서 소개·공지·게시판을 보고, 가입 신청과 승인 결과를 확인합니다.</p></div></div>' +
    mineRow +
    '<div class="club-grid">' + s.clubs.map((c) => clubCard(c, myClubApp(c.id))).join('') + '</div>' +
    '<p class="small-note" style="margin-top:16px">가입 신청은 동아리장이 확인합니다. 승인·반려 결과는 이 화면과 <b>내 동아리</b>에 그대로 남습니다. 동아리 연락처·모집 일정 문의는 학과사무실(202호, 051-890-3305)로 연락하세요.</p>';
}

/* 신청 상태 배지 — 화면 전체에서 같은 말을 쓰도록 모았습니다. */
export function clubStatusChip(status) {
  if (status === 'approved') return '<span class="badge green">승인됨</span>';
  if (status === 'rejected') return '<span class="badge red">반려</span>';
  if (status === 'pending' || status === 'received') return '<span class="badge ochre">대기중</span>';
  return '<span class="badge gray">신청 전</span>';
}

/* 동아리 전용 공간 — 소개·활동 안내 · 공지 · 게시판 · 신청 현황을 한 화면에 모읍니다. */
function renderClubSpace(root, subtabs, clubId) {
  const s = getState();
  const c = s.clubs.find((x) => String(x.id) === String(clubId));
  if (!c) {
    root.innerHTML = subtabs + '<div class="empty" style="margin-top:20px"><strong>동아리를 찾을 수 없습니다</strong>목록에서 다시 선택해 주세요.</div>';
    return;
  }
  const app = myClubApp(c.id);
  const member = isClubMember(c.id);
  const leader = isClubLeader(c) || isAdmin();
  const stats = clubStats(c.id);
  const all = s.posts.filter((p) => String(p.grade) === '동아리:' + String(c.id));
  const byNew = (a, b) => String(b.createdAt).localeCompare(String(a.createdAt));
  const notices = all.filter((p) => p.kind === 'notice').sort(byNew);
  const board = all.filter((p) => p.kind !== 'notice').sort(byNew);
  const apps = (s.clubApps || []).filter((a) => String(a.clubId) === String(c.id));
  const pendings = apps.filter((a) => a.status === 'pending' || a.status === 'received');
  const done = apps.filter((a) => a.status === 'approved' || a.status === 'rejected');
  const canSeeBoard = member || leader;

  const statusBox = app
    ? '<div class="myapp ' + (app.status === 'approved' ? 'approved' : app.status === 'rejected' ? 'rejected' : 'pending') + '">' +
        '<div class="myapp-top">' + clubStatusChip(app.status) + '<b>' + esc(c.name) + ' 가입 신청</b><span>' + fmtDate(app.createdAt, true) + '</span></div>' +
        (app.motivation ? '<p class="myapp-mot">“' + esc(app.motivation) + '”</p>' : '') +
        '<p class="small-note" style="margin:0">' +
          (app.status === 'approved' ? '동아리원으로 승인되었습니다. 아래 동아리 게시판과 공지를 자유롭게 쓸 수 있습니다.' :
           app.status === 'rejected' ? '이번 신청은 반려되었습니다.' + (app.memo ? ' 사유: ' + esc(app.memo) : '') + ' 다음 모집에서 다시 신청할 수 있습니다.' :
           '동아리장이 확인하면 이 화면에 바로 표시됩니다.') + '</p>' +
      '</div>'
    : '<div class="myapp">' +
        '<div class="myapp-top"><b>아직 가입하지 않았습니다</b></div>' +
        '<p class="small-note" style="margin:0">' + (c.recruiting ? '지원 동기를 적어 신청하면 동아리장이 확인합니다.' : '이번 학기 모집은 마감되었습니다. 다음 모집 공지를 기다려 주세요.') + '</p>' +
        (c.recruiting ? '<div style="margin-top:10px"><button class="btn primary sm" data-apply-club="' + esc(c.id) + '">가입 신청</button></div>' : '') +
      '</div>';

  const facts = [
    c.activity ? '<li><b>활동</b>' + esc(c.activity) + '</li>' : '',
    c.meet ? '<li><b>모임</b>' + esc(c.meet) + '</li>' : '',
    c.leaderName ? '<li><b>동아리장</b>' + esc(c.leaderName) + '</li>' : '',
    c.contact ? '<li><b>문의</b>' + esc(c.contact) + '</li>' : '',
  ].join('');

  root.innerHTML = subtabs +
    '<a class="club-back" href="#/campus/clubs">' + icon('left') + '동아리 목록</a>' +
    '<div class="club-hero">' +
      '<div class="club-hero-top"><span class="badge gray">' + esc(c.category) + '</span>' +
        (c.recruiting ? '<span class="badge green">모집 중</span>' : '<span class="badge gray">모집 마감</span>') +
        (member ? '<span class="badge green">동아리원</span>' : '') +
        (leader ? '<span class="badge line">동아리장 권한</span>' : '') + '</div>' +
      '<h1>' + esc(c.name) + '</h1>' +
      '<p>' + esc(c.description) + '</p>' +
      '<div class="club-stats">' +
        '<div class="club-stat"><b>' + stats.members + '</b><span>현재 부원</span></div>' +
        '<div class="club-stat"><b>' + stats.pending + '</b><span>신청 대기</span></div>' +
        '<div class="club-stat"><b>' + notices.length + '</b><span>공지</span></div>' +
      '</div>' +
    '</div>' +
    statusBox +
    '<section class="section"><div class="section-head"><h2>소개·활동 안내</h2></div>' +
      '<div class="card pad"><p class="club-intro">' + esc(c.intro || c.description) + '</p>' +
      (facts ? '<ul class="club-facts">' + facts + '</ul>' : '') + '</div></section>' +
    '<section class="section"><div class="section-head"><h2>공지</h2>' +
      (leader ? '<button class="btn sm" id="newNotice">' + icon('plus') + '공지 작성</button>' : '<span class="more">누구나 볼 수 있습니다</span>') + '</div>' +
      (notices.length ? '<div class="rows">' + notices.map(postRow).join('') + '</div>'
        : '<div class="empty" style="padding:22px"><strong>아직 공지가 없습니다</strong>' + (leader ? '공지 작성으로 첫 소식을 남겨 보세요.' : '동아리장이 공지를 올리면 여기에 보입니다.') + '</div>') +
    '</section>' +
    '<section class="section"><div class="section-head"><h2>동아리 게시판</h2>' +
      (member ? '<button class="btn sm" id="newClubPost">' + icon('plus') + '글쓰기</button>' : '<span class="more">동아리원 전용</span>') + '</div>' +
      (canSeeBoard
        ? (board.length ? '<div class="rows">' + board.map(postRow).join('') + '</div>'
            : '<div class="empty" style="padding:22px"><strong>게시판이 조용합니다</strong>첫 글을 남겨 보세요.</div>')
        : '<div class="club-locked">' + icon('lock') + '<div><strong>동아리원만 볼 수 있는 게시판입니다</strong><p>가입이 승인되면 이 자리에 게시판이 열리고, 글과 댓글을 남길 수 있습니다.</p></div></div>') +
    '</section>' +
    (leader
      ? '<section class="section"><div class="section-head"><h2>가입 신청 관리</h2><span class="more">대기 ' + pendings.length + '건 · 처리 ' + done.length + '건</span></div>' +
        (pendings.length
          ? '<div class="rows">' + pendings.map((a) =>
              '<div class="app-row"><span class="app-main"><strong>' + esc(a.name) + (a.grade ? ' · ' + esc(a.grade) : '') + '</strong>' +
              '<span>' + (a.email ? esc(a.email) : '이메일 없음') + (a.studentId ? ' · ' + esc(a.studentId) : '') + ' · ' + fmtDate(a.createdAt) + '</span>' +
              '<p>' + esc(a.motivation) + '</p></span>' +
              '<span style="display:flex;gap:6px;flex:none">' +
              '<button class="btn sm primary" data-app-ok="' + esc(a.id) + '">승인</button>' +
              '<button class="btn sm danger" data-app-no="' + esc(a.id) + '">반려</button></span></div>').join('') + '</div>'
          : '<p class="small-note" style="margin:-4px 0 10px">대기 중인 신청이 없습니다.</p>') +
        (done.length
          ? '<details class="gl-prompt" style="margin-top:12px"><summary>' + icon('down') + '처리한 신청 보기<span class="gl-count">' + done.length + '건</span></summary>' +
            '<div class="gl-prompt-body">' + done.map((a) => '<div class="app-row done"><span class="app-main"><strong>' + esc(a.name) + '</strong><span>' + fmtDate(a.createdAt) + (a.memo ? ' · ' + esc(a.memo) : '') + '</span></span>' + clubStatusChip(a.status) + '</div>').join('') + '</div></details>'
          : '') +
      '</section>'
      : '') +
    '<p class="small-note" style="margin-top:16px">동아리 공간의 글은 동아리원에게만 보입니다. 환자 정보·미공개 연구 데이터·개인 연락처는 올리지 않습니다.</p>';

  const nn = root.querySelector('#newNotice');
  if (nn) nn.addEventListener('click', () => openClubPostForm(c.id, 'notice'));
  const np = root.querySelector('#newClubPost');
  if (np) np.addEventListener('click', () => openClubPostForm(c.id, 'post'));
  root.querySelectorAll('[data-app-ok]').forEach((b) => b.addEventListener('click', () => decideApp(b.dataset.appOk, 'approved')));
  root.querySelectorAll('[data-app-no]').forEach((b) => b.addEventListener('click', () => decideApp(b.dataset.appNo, 'rejected')));
}

async function decideApp(id, status) {
  try {
    await act('club.decide', { id, status, email: myEmail(), pin: '' });
    toast(status === 'approved' ? '신청을 승인했습니다' : '신청을 반려했습니다');
    refresh();
  } catch (e) { toast(e.message); }
}

/* 동아리 공지·게시글 쓰기 */
export function openClubPostForm(clubId, kind) {
  const s = getState();
  const c = s.clubs.find((x) => String(x.id) === String(clubId));
  if (!c) return;
  const me = getMe();
  const isNotice = kind === 'notice';
  const body =
    '<form class="form" id="cpForm">' +
      '<div class="field"><label for="cpTitle">' + (isNotice ? '공지 제목' : '글 제목') + '</label><input class="input" id="cpTitle" maxlength="80" required placeholder="' + (isNotice ? '예: 12월 답사 일정 안내' : '예: 이번 주 연습 후기 공유') + '" /></div>' +
      '<div class="field"><label for="cpBody">내용</label><textarea class="input" id="cpBody" rows="6" required placeholder="동아리원에게 전할 내용을 적어 주세요."></textarea></div>' +
      '<div class="field"><label for="cpAuthor">이름</label><input class="input" id="cpAuthor" value="' + attr(me.name || '') + '" placeholder="표시될 이름" /></div>' +
      '<p class="small-note">' + (isNotice ? '공지는 동아리 밖에서도 보입니다. 개인 연락처·환자 정보는 쓰지 않습니다.' : '게시글은 승인된 동아리원에게만 보입니다.') + '</p>' +
      '<div class="form-foot"><button type="button" class="btn" data-close>취소</button><button class="btn primary">' + (isNotice ? '공지 올리기' : '글 올리기') + '</button></div>' +
    '</form>';
  const sheet = openSheet({ title: (isNotice ? '공지 작성' : '동아리 글쓰기'), sub: c.name, body });
  sheet.querySelector('#cpForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = sheet.querySelector('#cpTitle').value.trim();
    const text = sheet.querySelector('#cpBody').value.trim();
    if (!title || !text) return toast('제목과 내용을 채워 주세요');
    const btn = sheet.querySelector('button.primary');
    btn.disabled = true;
    try {
      await act('club.post.create', {
        clubId: c.id, kind: isNotice ? 'notice' : 'post', title, body: text,
        author: sheet.querySelector('#cpAuthor').value.trim() || '동아리원', email: myEmail(),
      });
      closeSheet(); toast(isNotice ? '공지를 올렸습니다' : '글을 올렸습니다'); refresh();
    } catch (err) { btn.disabled = false; toast(err.message); }
  });
}

export function openMaterial(id) {
  const m = getState().materials.find((x) => x.id === id);
  if (!m) return;
  const isGoogle = isGoogleServiceUrl(m.url);
  const note = isGoogle ? googleAccountNote() : null;
  const body =
    '<div class="gd-head"><div class="gd-ico" aria-hidden="true">' + (m.type === 'NotebookLM' ? '📓' : m.type === '강의안' ? '📑' : '📎') + '</div>' +
      '<div><h2>' + esc(m.title) + '</h2><p>' + esc(m.room) + ' · ' + esc(m.author) + '</p></div></div>' +
    '<div class="gd-meta"><span class="badge line">' + esc(m.type) + '</span><span class="badge gray">' + fmtDate(m.createdAt) + '</span></div>' +
    '<p class="desc">' + esc(m.note || '설명이 없습니다.') + '</p>' +
    (m.url ? '<div class="gd-actions"><a class="btn primary" href="' + attr(googleServiceUrl(m.url)) + '" target="_blank" rel="noopener">' + icon('external') + '자료 열기</a></div>' : '') +
    (note ? '<p class="gl-acct ' + note.tone + '" style="margin-top:10px">' + icon('google') + '<span>' + note.html + '</span></p>' : '') +
    '<p class="small-note" style="margin-top:16px">이 자료는 해당 교실이 공개한 것입니다. 외부 공유 전에 교실에 확인하세요.</p>';
  const sheet = openSheet({ title: '자료 상세', sub: m.room, body });
  if (!m.url) {
    const b = sheet.querySelector('.gd-actions');
    if (b) b.remove();
  }
}

export function openMaterialForm() {
  const me = getMe();
  const s = getState();
  const rooms = Array.from(new Set(s.materials.map((m) => m.room)));
  const body =
    '<form class="form" id="matForm">' +
      '<div class="field"><label for="mTitle">자료 제목</label><input class="input" id="mTitle" maxlength="80" required placeholder="예: 6주차 화병 강의 슬라이드" /></div>' +
      '<div class="grid-2">' +
        '<div class="field"><label for="mRoom">교실</label><select class="input" id="mRoom">' + rooms.map((r) => '<option>' + esc(r) + '</option>').join('') + '<option value="직접입력">직접 입력</option></select></div>' +
        '<div class="field"><label for="mType">종류</label><select class="input" id="mType"><option>강의안</option><option>참고자료</option><option>NotebookLM</option><option>Gem</option></select></div>' +
      '</div>' +
      '<div class="field" id="customRoomWrap" style="display:none"><label for="mRoomCustom">교실명</label><input class="input" id="mRoomCustom" placeholder="예: 한방부인과" /></div>' +
      '<div class="field"><label for="mNote">설명 <span class="hint">무엇이 들어 있는지, 어떻게 쓰면 좋은지</span></label><textarea class="input" id="mNote" rows="4"></textarea></div>' +
      '<div class="field"><label for="mUrl">자료 링크 <span class="hint">선택 · 공개 가능한 링크만</span></label><input class="input" id="mUrl" type="url" placeholder="https://" /></div>' +
      '<div class="field"><label for="mAuthor">올린 사람 / 교실</label><input class="input" id="mAuthor" value="' + attr(me.name || '') + '" placeholder="예: 한방내과 교실" /></div>' +
      '<label class="check"><input type="checkbox" id="mAgree" /> 환자 정보·미공개 연구 데이터·저작권 제한 자료가 아님을 확인합니다.</label>' +
      '<div class="form-foot"><button type="button" class="btn" data-close>취소</button><button class="btn primary">올리기</button></div>' +
    '</form>';
  const sheet = openSheet({ title: '교실 자료 올리기', sub: '공개 가능한 자료만 등록됩니다', body });
  const sel = sheet.querySelector('#mRoom');
  sel.addEventListener('change', () => {
    sheet.querySelector('#customRoomWrap').style.display = sel.value === '직접입력' ? 'grid' : 'none';
  });
  sheet.querySelector('#matForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const room = sel.value === '직접입력' ? sheet.querySelector('#mRoomCustom').value.trim() : sel.value;
    const title = sheet.querySelector('#mTitle').value.trim();
    if (!room || !title) return toast('교실과 제목을 채워 주세요');
    if (!sheet.querySelector('#mAgree').checked) return toast('자료 공개 확인이 필요합니다');
    const btn = sheet.querySelector('button.primary');
    btn.disabled = true;
    try {
      await act('material.create', {
        room, title,
        type: sheet.querySelector('#mType').value,
        note: sheet.querySelector('#mNote').value.trim(),
        url: sheet.querySelector('#mUrl').value.trim(),
        author: sheet.querySelector('#mAuthor').value.trim() || '교실',
      });
      closeSheet(); toast('자료를 올렸습니다'); M.room = '전체'; refresh();
    } catch (err) { btn.disabled = false; toast(err.message); }
  });
}

/* ── 학생 자료 요청 렌더·폼·처리 ─────────────────────────────────────── */

function renderMatRequests(requests, room, admin) {
  const title = room && room !== '전체' ? esc(room) + ' 자료 요청' : '교실별 자료 요청';
  const rows = requests.map((r) => {
    const done = r.status === 'done';
    return '<div class="mat-req-row' + (done ? ' done' : '') + '">' +
      '<div class="mat-req-main">' +
        (done ? '<span class="badge green">완료</span>' : '<span class="badge ochre">요청 중</span>') + ' ' +
        '<strong>' + esc(r.title) + '</strong>' +
        (r.body ? '<p>' + esc(r.body) + '</p>' : '') +
        (r.adminNote ? '<p class="mat-req-note">' + icon('check') + ' ' + esc(r.adminNote) + '</p>' : '') +
        '<span class="post-meta"><span class="badge line">' + esc(r.room) + '</span><span>' + esc(r.author) + '</span><span>·</span><span>' + fmtRel(r.createdAt) + '</span></span>' +
      '</div>' +
      (admin && !done ? '<button class="btn sm primary" data-resolve-req="' + esc(r.id) + '">완료 처리</button>' : '') +
    '</div>';
  }).join('');

  return '<section class="section" style="margin-top:20px">' +
    '<div class="section-head"><h2>🙋 학생 자료 요청</h2>' +
      '<button class="btn sm" id="newMatReq">' + icon('plus') + '요청 작성</button>' +
    '</div>' +
    (requests.length
      ? '<div class="rows">' + rows + '</div>'
      : '<div class="empty" style="padding:18px"><strong>요청이 없습니다</strong>' +
          (room && room !== '전체' ? esc(room) + ' 교실에 ' : '') + '필요한 강의·실습 자료를 요청해 보세요.</div>') +
    '<p class="small-note" style="margin-top:8px">교원·조교가 자료를 등록하면 위 자료실에 올라옵니다. 요청은 이 브라우저에 저장됩니다.</p>' +
  '</section>';
}

function openMatRequestForm(room) {
  const me = getMe();
  const s = getState();
  const rooms = Array.from(new Set(DEFAULT_CLASSROOMS.concat(s.materials.map((m) => m.room))));
  const body =
    '<form class="form" id="matReqForm">' +
      '<div class="field"><label for="mrRoom">교실</label>' +
        '<select class="input" id="mrRoom">' +
          rooms.map((r) => '<option' + (r === room && room !== '전체' ? ' selected' : '') + '>' + esc(r) + '</option>').join('') +
        '</select>' +
      '</div>' +
      '<div class="field"><label for="mrTitle">요청 자료 제목 / 주제</label>' +
        '<input class="input" id="mrTitle" maxlength="80" required placeholder="예: 7주차 화병 처방 슬라이드 올려 주세요" /></div>' +
      '<div class="field"><label for="mrBody">추가 설명 <span class="hint">선택</span></label>' +
        '<textarea class="input" id="mrBody" rows="3" placeholder="강의 날짜, 파일 형식 등 구체적인 내용"></textarea></div>' +
      '<div class="field"><label for="mrAuthor">이름 / 학번</label>' +
        '<input class="input" id="mrAuthor" value="' + attr(me.name || '') + '" placeholder="표시될 이름" /></div>' +
      '<div class="form-foot"><button type="button" class="btn" data-close>취소</button><button class="btn primary">요청 등록</button></div>' +
    '</form>';
  const sheet = openSheet({ title: '자료 요청 작성', sub: '교원·조교에게 전달됩니다', body });
  sheet.querySelector('#matReqForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = sheet.querySelector('#mrTitle').value.trim();
    const selectedRoom = sheet.querySelector('#mrRoom').value;
    if (!title || !selectedRoom) return toast('교실과 제목을 채워 주세요');
    const btn = sheet.querySelector('button.primary');
    btn.disabled = true;
    try {
      await act('material.request.create', {
        room: selectedRoom,
        title,
        body: sheet.querySelector('#mrBody').value.trim(),
        author: sheet.querySelector('#mrAuthor').value.trim() || '학생',
      });
      closeSheet(); toast('요청을 등록했습니다'); refresh();
    } catch (err) { btn.disabled = false; toast(err.message); }
  });
}

async function resolveMatRequest(id) {
  const note = prompt('완료 메모를 입력하세요 (선택)');
  if (note === null) return; // 취소
  try {
    await act('material.request.resolve', { id, status: 'done', adminNote: note || '' });
    toast('자료 요청을 완료 처리했습니다'); refresh();
  } catch (e) { toast(e.message); }
}

export function openPost(id) {
  const p = getState().posts.find((x) => x.id === id);
  if (!p) return;
  const me = getMe();
  const comments = (p.comments || []).map((c) =>
    '<div class="comment"><span class="avatar-mini">' + initials(c.author) + '</span><div><b>' + esc(c.author) + '</b><p>' + esc(c.body) + '</p>' +
    '<span class="post-meta">' + fmtRel(c.createdAt) + '</span></div></div>').join('');

  const body =
    '<div class="post-meta" style="margin-bottom:10px"><span class="badge line">' + esc(p.grade) + '</span><span>' + esc(p.author) + '</span><span>·</span><span>' + fmtRel(p.createdAt) + '</span></div>' +
    '<p class="post-detail">' + esc(p.body) + '</p>' +
    '<hr class="rule" />' +
    '<h4 class="sec" style="margin-top:0">댓글 ' + (p.comments || []).length + '</h4>' +
    (comments || '<p class="small-note">첫 댓글을 남겨 보세요.</p>') +
    '<form class="form" id="cForm" style="margin-top:12px">' +
      '<div class="grid-2"><div class="field"><label for="cName">이름</label><input class="input" id="cName" value="' + attr(me.name || '') + '" placeholder="표시될 이름" /></div>' +
      '<div class="field"><label for="cBody">댓글</label><input class="input" id="cBody" placeholder="짧게 남겨 주세요" /></div></div>' +
      '<div class="form-foot"><button class="btn primary sm">댓글 등록</button></div>' +
    '</form>';
  const sheet = openSheet({ title: p.title, sub: placeLabel(p) + (String(p.grade).indexOf('동아리:') === 0 ? ' 게시판' : ' 라운지'), body });
  sheet.querySelector('#cForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const bodyTxt = sheet.querySelector('#cBody').value.trim();
    const name = sheet.querySelector('#cName').value.trim() || '익명';
    if (!bodyTxt) return;
    const btn = sheet.querySelector('button.primary');
    btn.disabled = true;
    try {
      await act('comment.create', { postId: p.id, body: bodyTxt, author: name });
      closeSheet(); toast('댓글을 남겼습니다');
      refresh();
      setTimeout(() => openPost(p.id), 60);
    } catch (err) { btn.disabled = false; toast(err.message); }
  });
}

export function openPostForm(grade) {
  const me = getMe();
  const body =
    '<form class="form" id="postForm">' +
      '<div class="field"><label for="pGrade">라운지</label><select class="input" id="pGrade">' + COHORT_BOARDS.map((g) => '<option' + (g === grade ? ' selected' : '') + '>' + esc(g) + '</option>').join('') + '</select></div>' +
      '<div class="field"><label for="pTitle">제목</label><input class="input" id="pTitle" maxlength="80" required placeholder="예: 기말 범위 정리해서 공유해요" /></div>' +
      '<div class="field"><label for="pBody">내용</label><textarea class="input" id="pBody" rows="6" required placeholder="질문, 모집, 정보 공유 모두 좋습니다."></textarea></div>' +
      '<div class="field"><label for="pAuthor">이름</label><input class="input" id="pAuthor" value="' + attr(me.name || '') + '" placeholder="표시될 이름" /></div>' +
      '<div class="form-foot"><button type="button" class="btn" data-close>취소</button><button class="btn primary">올리기</button></div>' +
    '</form>';
  const sheet = openSheet({ title: '라운지 글쓰기', sub: '선택한 라운지에만 보입니다', body });
  sheet.querySelector('#postForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = sheet.querySelector('#pTitle').value.trim();
    const bodyTxt = sheet.querySelector('#pBody').value.trim();
    if (!title || !bodyTxt) return toast('제목과 내용을 채워 주세요');
    const btn = sheet.querySelector('button.primary');
    btn.disabled = true;
    try {
      await act('post.create', {
        grade: sheet.querySelector('#pGrade').value,
        title, body: bodyTxt,
        author: sheet.querySelector('#pAuthor').value.trim() || '익명',
      });
      closeSheet(); toast('글을 올렸습니다'); loungeGrade = sheet.querySelector('#pGrade').value; refresh();
    } catch (err) { btn.disabled = false; toast(err.message); }
  });
}

/* ── 과대 지정 편집 폼 (조교 PIN 필요) ───────────────────────────────── */
function openRepsEdit() {
  const d = getRepsData();
  const season = d.current || '2026-2학기';
  const reps = getReps(season);
  const studentCohorts = COHORT_BOARDS.filter((c) => c !== '대학원');

  const cohortFields = studentCohorts.map((c) => {
    const grade = COHORT_TO_GRADE[c] || '';
    const rep = reps[c] || { name: '', email: '' };
    return '<div class="field"><label>' + esc(c) + (grade ? ' <span class="hint">· ' + esc(grade) + '</span>' : '') + '</label>' +
      '<div class="grid-2">' +
        '<input class="input" data-rep-name="' + esc(c) + '" value="' + attr(rep.name || '') + '" placeholder="과대 이름" />' +
        '<input class="input" data-rep-email="' + esc(c) + '" value="' + attr(rep.email || '') + '" placeholder="학번@g.deu.ac.kr" />' +
      '</div></div>';
  }).join('');

  const knownSeasons = Object.keys(d.seasons || {});
  if (!knownSeasons.includes(season)) knownSeasons.push(season);
  const presets = ['2026-2학기', '2027-1학기', '2027-2학기'];
  presets.forEach((p) => { if (!knownSeasons.includes(p)) knownSeasons.push(p); });
  const seasonOpts = [...new Set(knownSeasons)]
    .map((s) => '<option' + (s === season ? ' selected' : '') + '>' + esc(s) + '</option>')
    .join('');

  const body =
    '<form class="form" id="repsForm">' +
      '<div class="grid-2">' +
        '<div class="field"><label for="rSeason">현재 학기</label>' +
          '<select class="input" id="rSeason">' + seasonOpts + '</select></div>' +
        '<div class="field"><label for="rSeasonNew">새 학기 추가 <span class="hint">선택</span></label>' +
          '<input class="input" id="rSeasonNew" placeholder="예: 2027-1학기" /></div>' +
      '</div>' +
      '<p class="small-note" style="margin:-8px 0 10px">「현재 학기」를 바꾸면 해당 학기 과대 정보를 불러옵니다. 「새 학기 추가」를 채우면 그 학기로 저장됩니다.</p>' +
      '<hr class="rule" />' +
      cohortFields +
      '<div class="form-foot"><button type="button" class="btn" data-close>취소</button><button class="btn primary">저장</button></div>' +
    '</form>';

  const sheet = openSheet({ title: '학기별 과대 지정', sub: season + ' · 조교 모드', body, wide: true });

  const seasonSel = sheet.querySelector('#rSeason');
  const loadSeason = (sel) => {
    const r = getReps(sel);
    sheet.querySelectorAll('[data-rep-name]').forEach((el) => {
      el.value = (r[el.dataset.repName] || {}).name || '';
    });
    sheet.querySelectorAll('[data-rep-email]').forEach((el) => {
      el.value = (r[el.dataset.repEmail] || {}).email || '';
    });
  };
  seasonSel.addEventListener('change', () => loadSeason(seasonSel.value));

  sheet.querySelector('#repsForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const newSeason = sheet.querySelector('#rSeasonNew').value.trim();
    const targetSeason = newSeason || seasonSel.value;
    studentCohorts.forEach((c) => {
      const nameEl = sheet.querySelector('[data-rep-name="' + c + '"]');
      const emailEl = sheet.querySelector('[data-rep-email="' + c + '"]');
      setRep(targetSeason, c, {
        name: nameEl ? nameEl.value.trim() : '',
        email: emailEl ? emailEl.value.trim() : '',
      });
    });
    setCurrentSeason(targetSeason);
    closeSheet();
    toast('과대 정보를 저장했습니다 (' + targetSeason + ')');
    refresh();
  });
}

export function openClubApply(id) {
  const s = getState();
  const c = s.clubs.find((x) => String(x.id) === String(id));
  if (!c) return;
  const me = getMe();
  const mine = myClubApp(c.id);
  if (mine && mine.status === 'pending') { toast('이미 신청했습니다. 동아리장 확인을 기다리고 있습니다'); return; }
  if (mine && mine.status === 'approved') { toast('이미 동아리원으로 승인되었습니다'); return; }
  // 학년·학번은 학부생·대학원생에게만 묻습니다(교원·운영·조교에게는 학생 전용 칸을 숨김).
  const grades = gradesFor(me.role);
  const studentFields =
    '<div class="field"><label for="aGrade">' + esc(gradeLabelFor(me.role)) + '</label><select class="input" id="aGrade">' +
      grades.map((g) => '<option' + (g === me.grade ? ' selected' : '') + '>' + esc(g) + '</option>').join('') + '</select></div>';
  const body =
    '<p class="desc">' + esc(c.description) + '</p>' +
    '<p class="small-note" style="margin:8px 0 14px">' + esc(c.contact || '') + '</p>' +
    (mine && mine.status === 'rejected' ? '<div class="alert warn"><span>' + icon('info') + '</span><div><strong>지난 신청이 반려되었습니다</strong>다시 신청할 수 있습니다.' + (mine.memo ? ' 사유: ' + esc(mine.memo) : '') + '</div></div>' : '') +
    '<form class="form" id="appForm">' +
      '<div class="grid-2"' + (grades.length ? '' : ' style="grid-template-columns:1fr"') + '>' +
        '<div class="field"><label for="aName">이름</label><input class="input" id="aName" value="' + attr(me.name || '') + '" required /></div>' +
        (grades.length ? studentFields : '') +
      '</div>' +
      (grades.length ? '<div class="field"><label for="aSid">학번 <span class="hint">선택</span></label><input class="input" id="aSid" placeholder="동아리에서 확인용으로만 씁니다" /></div>' : '') +
      '<div class="field"><label for="aMot">' + (grades.length ? '지원 동기' : '참여 목적') + '</label><textarea class="input" id="aMot" rows="3" required placeholder="간단히 적어 주세요"></textarea></div>' +
      (grades.length ? '' : '<p class="small-note">교원·운영·조교는 학년·학번 없이 신청합니다. 동아리에서 확인이 필요하면 학과사무실로 연락드립니다.</p>') +
      '<p class="small-note">신청은 <b>' + esc(myEmail() || '이 브라우저') + '</b> 기준으로 남고, 승인 결과는 동아리 공간에서 확인할 수 있습니다.</p>' +
      '<div class="form-foot"><button type="button" class="btn" data-close>취소</button><button class="btn primary">신청하기</button></div>' +
    '</form>';
  const sheet = openSheet({ title: c.name + ' 가입 신청', sub: c.category, body });
  sheet.querySelector('#appForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = sheet.querySelector('button.primary');
    btn.disabled = true;
    const gradeSel = sheet.querySelector('#aGrade');
    const sidEl = sheet.querySelector('#aSid');
    try {
      await act('club.apply', {
        clubId: c.id,
        name: sheet.querySelector('#aName').value.trim(),
        grade: gradeSel ? gradeSel.value : '',
        studentId: sidEl ? sidEl.value.trim() : '',
        motivation: sheet.querySelector('#aMot').value.trim(),
        email: myEmail(),
      });
      closeSheet(); toast('가입 신청을 접수했습니다. 동아리장이 확인하면 상태가 바뀝니다');
      location.hash = '#/campus/club?id=' + encodeURIComponent(c.id);
      refresh();
    } catch (err) { btn.disabled = false; toast(err.message); }
  });
}
