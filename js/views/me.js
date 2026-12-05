import { getMe, setMe, getMode, getState, resetLocal, isAdmin, setPin, getMyGemIds } from '../store.js';
import { esc, attr, icon, toast, openSheet, closeSheet, refresh, profileChips, gradesFor, gradeLabelFor, defaultGrade, fmtDate } from '../ui.js';
import { ROLES, COHORT_BOARDS, GRADE_TO_COHORT } from '../seed.js';
import { getUser, signOut, authConfigured, renderSignInButton, authBadge, initAuth } from '../auth.js';
import { GOOGLE_CLIENT_ID } from '../config.js';
import { openAdminStats } from './admin-stats.js';

export function openMe() {
  const me = getMe();
  const s = getState();
  const live = getMode() === 'live';
  const myGemIds = getMyGemIds();
  const myGems = s.gems.filter((g) => myGemIds.indexOf(g.id) >= 0);
  const sortedByScore = s.gems.slice().sort((a, b) => ((b.runs || 0) + (b.likes || 0) * 2) - ((a.runs || 0) + (a.likes || 0) * 2));
  const hasGrades = gradesFor(me.role).length > 0;
  const studentCohorts = COHORT_BOARDS.filter((c) => c !== '대학원');
  const defaultCohort = (me.cohort && studentCohorts.indexOf(me.cohort) >= 0)
    ? me.cohort
    : (GRADE_TO_COHORT[me.grade] || '22학번');
  const body =
    '<form class="form" id="meForm">' +
      '<div class="gd-meta" id="meProfile" style="margin-bottom:12px">' + profileChips(me) + '</div>' +
      '<div class="field"><label for="meName">이름 <span class="hint">예약·글에 표시됩니다</span></label>' +
        '<input class="input" id="meName" value="' + attr(me.name) + '" placeholder="예: 홍길동" /></div>' +
      '<div class="grid-2" id="meRoleRow"' + (hasGrades ? '' : ' style="grid-template-columns:1fr"') + '>' +
        '<div class="field"><label for="meRole">구분</label><select class="input" id="meRole">' +
          ROLES.map((r) => '<option value="' + r.value + '"' + (me.role === r.value ? ' selected' : '') + '>' + esc(r.label) + '</option>').join('') +
        '</select><p class="small-note" id="meRoleHint" style="margin:6px 0 0">' + esc(roleHint(me.role)) + '</p></div>' +
        '<div class="field" id="meGradeField"' + (hasGrades ? '' : ' style="display:none"') + '>' +
          '<label for="meGrade" id="meGradeLabel">' + esc(gradeLabelFor(me.role)) + '</label><select class="input" id="meGrade">' +
          gradeOptions(me.role, me.grade) + '</select></div>' +
      '</div>' +
      '<div class="field" id="meCohortField"' + (me.role === 'student' ? '' : ' style="display:none"') + '>' +
        '<label for="meCohort">학번(입학년도) <span class="hint">동기 라운지에 쓰입니다</span></label>' +
        '<select class="input" id="meCohort">' +
          studentCohorts.map((c) => '<option' + (c === defaultCohort ? ' selected' : '') + '>' + esc(c) + '</option>').join('') +
        '</select>' +
        '<p class="small-note" style="margin:4px 0 0">내 학번 라운지를 기본으로 엽니다. 진급해도 학번은 바뀌지 않습니다.</p>' +
      '</div>' +
      '<div class="form-foot"><button class="btn primary">저장</button></div>' +
    '</form>' +

    accountBlock() +

    myGemsSection(myGems, sortedByScore) +

    '<h4 class="sec">연결 상태</h4>' +
    '<div class="kv"><span>데이터</span><b>' + (live ? 'Google Sheets 연동' : '이 브라우저에만 저장') + '</b></div>' +
    '<div class="kv"><span>마지막 동기화</span><b>' + (s.meta && s.meta.updatedAt ? new Date(s.meta.updatedAt).toLocaleString('ko-KR') : '-') + '</b></div>' +
    '<div class="kv"><span>조교 모드</span><b>' + (isAdmin() ? '켜짐' : '꺼짐') + '</b></div>' +
    (live ? '' : '<div class="alert warn" style="margin-top:12px"><span>' + icon('info') + '</span><div>지금은 <b>체험 모드</b>입니다. 등록한 Gem·예약은 이 기기에만 남고 다른 사람에게 보이지 않습니다.</div></div>') +

    '<h4 class="sec">데이터</h4>' +
    '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
      '<button class="btn sm" id="expBtn">' + icon('download') + 'JSON 내보내기</button>' +
      '<button class="btn sm" id="resetBtn">' + icon('refresh') + '체험 데이터 초기화</button>' +
      (isAdmin() ? '<button class="btn sm" id="pinOut">조교 모드 끄기</button>' : '') +
    '</div>' +

    (isAdmin() ?
      '<h4 class="sec">📊 이용 통계</h4>' +
      '<p class="desc" style="font-size:13px;margin:0 0 10px">Gem 실행·좋아요·카테고리·신분별 현황과 CSV 다운로드를 확인합니다.</p>' +
      '<button class="btn primary" id="statsBtn">통계 대시보드 열기</button>' : '') +

    '<h4 class="sec">이 허브에 대하여</h4>' +
    '<p class="desc" style="font-size:13px">동의대학교 한의과대학 AI 앱스토어입니다. Gem 공유와 랭킹, 교실 자료실, 동기 라운지, 동아리 신청, 호실 예약·조교 승인, 기능 제안을 한 곳에서 다룹니다.<br /><br />' +
    '2단계로 Gem 실행수 집계·QR 공유·학사 정보 탭을 더했고, 학교 계정(@g.deu.ac.kr) 로그인과 홈 화면 설치(PWA)를 켰습니다. 학교 공지·규정 실시간 RAG는 3단계 과제입니다.</p>' +
    '<div class="kv"><span>문의</span><b>학과사무실 051-890-3305</b></div>' +
    '<div class="kv"><span>운영</span><b>동의대 한의과대학 AI 허브</b></div>' +
    '<p class="small-note" style="margin-top:10px">이름·연락처는 예약 승인과 동아리 안내에만 쓰입니다. 체험 모드에서는 서버로 전송되지 않습니다.</p>';

  const sheet = openSheet({ title: '내 정보 · 설정', sub: '이름·구분·연결 상태', body });

  mountAccount(sheet);
  mountRoleForm(sheet);

  sheet.querySelector('#meForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const role = sheet.querySelector('#meRole').value;
    const list = gradesFor(role);
    const gradeSel = sheet.querySelector('#meGrade');
    const grade = list.length && gradeSel ? gradeSel.value : '';
    const cohortSel = sheet.querySelector('#meCohort');
    const prev = getMe();
    setMe({
      name: sheet.querySelector('#meName').value.trim(),
      role,
      grade,
      // 학번: 학부생일 때만 갱신, 아니면 이전 값 보존
      cohort: role === 'student' ? (cohortSel ? cohortSel.value : (prev.cohort || '')) : (prev.cohort || ''),
      // 교원·조교로 바꿔도 학부 학년·대학원 과정을 따로 기억해 두었다가 돌아오면 되살립니다.
      gradeMemo: role === 'student' ? grade : (prev.gradeMemo || ''),
      gradMemo: role === 'grad' ? grade : (prev.gradMemo || ''),
    });
    closeSheet();
    window.dispatchEvent(new Event('deu:role'));
    toast('저장했습니다');
    refresh();
  });

  sheet.querySelector('#expBtn').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(getState(), null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'deu-km-ai-hub-' + new Date().toISOString().slice(0, 10) + '.json';
    a.click();
    URL.revokeObjectURL(a.href);
    toast('내보냈습니다');
  });
  sheet.querySelector('#resetBtn').addEventListener('click', () => {
    if (!confirm('이 브라우저에 저장한 체험 데이터를 처음 상태로 되돌립니다. 계속할까요?')) return;
    resetLocal(); closeSheet(); toast('초기화했습니다'); refresh();
  });
  const po = sheet.querySelector('#pinOut');
  if (po) po.addEventListener('click', () => { setPin(''); closeSheet(); toast('조교 모드를 껐습니다'); refresh(); });

  const sb = sheet.querySelector('#statsBtn');
  if (sb) sb.addEventListener('click', () => { closeSheet(); setTimeout(openAdminStats, 60); });

  sheet.querySelectorAll('[data-open-gem]').forEach((el) => {
    el.addEventListener('click', () => {
      const id = el.dataset.openGem;
      closeSheet();
      location.hash = '#/gems';
      import('../launcher.js').then((m) => setTimeout(() => m.openLauncher(id), 120));
    });
  });
}

function myGemsSection(myGems, sortedByScore) {
  if (!myGems.length) {
    return '<h4 class="sec">✨ 내가 만든 Gem</h4>' +
      '<div class="my-gems-empty">' +
        '<p class="small-note" style="margin:0">아직 등록한 Gem이 없습니다.</p>' +
        '<a class="btn sm" href="#/gems" data-close style="display:inline-flex;margin-top:8px">나도 Gem 등록하기 →</a>' +
      '</div>';
  }
  const cards = myGems.map((g) => {
    const rank = sortedByScore.findIndex((x) => x.id === g.id) + 1;
    return '<button class="my-gem-card" data-open-gem="' + esc(g.id) + '" type="button">' +
      '<span class="my-gem-title">' + esc(g.title) + '</span>' +
      '<span class="my-gem-stats">' +
        icon('play') + '<b>' + esc(g.runs || 0) + '</b> 실행 &nbsp;' +
        icon('heart') + '<b>' + esc(g.likes || 0) + '</b> 좋아요 &nbsp;' +
        '<span class="badge line">전체 ' + rank + '위</span>' +
      '</span>' +
      '<span class="my-gem-meta">' + esc(fmtDate(g.createdAt, true)) + '</span>' +
    '</button>';
  }).join('');
  return '<h4 class="sec">✨ 내가 만든 Gem</h4>' +
    '<div class="my-gems-grid">' + cards + '</div>';
}

/* 구분별 안내 — 학년을 물을지, 어디에 쓰이는지 한 줄로 알려 줍니다. */
function roleHint(role) {
  if (role === 'faculty') return '학년은 묻지 않습니다. 예약 소속은 한의과대학으로 채워집니다.';
  if (role === 'staff') return '학년은 묻지 않습니다. 예약 소속은 학과사무실로 채워집니다.';
  if (role === 'grad') return '석·박사 과정을 고르면 동기 라운지의 「대학원」 게시판으로 들어갑니다.';
  return '학년은 동아리 신청에, 학번은 동기 라운지 기본 탭에 쓰입니다.';
}

function gradeOptions(role, current) {
  const list = gradesFor(role);
  if (!list.length) return '';
  const pick = list.indexOf(current) >= 0 ? current : defaultGrade(role);
  return list.map((g) => '<option' + (g === pick ? ' selected' : '') + '>' + esc(g) + '</option>').join('');
}

/* 구분을 바꾸면 학년·학번 칸을 바로 숨기거나 보여 줍니다(저장 전에도 화면이 어긋나지 않도록). */
function mountRoleForm(sheet) {
  const roleSel = sheet.querySelector('#meRole');
  const gradeField = sheet.querySelector('#meGradeField');
  const gradeSel = sheet.querySelector('#meGrade');
  const cohortField = sheet.querySelector('#meCohortField');
  const cohortSel = sheet.querySelector('#meCohort');
  const roleRow = sheet.querySelector('#meRoleRow');
  const hint = sheet.querySelector('#meRoleHint');
  const label = sheet.querySelector('#meGradeLabel');
  const profile = sheet.querySelector('#meProfile');
  if (!roleSel || !gradeField || !gradeSel) return;

  const me = getMe();
  // 역할을 오갈 때 각 역할에서 마지막으로 고른 값을 기억합니다(학부 학년 / 대학원 과정).
  const picked = { student: me.gradeMemo || '', grad: me.gradMemo || '' };
  if (me.role === 'student' || me.role === 'grad') picked[me.role] = me.grade;
  const sync = () => {
    const role = roleSel.value;
    const list = gradesFor(role);
    const prevRole = gradeField.dataset.role || '';
    if (list.length) {
      if (prevRole && prevRole !== role && gradesFor(prevRole).length) picked[prevRole] = gradeSel.value;
      const cand = picked[role] || '';
      const keep = list.indexOf(cand) >= 0 ? cand : defaultGrade(role);
      picked[role] = keep;
      gradeSel.innerHTML = list.map((g) => '<option' + (g === keep ? ' selected' : '') + '>' + esc(g) + '</option>').join('');
      gradeField.dataset.role = role;
      gradeField.style.display = '';
      roleRow.style.gridTemplateColumns = '';
    } else {
      if (prevRole && prevRole !== role && gradesFor(prevRole).length) picked[prevRole] = gradeSel.value;
      gradeSel.innerHTML = '';
      gradeField.dataset.role = role;
      gradeField.style.display = 'none';
      roleRow.style.gridTemplateColumns = '1fr';
    }
    if (cohortField) cohortField.style.display = role === 'student' ? '' : 'none';
    if (label) label.textContent = gradeLabelFor(role);
    if (hint) hint.textContent = roleHint(role);
    const cohortVal = (role === 'student' && cohortSel) ? cohortSel.value : '';
    if (profile) profile.innerHTML = profileChips({ role, grade: list.length ? gradeSel.value : '', cohort: cohortVal });
  };

  gradeField.dataset.role = me.role;
  roleSel.addEventListener('change', sync);
  gradeSel.addEventListener('change', () => {
    if (gradesFor(roleSel.value).length) picked[roleSel.value] = gradeSel.value;
    const cohortVal = cohortSel ? cohortSel.value : '';
    if (profile) profile.innerHTML = profileChips({ role: roleSel.value, grade: gradeSel.value, cohort: cohortVal });
  });
  if (cohortSel) {
    cohortSel.addEventListener('change', () => {
      if (profile) profile.innerHTML = profileChips({ role: roleSel.value, grade: gradeSel ? gradeSel.value : '', cohort: cohortSel.value });
    });
  }
}

/* ── 학교 계정 로그인 블록 (2단계) ───────────────────────────────────
   클라이언트 ID가 아직 없으면 '준비 중' 상태와 설정 안내를 보여 주고,
   앱의 나머지 기능(기기 토큰 기반 기록)은 그대로 동작합니다. */
function accountBlock() {
  const u = getUser();
  if (u) {
    return '<h4 class="sec">학교 계정</h4>' +
      '<div class="auth-box on">' +
        '<div class="auth-top">' +
          (u.picture ? '<img class="auth-pic" src="' + attr(u.picture) + '" alt="" referrerpolicy="no-referrer" />' : '<span class="auth-pic ph">' + esc((u.name || u.email || '?').slice(0, 1)) + '</span>') +
          '<div class="auth-main"><strong>' + esc(u.name || '이름 없음') + '</strong><span>' + esc(u.email) + '</span></div>' +
          authBadge(u) +
        '</div>' +
        '<div style="display:flex;gap:8px;margin-top:10px">' +
          '<button class="btn sm" id="authOut">로그아웃</button>' +
        '</div>' +
        '<p class="small-note" style="margin-top:8px">로그인은 이름 표시와 게시물의 학교 계정 인증에만 쓰입니다. 글·예약·조교 권한은 지금처럼 기기 토큰과 조교 PIN으로 관리됩니다.</p>' +
      '</div>';
  }
  if (authConfigured()) {
    return '<h4 class="sec">학교 계정</h4>' +
      '<div class="auth-box">' +
        '<p class="auth-lead">@g.deu.ac.kr 계정으로 로그인하면 글·예약에 이름이 자동으로 채워지고 <b>학교 계정 인증</b> 배지가 붙습니다.</p>' +
        '<div id="gsiBtn" class="gsi-wrap"></div>' +
      '</div>';
  }
  return '<h4 class="sec">학교 계정</h4>' +
    '<div class="auth-box">' +
      '<div class="auth-top"><span class="auth-pic ph">' + icon('lock') + '</span>' +
        '<div class="auth-main"><strong>학교 계정 로그인 준비 중</strong><span>@g.deu.ac.kr · @deu.ac.kr</span></div>' +
        '<span class="badge ochre">준비 중</span></div>' +
      '<p class="auth-lead" style="margin-top:10px">Google Cloud에서 OAuth 클라이언트 ID를 만들면 켜집니다. 지금도 이름을 직접 입력해 모든 기능을 쓸 수 있습니다.</p>' +
      '<details class="auth-how"><summary>' + icon('down') + '설정 방법 보기(관리자)</summary>' +
        '<ol class="how-list">' +
          '<li>console.cloud.google.com → 프로젝트 만들기(예: <code>deu-km-ai-hub</code>)</li>' +
          '<li>API 및 서비스 → OAuth 동의 화면 → 사용자 유형 <b>내부</b>(동의대 Workspace) 선택, 앱 이름·지원 이메일 입력</li>' +
          '<li>사용자 인증 정보 → OAuth 클라이언트 ID → <b>웹 애플리케이션</b></li>' +
          '<li>승인된 JavaScript 원본: <code>https://beanalogue.github.io</code></li>' +
          '<li>승인된 리디렉션 URI: <code>https://beanalogue.github.io/deu-km-ai/</code></li>' +
          '<li>발급된 클라이언트 ID를 <code>js/config.js</code>의 <code>GOOGLE_CLIENT_ID</code>에 넣고 push</li>' +
        '</ol>' +
        '<p class="small-note">클라이언트 ID는 비밀이 아닙니다(사이트 코드에 들어갑니다). 현재 값: <code>' + (GOOGLE_CLIENT_ID || '미설정') + '</code></p>' +
      '</details>' +
    '</div>';
}

function mountAccount(sheet) {
  const out = sheet.querySelector('#authOut');
  if (out) {
    out.addEventListener('click', () => {
      signOut();
      window.dispatchEvent(new Event('deu:auth'));
      closeSheet();
      toast('로그아웃했습니다');
      setTimeout(openMe, 60);
    });
    return;
  }
  const box = sheet.querySelector('#gsiBtn');
  if (!box) return;
  initAuth((u) => {
    const me = getMe();
    setMe({ ...me, name: u.name || me.name });
    window.dispatchEvent(new Event('deu:auth'));
    refresh();
    closeSheet();
    toast(u.verified ? '학교 계정으로 로그인했습니다' : '로그인했습니다(외부 계정)');
    setTimeout(openMe, 60);
  }).then((st) => {
    if (st !== 'ready') {
      box.innerHTML = '<p class="small-note">로그인 모듈을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.</p>';
      return;
    }
    renderSignInButton(box);
  });
}
