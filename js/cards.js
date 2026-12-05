import { esc, icon, fmtDate, fmtRel, aiBadge, roleBadge, roleLabel, catIcon, initials } from './ui.js';
import { googleServiceUrl } from './auth.js';

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export function isNewGem(g) {
  if (!g.createdAt) return false;
  return Date.now() - new Date(g.createdAt).getTime() < SEVEN_DAYS_MS;
}

export function gemCard(g) {
  const newBadge = isNewGem(g) ? '<span class="gem-new-badge">NEW</span>' : '';
  return '<article class="gem-card" data-open-gem="' + esc(g.id) + '">' +
    (g.official ? '<span class="official-ribbon">공식</span>' : '') +
    newBadge +
    '<div class="gem-top"><span class="gem-ico" aria-hidden="true">' + catIcon(g.category) + '</span>' +
    '<div class="meta"><h3>' + esc(g.title) + '</h3></div></div>' +
    '<p>' + esc(g.tagline || g.usage || '') + '</p>' +
    '<div class="gem-tags"><span class="badge gray">' + esc(g.category) + '</span>' + aiBadge(g.aiStage) +
    (g.demo ? '<span class="badge gray" title="1단계 시연용 예시 데이터입니다">예시</span>' : '') + '</div>' +
    '<div class="gem-foot"><span class="who">' + esc(g.author) + (g.role ? ' <span class="badge gray creator-role">' + esc(roleLabel(g.role)) + '</span>' : '') + '</span>' +
    '<span class="like">' + icon('heart') + esc(g.likes || 0) + '</span>' +
    '<span class="runs" data-runs="' + esc(g.id) + '" title="Gem 실행수">' + icon('play') + esc(g.runs || 0) + '</span>' +
    '<button type="button" class="gem-qr" data-qr-gem="' + esc(g.id) + '" aria-label="' + esc(g.title) + ' QR로 공유">' + icon('qr') + '</button>' +
    '</div>' +
    '</article>';
}

const MEDALS = ['🥇', '🥈', '🥉'];

export function rankRow(g, i) {
  const medal = i < 3 ? MEDALS[i] : (i + 1);
  const score = (g.runs || 0) + (g.likes || 0) * 2;
  return '<button class="rank-row" data-open-gem="' + esc(g.id) + '">' +
    '<span class="rank-no">' + medal + '</span>' +
    '<span class="rank-ico" aria-hidden="true">' + catIcon(g.category) + '</span>' +
    '<span class="rank-main"><strong>' + esc(g.title) + '</strong>' +
    '<span>' + icon('play') + esc(g.runs || 0) + ' 실행 · ' + icon('heart') + esc(g.likes || 0) + ' 좋아요</span></span>' +
    '<span class="rank-score" title="인기 점수(실행수 + 좋아요×2)">' + score + 'pt</span>' +
    '</button>';
}

export function materialRow(m) {
  return '<button class="mat" data-open-material="' + esc(m.id) + '">' +
    '<span class="mat-ico" aria-hidden="true">' + (m.type === 'NotebookLM' ? '📓' : m.type === '강의안' ? '📑' : m.type === 'Gem' ? '✨' : '📎') + '</span>' +
    '<span class="mat-main"><strong>' + esc(m.title) + '</strong><p>' + esc(m.note || '') + '</p></span>' +
    '<span class="mat-side"><span class="badge line">' + esc(m.type) + '</span><span>' + esc(m.room) + '</span></span>' +
    '</button>';
}

export function postRow(p) {
  const n = (p.comments || []).length;
  const label = placeLabel(p);
  return '<button class="post" data-open-post="' + esc(p.id) + '">' +
    '<span class="avatar-mini" aria-hidden="true">' + initials(p.author) + '</span>' +
    '<span class="post-main"><strong>' + (p.kind === 'notice' ? '<span class="badge green">공지</span> ' : '') + esc(p.title) + '</strong><p>' + esc((p.body || '').replace(/\n/g, ' ')) + '</p>' +
    '<span class="post-meta"><span class="badge line">' + esc(label) + '</span><span>' + esc(p.author) + '</span><span>·</span><span>' + fmtRel(p.createdAt) + '</span>' +
    (n ? '<span>· 댓글 ' + n + '</span>' : '') + '</span></span>' +
    '</button>';
}

/* 동아리 글은 grade에 '동아리:<id>'로 저장합니다. 화면에는 동아리로 표시합니다. */
export function placeLabel(p) {
  const g = String((p && p.grade) || '');
  return g.indexOf('동아리:') === 0 ? '동아리' : g;
}

export function clubCard(c, mine) {
  const status = mine ? mine.status : '';
  const members = typeof c.members === 'number' ? c.members : 0;
  const pending = typeof c.pending === 'number' ? c.pending : 0;
  const applyBtn =
    status === 'approved' ? '<span class="badge green">승인됨</span>' :
    status === 'pending' ? '<span class="badge ochre">신청 · 대기중</span>' :
    status === 'rejected' ? '<span class="badge red">반려됨</span>' : '';
  return '<article class="club">' +
    '<div class="club-top"><span class="badge gray">' + esc(c.category) + '</span>' +
    (c.recruiting ? '<span class="badge green">모집 중</span>' : '<span class="badge gray">모집 마감</span>') + '</div>' +
    '<h3>' + esc(c.name) + '</h3><p>' + esc(c.description) + '</p>' +
    '<div class="club-nums">' +
      '<span>' + icon('users') + '부원 ' + members + '명</span>' +
      '<span>' + icon('clock') + '신청 ' + pending + '건</span>' +
      (applyBtn ? '<span>' + applyBtn + '</span>' : '') +
    '</div>' +
    '<div style="display:flex;gap:8px;margin-top:4px;align-items:center">' +
      '<a class="btn sm" href="#/campus/club?id=' + encodeURIComponent(c.id) + '">공간 열기</a>' +
      (status === 'pending' || status === 'approved'
        ? '<a class="btn sm" href="#/campus/club?id=' + encodeURIComponent(c.id) + '">내 신청 확인</a>'
        : (c.recruiting
            ? '<button class="btn sm primary" data-apply-club="' + esc(c.id) + '">' + (status === 'rejected' ? '다시 신청' : '가입 신청') + '</button>'
            : '<button class="btn sm" disabled>모집 마감</button>')) +
    '</div></article>';
}

/* 학사 정보 탭의 안내 항목 */
export function noticeRow(n) {
  const kinds = { '공지': '📣', '학사일정': '🗓️', '강의계획서': '📄', '시간표': '🕘' };
  const ico = kinds[n.kind] || '📌';
  const inner =
    '<span class="mat-ico" aria-hidden="true">' + ico + '</span>' +
    '<span class="mat-main"><strong>' + esc(n.title) + '</strong><p>' + esc(n.body || '') + '</p>' +
    '<span class="post-meta"><span class="badge line">' + esc(n.kind || '안내') + '</span>' +
    (n.demo ? '<span class="badge gray">예시</span>' : '') +
    (n.source ? '<span>' + esc(n.source) + '</span>' : '') +
    (n.updatedAt ? '<span>·</span><span>' + esc(String(n.updatedAt).slice(0, 10)) + '</span>' : '') +
    '</span></span>' +
    (n.url ? '<span class="mat-side"><span class="badge line">바로가기</span></span>' : '');
  return n.url
    ? '<a class="mat" href="' + esc(googleServiceUrl(n.url)) + '" target="_blank" rel="noopener noreferrer">' + inner + '</a>'
    : '<div class="mat">' + inner + '</div>';
}

export function statusBadge(status) {
  if (status === 'approved') return '<span class="badge green">승인</span>';
  if (status === 'rejected') return '<span class="badge red">반려</span>';
  if (status === 'received') return '<span class="badge line">접수</span>';
  return '<span class="badge ochre">대기</span>';
}

export function reservedChip(status) {
  if (status === 'approved') return '<span class="badge green">승인됨</span>';
  if (status === 'rejected') return '<span class="badge red">반려</span>';
  return '<span class="badge ochre">승인 대기</span>';
}
