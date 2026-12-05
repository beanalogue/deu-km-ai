import { act, getState, getMe, isAdmin, adminLogin, setPin } from '../store.js';
import { CATEGORIES, ROLES } from '../seed.js';
import { gemCard } from '../cards.js';
import { openLauncher } from '../launcher.js';
import { esc, attr, icon, toast, openSheet, closeSheet, catIcon, refresh } from '../ui.js';

const F = { q: '', cat: '전체', stage: '', sort: 'popular' };

export function render(root, params) {
  const s = getState();
  let list = s.gems.slice();
  if (F.cat !== '전체') list = list.filter((g) => g.category === F.cat);
  if (F.stage) list = list.filter((g) => String(g.aiStage) === F.stage);
  if (F.q) {
    const q = F.q.toLowerCase();
    list = list.filter((g) => [g.title, g.tagline, g.usage, g.author, (g.tags || []).join(' '), g.prompt].join(' ').toLowerCase().includes(q));
  }
  if (F.sort === 'popular') list.sort((a, b) => (b.likes || 0) - (a.likes || 0));
  else if (F.sort === 'runs') list.sort((a, b) => (b.runs || 0) - (a.runs || 0));
  else if (F.sort === 'new') list.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  else if (F.sort === 'name') list.sort((a, b) => a.title.localeCompare(b.title, 'ko'));

  root.innerHTML =
    '<div class="page-head"><div><h1>AI 앱스토어</h1><p>학부생·대학원생·교원이 만든 Gem과 프롬프트를 등록하고, 써 보고, 순위로 확인합니다.</p></div>' +
    '<button class="btn primary" id="newGem">' + icon('plus') + 'Gem 등록</button></div>' +
    '<div class="toolbar">' +
      '<div class="searchbar">' + icon('search') + '<input id="q" type="search" placeholder="Gem 이름, 용도, 태그로 검색" value="' + attr(F.q) + '" aria-label="검색" />' +
      (F.q ? '<button class="clr" id="clr" aria-label="검색 지우기">' + icon('close') + '</button>' : '') + '</div>' +
      '<div class="chips scroll">' + ['전체'].concat(CATEGORIES.map((c) => c.key)).map((c) =>
        '<button class="chip' + (F.cat === c ? ' on' : '') + '" data-cat="' + esc(c) + '">' + (c === '전체' ? '' : catIcon(c) + ' ') + esc(c) + '</button>').join('') +
      '</div>' +
      '<div class="filter-row">' +
        '<select class="select" id="stage" aria-label="AIAS 단계">' +
          '<option value="">AIAS 단계 전체</option>' +
          [1, 2, 3, 4, 5].map((n) => '<option value="' + n + '"' + (F.stage === String(n) ? ' selected' : '') + '>AIAS ' + n + '</option>').join('') +
        '</select>' +
        '<select class="select" id="sort" aria-label="정렬">' +
          '<option value="popular"' + (F.sort === 'popular' ? ' selected' : '') + '>인기순</option>' +
          '<option value="runs"' + (F.sort === 'runs' ? ' selected' : '') + '>실행 많은 순</option>' +
          '<option value="new"' + (F.sort === 'new' ? ' selected' : '') + '>최신순</option>' +
          '<option value="name"' + (F.sort === 'name' ? ' selected' : '') + '>이름순</option>' +
        '</select>' +
        '<span class="count">' + list.length + '개</span>' +
      '</div>' +
    '</div>' +
    (list.length
      ? '<div class="gem-grid">' + list.map(gemCard).join('') + '</div>'
      : '<div class="empty"><strong>조건에 맞는 Gem이 없습니다</strong>검색어를 줄이거나 필터를 풀어 보세요.</div>') +
    '<p class="small-note" style="margin-top:18px">Gem 카드를 누르면 우하단 런처가 열립니다. 추천 질문을 눌러 복사하고, <strong>Gemini Gem 바로 실행</strong>으로 실제 Gem을 열어 바로 물어보세요. ' +
      '카드 오른쪽 아래 <strong>QR 버튼</strong>을 누르면 휴대폰으로 바로 전달할 수 있고, 실행수는 시트 <code>Gems.runs</code>에 쌓입니다. ' +
      '<span class="badge gray">예시</span> 표시는 1단계 시연용 데이터입니다(공식 인증 Gem은 학과사무실이 관리).</p>';

  const q = root.querySelector('#q');
  if (q) {
    let t;
    q.addEventListener('input', () => {
      clearTimeout(t);
      t = setTimeout(() => { F.q = q.value.trim(); refresh(); const el = document.querySelector('#q'); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } }, 260);
    });
  }
  const clr = root.querySelector('#clr');
  if (clr) clr.addEventListener('click', () => { F.q = ''; refresh(); });
  root.querySelectorAll('[data-cat]').forEach((b) => b.addEventListener('click', () => { F.cat = b.dataset.cat; refresh(); }));
  root.querySelector('#stage').addEventListener('change', (e) => { F.stage = e.target.value; refresh(); });
  root.querySelector('#sort').addEventListener('change', (e) => { F.sort = e.target.value; refresh(); });
  root.querySelector('#newGem').addEventListener('click', () => openGemForm());
}

export function openGem(id) {
  const g = getState().gems.find((x) => x.id === id);
  if (!g) return;
  openLauncher(g.id);
}

export function openGemForm() {
  const me = getMe();
  const body =
    '<form class="form" id="gemForm">' +
      '<div class="field"><label for="gTitle">Gem 이름</label><input class="input" id="gTitle" maxlength="60" placeholder="예: 본초 처방 감별 도우미" required /></div>' +
      '<div class="field"><label for="gTag">한 줄 소개</label><input class="input" id="gTag" maxlength="80" placeholder="무엇을 해 주는지 한 줄로" /></div>' +
      '<div class="grid-2">' +
        '<div class="field"><label for="gCat">카테고리</label><select class="input" id="gCat">' + CATEGORIES.map((c) => '<option>' + esc(c.key) + '</option>').join('') + '</select></div>' +
        '<div class="field"><label for="gStage">AIAS 단계</label><select class="input" id="gStage">' +
          '<option value="1">1 · AI 사용 금지</option><option value="2">2 · AI 기획</option><option value="3" selected>3 · AI 협업</option><option value="4">4 · 전면 활용</option><option value="5">5 · AI 분석</option>' +
        '</select></div>' +
      '</div>' +
      '<div class="field"><label for="gPrompt">프롬프트 <span class="hint">Gem 지침에 붙여 넣을 내용</span></label><textarea class="input mono" id="gPrompt" rows="8" placeholder="너는 … 도우미다.&#10;[입력] {{과목}}&#10;[할 일] …" required></textarea></div>' +
      '<div class="field"><label for="gUsage">사용법 <span class="hint">선택</span></label><input class="input" id="gUsage" maxlength="120" placeholder="예: 과목과 강의자료를 함께 붙여 넣으세요" /></div>' +
      '<div class="field"><label for="gLink">Gem 공유 링크 <span class="hint">선택</span></label><input class="input" id="gLink" type="url" placeholder="https://gemini.google.com/gem/…" /></div>' +
      '<div class="grid-2">' +
        '<div class="field"><label for="gAuthor">등록자 이름</label><input class="input" id="gAuthor" maxlength="24" value="' + attr(me.name || '') + '" placeholder="이름 또는 교실명" /></div>' +
        '<div class="field"><label for="gRole">구분</label><select class="input" id="gRole">' +
          ROLES.map((r) => '<option value="' + r.value + '"' + (me.role === r.value ? ' selected' : '') + '>' + esc(r.label) + '</option>').join('') +
        '</select></div>' +
      '</div>' +
      '<label class="check"><input type="checkbox" id="gAgree" /> 환자 정보·미공개 연구 데이터가 없는 프롬프트입니다.</label>' +
      '<div class="form-foot"><button type="button" class="btn" data-close>취소</button><button class="btn primary">등록</button></div>' +
    '</form>';
  const sheet = openSheet({ title: 'Gem 등록', sub: '30초면 올릴 수 있습니다', body });

  sheet.querySelector('#gemForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = sheet.querySelector('#gTitle').value.trim();
    const prompt = sheet.querySelector('#gPrompt').value.trim();
    const agree = sheet.querySelector('#gAgree').checked;
    if (!title || !prompt) return toast('이름과 프롬프트를 채워 주세요');
    if (!agree) return toast('개인정보·연구데이터 없음 확인이 필요합니다');
    const btn = sheet.querySelector('button.primary');
    btn.disabled = true;
    try {
      await act('gem.create', {
        title, prompt,
        tagline: sheet.querySelector('#gTag').value.trim(),
        category: sheet.querySelector('#gCat').value,
        aiStage: Number(sheet.querySelector('#gStage').value),
        usage: sheet.querySelector('#gUsage').value.trim(),
        link: sheet.querySelector('#gLink').value.trim(),
        author: sheet.querySelector('#gAuthor').value.trim() || '익명',
        role: sheet.querySelector('#gRole').value,
        tags: [],
      });
      closeSheet();
      toast('Gem을 등록했습니다');
      F.sort = 'new';
      refresh();
    } catch (err) {
      btn.disabled = false;
      toast(err.message);
    }
  });
}
