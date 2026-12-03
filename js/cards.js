import { esc, icon, fmtDate, fmtRel, aiBadge, roleBadge, catIcon, initials } from './ui.js';

export function gemCard(g) {
  return '<button class="gem-card" data-open-gem="' + esc(g.id) + '">' +
    (g.official ? '<span class="official-ribbon">공식</span>' : '') +
    '<div class="gem-top"><span class="gem-ico" aria-hidden="true">' + catIcon(g.category) + '</span>' +
    '<div class="meta"><h3>' + esc(g.title) + '</h3></div></div>' +
    '<p>' + esc(g.tagline || g.usage || '') + '</p>' +
    '<div class="gem-tags"><span class="badge gray">' + esc(g.category) + '</span>' + aiBadge(g.aiStage) + '</div>' +
    '<div class="gem-foot"><span class="who">' + esc(g.author) + '</span>' +
    '<span class="like">' + icon('heart') + esc(g.likes || 0) + '</span></div>' +
    '</button>';
}

export function rankRow(g, i) {
  return '<button class="rank-row" data-open-gem="' + esc(g.id) + '">' +
    '<span class="rank-no">' + (i + 1) + '</span>' +
    '<span class="rank-ico" aria-hidden="true">' + catIcon(g.category) + '</span>' +
    '<span class="rank-main"><strong>' + esc(g.title) + '</strong><span>' + esc(g.tagline || '') + '</span></span>' +
    '<span class="rank-like">' + icon('heart') + esc(g.likes || 0) + '</span>' +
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
  return '<button class="post" data-open-post="' + esc(p.id) + '">' +
    '<span class="avatar-mini" aria-hidden="true">' + initials(p.author) + '</span>' +
    '<span class="post-main"><strong>' + esc(p.title) + '</strong><p>' + esc((p.body || '').replace(/\n/g, ' ')) + '</p>' +
    '<span class="post-meta"><span class="badge line">' + esc(p.grade) + '</span><span>' + esc(p.author) + '</span><span>·</span><span>' + fmtRel(p.createdAt) + '</span>' +
    (n ? '<span>· 댓글 ' + n + '</span>' : '') + '</span></span>' +
    '</button>';
}

export function clubCard(c) {
  return '<article class="club">' +
    '<div class="club-top"><span class="badge gray">' + esc(c.category) + '</span>' +
    (c.recruiting ? '<span class="badge green">모집 중</span>' : '<span class="badge gray">모집 마감</span>') + '</div>' +
    '<h3>' + esc(c.name) + '</h3><p>' + esc(c.description) + '</p>' +
    '<div style="display:flex;gap:8px;margin-top:4px">' +
    (c.recruiting ? '<button class="btn sm primary" data-apply-club="' + esc(c.id) + '">신청하기</button>' : '<button class="btn sm" disabled>모집 마감</button>') +
    '</div></article>';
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
