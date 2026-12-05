/* 첫 접속 사용 설명서(온보딩) — 로그인 후 처음 들어온 사람에게 한 번 보여 줍니다.
   헤더의 `? 사용법` 버튼으로 언제든 다시 열 수 있습니다.
   '다시 보지 않기'를 체크하고 시작하면 이 브라우저에는 다시 뜨지 않습니다. */
import { esc, icon, openSheet, closeSheet } from '../ui.js';
import { getUser } from '../auth.js';

const LS_SEEN = 'deu.km.hub.welcome.v1';

export function welcomeSeen() {
  try { return !!localStorage.getItem(LS_SEEN); } catch (e) { return false; }
}
export function markWelcomeSeen() {
  try { localStorage.setItem(LS_SEEN, new Date().toISOString()); } catch (e) { /* ignore */ }
}

const STEPS = [
  {
    icon: 'google',
    title: '학교 계정으로 로그인하고 신분을 정합니다',
    body: '오른쪽 위 <b>사람 아이콘</b>에서 이름과 구분(학부생·대학원생·교원·운영·조교)을 고릅니다. 학부생은 학년, 대학원생은 과정을 함께 고르면 라운지와 예약 화면이 내 기준으로 열립니다.',
    tip: '@g.deu.ac.kr 계정으로 로그인해 두면 Gem·자료 링크가 학교 계정으로 바로 열립니다.',
    href: '#/home', label: '내 정보 열기',
  },
  {
    icon: 'spark',
    title: '앱스토어에서 Gem을 바로 실행합니다',
    body: '앱스토어에서 카드를 누르면 오른쪽 아래에 실행 패널이 열립니다. <b>Gemini Gem 바로 실행</b>을 누르면 학교 계정의 완성된 Gem이 열리고, 추천 질문은 눌러서 복사해 대화창에 붙여 넣으면 됩니다.',
    tip: '시스템 프롬프트는 Gem 안에 이미 들어 있습니다. 필요할 때만 패널 아래 「프롬프트 참고 보기」를 펼쳐 백업 원문을 봅니다.',
    href: '#/store', label: '앱스토어 열기',
  },
  {
    icon: 'users',
    title: '캠퍼스에서 라운지·동아리·호실을 씁니다',
    body: '학년·대학원 <b>라운지</b>에서 질문과 스터디를 나누고, <b>동아리 공간</b>에서 소개·공지·동아리 게시판을 보고 가입 신청과 승인 결과를 확인합니다. <b>호실 예약</b>은 204·205·313호를 신청하고 학사 조교 승인을 받으면 확정됩니다.',
    tip: '동아리 가입은 지원 동기를 적어 신청하면 동아리장이 승인합니다. 승인 전에는 동아리원 게시판이 잠겨 있습니다.',
    href: '#/campus/clubs', label: '동아리 보기',
  },
  {
    icon: 'edit',
    title: '직접 쓴 Gem을 올리고, 필요한 기능을 제안합니다',
    body: '내가 만든 Gem은 <b>Gem 등록</b>에 지침(프롬프트)과 링크를 넣어 올립니다. 불편한 점은 <b>기능 제안</b>에 남겨 주세요 — 학과사무실과 S&R Lab이 확인해 순서대로 반영합니다.',
    tip: '환자 정보·미공개 연구 데이터·저작권 제한 자료는 어떤 칸에도 올리지 않습니다.',
    href: '#/ideas', label: '기능 제안 열기',
  },
];

/* opts.auto: 첫 접속 자동 표시(닫기만 해도 '본 기록'으로 남김) */
export function openWelcome(opts = {}) {
  const user = getUser();
  const who = user
    ? '<p class="welcome-acct">' + icon('google') + '<span>지금 <b>' + esc(user.email) + '</b> 계정으로 로그인되어 있습니다.' + (user.verified ? ' 학교 계정이 확인되었습니다.' : ' @g.deu.ac.kr 계정으로 다시 로그인하면 Gem이 바로 열립니다.') + '</span></p>'
    : '<p class="welcome-acct warn">' + icon('google') + '<span>아직 로그인하지 않았습니다. 오른쪽 위 사람 아이콘에서 <b>@g.deu.ac.kr</b> 계정으로 로그인해 주세요.</span></p>';

  const body =
    '<p class="welcome-lead">한의과대학 구성원이 <b>Gem · 교실 자료 · 라운지 · 동아리 · 호실</b>을 한 곳에서 쓰는 공간입니다. 아래 네 가지만 알면 바로 쓸 수 있습니다.</p>' +
    '<ol class="welcome-steps">' +
      STEPS.map((s) => '<li class="welcome-step">' +
        '<span class="welcome-no" aria-hidden="true">' + icon(s.icon) + '</span>' +
        '<div class="welcome-main"><h3>' + esc(s.title) + '</h3><p>' + s.body + '</p>' +
        '<p class="welcome-tip">' + esc(s.tip) + '</p>' +
        '<a class="welcome-go" href="' + s.href + '" data-wgo>' + esc(s.label) + icon('right') + '</a></div>' +
      '</li>').join('') +
    '</ol>' +
    who +
    '<div class="welcome-foot">' +
      '<label class="check"><input type="checkbox" id="wNever" checked /> 다시 보지 않기</label>' +
      '<button class="btn primary" id="wStart">시작하기</button>' +
    '</div>' +
    '<p class="small-note" style="margin-top:10px">문의 · 학과사무실(한의학관 202호) 051-890-3305 · 3306</p>';

  const sheet = openSheet({
    title: '동의대 한의과대학 AI 허브 사용 설명서',
    sub: '30초면 다 쓸 수 있습니다',
    body,
    wide: true,
  });

  const start = sheet.querySelector('#wStart');
  const never = sheet.querySelector('#wNever');
  start.addEventListener('click', () => {
    if (never && never.checked) markWelcomeSeen();
    closeSheet();
  });
  sheet.querySelectorAll('[data-wgo]').forEach((a) => a.addEventListener('click', () => {
    if (never && never.checked) markWelcomeSeen();
    closeSheet();
  }));
  // 첫 접속 자동 표시는 닫아도 다시 뜨지 않게 기록합니다.
  if (opts.auto) {
    const x = sheet.querySelector('[data-close]');
    if (x) x.addEventListener('click', markWelcomeSeen, { once: true });
    const back = sheet.closest('.modal-back');
    if (back) back.addEventListener('click', (e) => { if (e.target === back) markWelcomeSeen(); }, { once: true });
  }
  return sheet;
}

/* 로그인 후 첫 진입에서 한 번만 띄웁니다. */
export function maybeShowWelcome() {
  if (welcomeSeen()) return false;
  if (!getUser()) return false;
  setTimeout(() => openWelcome({ auto: true }), 420);
  return true;
}
