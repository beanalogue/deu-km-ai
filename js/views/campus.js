import { act, getState, getMe } from '../store.js';
import { materialRow, postRow, clubCard, statusBadge } from '../cards.js';
import { esc, attr, icon, toast, openSheet, closeSheet, refresh, fmtRel, fmtDate, initials, gradesFor, gradeLabelFor } from '../ui.js';
import { LOUNGE_BOARDS } from '../seed.js';
import { renderInfo } from './notices.js';
import { googleServiceUrl, googleAccountNote, isGoogleServiceUrl } from '../auth.js';

const M = { room: '전체' };
let loungeGrade = '';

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
  if (tab === 'info') return renderInfo(root, subtabs);

  const rooms = ['전체'].concat(Array.from(new Set(s.materials.map((m) => m.room))));
  let list = s.materials.slice();
  if (M.room !== '전체') list = list.filter((m) => m.room === M.room);
  list.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));

  root.innerHTML = subtabs +
    '<div class="page-head"><div><h1>교실 자료실</h1><p>교수·교실이 공개한 강의안, NotebookLM 소스, 참고자료를 모았습니다.</p></div>' +
    '<button class="btn primary" id="newMat">' + icon('plus') + '자료 올리기</button></div>' +
    '<div class="chips scroll" style="margin-bottom:14px">' +
      rooms.map((r) => '<button class="chip' + (M.room === r ? ' on' : '') + '" data-room="' + esc(r) + '">' + esc(r) + '</button>').join('') +
    '</div>' +
    (list.length ? '<div class="rows">' + list.map(materialRow).join('') + '</div>'
      : '<div class="empty"><strong>자료가 없습니다</strong>해당 교실의 첫 자료를 올려 보세요.</div>') +
    '<p class="small-note" style="margin-top:14px">자료 링크는 공개 가능한 것만 올려 주세요. 환자 정보·미공개 연구 데이터는 올리지 않습니다.</p>';

  root.querySelectorAll('[data-room]').forEach((b) => b.addEventListener('click', () => { M.room = b.dataset.room; refresh(); }));
  root.querySelector('#newMat').addEventListener('click', openMaterialForm);
}

function renderLounges(root, subtabs) {
  const s = getState();
  const me = getMe();
  if (!loungeGrade) loungeGrade = defaultBoard(me);
  const list = s.posts.filter((p) => p.grade === loungeGrade).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  root.innerHTML = subtabs +
    '<div class="page-head"><div><h1>학년 라운지</h1><p>같은 학년끼리 질문·스터디 모집·시험 정보를 나눕니다. 대학원생은 「대학원」 게시판을 씁니다.</p></div>' +
    '<button class="btn primary" id="newPost">' + icon('plus') + '글쓰기</button></div>' +
    '<div class="chips scroll" style="margin-bottom:14px">' +
      LOUNGE_BOARDS.map((g) => '<button class="chip' + (loungeGrade === g ? ' on' : '') + '" data-grade="' + esc(g) + '">' + esc(g) + '</button>').join('') +
    '</div>' +
    (list.length ? '<div class="rows">' + list.map(postRow).join('') + '</div>'
      : '<div class="empty"><strong>' + esc(loungeGrade) + ' 라운지가 조용합니다</strong>첫 글을 남겨 보세요.</div>');

  root.querySelectorAll('[data-grade]').forEach((b) => b.addEventListener('click', () => { loungeGrade = b.dataset.grade; refresh(); }));
  root.querySelector('#newPost').addEventListener('click', () => openPostForm(loungeGrade));
}

/* 열어 줄 라운지 기본값 — 학생은 자기 학년, 대학원생은 「대학원」, 그 외는 본3 */
function defaultBoard(me) {
  if (me.grade && LOUNGE_BOARDS.indexOf(me.grade) >= 0) return me.grade;
  return me.role === 'grad' ? '대학원' : '본3';
}

function renderClubs(root, subtabs) {
  const s = getState();
  root.innerHTML = subtabs +
    '<div class="page-head"><div><h1>동아리</h1><p>동아리 안내와 신청을 한 곳에서. 신청은 학과사무실로 전달됩니다.</p></div></div>' +
    '<div class="club-grid">' + s.clubs.map(clubCard).join('') + '</div>' +
    '<p class="small-note" style="margin-top:16px">동아리 연락처·모집 일정은 학과사무실(202호, 051-890-3305)로 문의하세요.</p>';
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
  const sheet = openSheet({ title: p.title, sub: p.grade + ' 라운지', body });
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
      '<div class="field"><label for="pGrade">라운지</label><select class="input" id="pGrade">' + LOUNGE_BOARDS.map((g) => '<option' + (g === grade ? ' selected' : '') + '>' + esc(g) + '</option>').join('') + '</select></div>' +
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

export function openClubApply(id) {
  const s = getState();
  const c = s.clubs.find((x) => x.id === id);
  if (!c) return;
  const me = getMe();
  // 학년·학번은 학부생·대학원생에게만 묻습니다(교원·운영·조교에게는 학생 전용 칸을 숨김).
  const grades = gradesFor(me.role);
  const studentFields =
    '<div class="field"><label for="aGrade">' + esc(gradeLabelFor(me.role)) + '</label><select class="input" id="aGrade">' +
      grades.map((g) => '<option' + (g === me.grade ? ' selected' : '') + '>' + esc(g) + '</option>').join('') + '</select></div>';
  const body =
    '<p class="desc">' + esc(c.description) + '</p>' +
    '<p class="small-note" style="margin:8px 0 14px">' + esc(c.contact || '') + '</p>' +
    '<form class="form" id="appForm">' +
      '<div class="grid-2"' + (grades.length ? '' : ' style="grid-template-columns:1fr"') + '>' +
        '<div class="field"><label for="aName">이름</label><input class="input" id="aName" value="' + attr(me.name || '') + '" required /></div>' +
        (grades.length ? studentFields : '') +
      '</div>' +
      (grades.length ? '<div class="field"><label for="aSid">학번 <span class="hint">선택</span></label><input class="input" id="aSid" placeholder="동아리에서 확인용으로만 씁니다" /></div>' : '') +
      '<div class="field"><label for="aMot">' + (grades.length ? '지원 동기' : '참여 목적') + '</label><textarea class="input" id="aMot" rows="3" required placeholder="간단히 적어 주세요"></textarea></div>' +
      (grades.length ? '' : '<p class="small-note">교원·운영·조교는 학년·학번 없이 신청합니다. 동아리에서 확인이 필요하면 학과사무실로 연락드립니다.</p>') +
      '<div class="form-foot"><button type="button" class="btn" data-close>취소</button><button class="btn primary">신청하기</button></div>' +
    '</form>';
  const sheet = openSheet({ title: c.name + ' 신청', sub: c.category, body });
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
      });
      closeSheet(); toast('신청을 접수했습니다. 학과사무실에서 안내드립니다');
    } catch (err) { btn.disabled = false; toast(err.message); }
  });
}
