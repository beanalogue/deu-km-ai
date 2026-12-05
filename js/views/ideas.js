import { act, getState, getMe } from '../store.js';
import { esc, attr, icon, toast, openSheet, closeSheet, refresh, fmtRel, initials } from '../ui.js';

export function render(root) {
  const s = getState();
  const list = s.ideas.slice().sort((a, b) => (b.votes || 0) - (a.votes || 0));
  root.innerHTML =
    '<div class="page-head"><div><h1>기능 제안 · 투표</h1><p>필요한 AI 도구와 기능을 올리고 투표하세요. 표가 많은 순서로 2단계에 먼저 반영합니다.</p></div>' +
    '<button class="btn primary" id="newIdea">' + icon('plus') + '제안하기</button></div>' +
    (list.length ? list.map((i) =>
      '<div class="idea"><button class="vote' + (s.myVotes[i.id] ? ' voted' : '') + '" data-vote="' + esc(i.id) + '" aria-label="투표">' +
        icon('vote') + '<b>' + (i.votes || 0) + '</b><span>투표</span></button>' +
      '<div class="idea-main"><h3>' + esc(i.title) + '</h3><p>' + esc(i.body) + '</p>' +
      '<div class="idea-meta"><span class="badge gray">' + esc(i.author) + '</span><span>' + fmtRel(i.createdAt) + '</span></div></div></div>').join('')
      : '<div class="empty"><strong>아직 제안이 없습니다</strong>첫 제안을 남겨 보세요.</div>') +
    '<p class="small-note" style="margin-top:16px">투표는 기기당 1회입니다. 욕설·개인정보가 담긴 글은 운영팀이 정리합니다.</p>';

  root.querySelector('#newIdea').addEventListener('click', openIdeaForm);
  root.querySelectorAll('[data-vote]').forEach((b) => b.addEventListener('click', async () => {
    try {
      await act('idea.vote', { ideaId: b.dataset.vote });
      refresh();
    } catch (e) { toast(e.message); }
  }));
}

function openIdeaForm() {
  const me = getMe();
  const body =
    '<form class="form" id="ideaForm">' +
      '<div class="field"><label for="iTitle">제안 제목</label><input class="input" id="iTitle" maxlength="70" required placeholder="예: 강의계획서 검색 기능" /></div>' +
      '<div class="field"><label for="iBody">내용 <span class="hint">왜 필요한지, 어떻게 쓰고 싶은지</span></label><textarea class="input" id="iBody" rows="5" required></textarea></div>' +
      '<div class="field"><label for="iAuthor">이름</label><input class="input" id="iAuthor" value="' + attr(me.name || '') + '" placeholder="표시될 이름" /></div>' +
      '<div class="form-foot"><button type="button" class="btn" data-close>취소</button><button class="btn primary">제안 등록</button></div>' +
    '</form>';
  const sheet = openSheet({ title: '기능 제안', sub: '학부생·대학원생·교원 누구나', body });
  sheet.querySelector('#ideaForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = sheet.querySelector('#iTitle').value.trim();
    const bodyTx = sheet.querySelector('#iBody').value.trim();
    if (!title || !bodyTx) return toast('제목과 내용을 채워 주세요');
    const btn = sheet.querySelector('button.primary');
    btn.disabled = true;
    try {
      await act('idea.create', { title, body: bodyTx, author: sheet.querySelector('#iAuthor').value.trim() || '익명' });
      closeSheet(); toast('제안을 등록했습니다'); refresh();
    } catch (err) { btn.disabled = false; toast(err.message); }
  });
}
