import { getState } from '../store.js';
import { noticeRow } from '../cards.js';
import { esc, icon, refresh } from '../ui.js';
import { INFO_LINKS } from '../seed.js';
import { openLauncher } from '../launcher.js';

/* 캠퍼스 › 학사 정보 — 학교 공지·학사일정·강의계획서·시간표로 가는 길과
   그 자료를 다루는 공식 Gem을 한 화면에 모읍니다. */
export function renderInfo(root, subtabs) {
  const s = getState();
  const notices = (s.notices || []).slice();
  const officialGems = s.gems.filter((g) => g.official).slice(0, 3);
  const hasSheetNotices = notices.some((n) => !n.demo);

  root.innerHTML = subtabs +
    '<div class="page-head"><div><h1>학사 정보</h1>' +
      '<p>학교 공지·학사일정·강의계획서·시간표를 확인하는 길과, 그 자료를 다루는 Gem을 모았습니다.</p></div>' +
      '<button class="btn" id="reloadInfo">' + icon('refresh') + '새로고침</button></div>' +

    '<section class="section" style="margin-top:4px">' +
      '<div class="section-head"><h2>📣 공지·안내</h2>' +
        '<span class="more">' + (hasSheetNotices ? '시트 Notices 탭에서 관리' : '예시 안내 · 시트 Notices 탭에 입력하면 바뀝니다') + '</span></div>' +
      '<div class="rows">' + notices.map(noticeRow).join('') + '</div>' +
    '</section>' +

    '<section class="section">' +
      '<div class="section-head"><h2>' + icon('external') + ' 공식 자료 바로가기</h2><span class="more">학교 시스템으로 이동</span></div>' +
      '<div class="link-grid">' + INFO_LINKS.map((l) =>
        '<a class="link-card" href="' + esc(l.url) + '" target="_blank" rel="noopener noreferrer">' +
          '<span class="badge line">' + esc(l.tag) + '</span>' +
          '<strong>' + esc(l.name) + '</strong>' +
          '<span>' + esc(l.desc) + '</span>' +
        '</a>').join('') + '</div>' +
      '<p class="small-note" style="margin-top:10px">DOOR·학사 시스템은 학교 계정 로그인이 필요합니다. 허브는 링크만 연결하고, 로그인 정보를 받지 않습니다.</p>' +
    '</section>' +

    (officialGems.length ? '<section class="section">' +
      '<div class="section-head"><h2>' + icon('spark') + ' 이 자료를 다루는 Gem</h2><a class="more" href="#/store">앱스토어 전체 →</a></div>' +
      '<div class="rows">' + officialGems.map((g) =>
        '<button class="mat" data-info-gem="' + esc(g.id) + '">' +
          '<span class="mat-ico" aria-hidden="true">✨</span>' +
          '<span class="mat-main"><strong>' + esc(g.title) + '</strong><p>' + esc(g.tagline || '') + '</p></span>' +
          '<span class="mat-side"><span class="badge green">공식</span><span>실행 ' + (g.runs || 0) + '</span></span>' +
        '</button>').join('') + '</div>' +
    '</section>' : '') +

    '<section class="section">' +
      '<div class="section-head"><h2>' + icon('layers') + ' 연동 준비 상태</h2><span class="more">2단계</span></div>' +
      '<div class="steps">' +
        '<div class="step done"><b>지금</b><p>학칙·규정 20종 전문을 지식 파일로 넣은 공식 Gem 운영, 학과·DOOR·학사일정 링크 연결, 공지 시트(<code>Notices</code>) 개설.</p></div>' +
        '<div class="step now"><b>다음</b><p>학과사무실이 <code>Notices</code> 탭에 공지를 직접 입력하고, 강의계획서·시간표 PDF를 교실 자료실에 올리면 이 화면에 그대로 반영됩니다.</p></div>' +
        '<div class="step next"><b>이후</b><p>학교 공지·규정을 실시간으로 읽는 RAG(open-webui·Dify). 학교 시스템 로그인·수집 정책 확인과 서버(진료실 미니PC) 준비가 먼저 필요합니다.</p></div>' +
      '</div>' +
    '</section>';

  root.querySelector('#reloadInfo').addEventListener('click', () => refresh());
  root.querySelectorAll('[data-info-gem]').forEach((b) => b.addEventListener('click', () => openLauncher(b.dataset.infoGem)));
}
