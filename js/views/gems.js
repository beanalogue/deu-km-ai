import { act, getState, getMe, isAdmin, adminLogin, setPin } from '../store.js';
import { CATEGORIES } from '../seed.js';
import { gemCard } from '../cards.js';
import { esc, attr, icon, toast, openSheet, closeSheet, copyText, aiBadge, roleBadge, catIcon, refresh, fmtDate } from '../ui.js';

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
  else if (F.sort === 'new') list.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  else if (F.sort === 'name') list.sort((a, b) => a.title.localeCompare(b.title, 'ko'));

  root.innerHTML =
    '<div class="page-head"><div><h1>AI 앱스토어</h1><p>학생·교원이 만든 Gem과 프롬프트를 등록하고, 써 보고, 순위로 확인합니다.</p></div>' +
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
          '<option value="new"' + (F.sort === 'new' ? ' selected' : '') + '>최신순</option>' +
          '<option value="name"' + (F.sort === 'name' ? ' selected' : '') + '>이름순</option>' +
        '</select>' +
        '<span class="count">' + list.length + '개</span>' +
      '</div>' +
    '</div>' +
    (list.length
      ? '<div class="gem-grid">' + list.map(gemCard).join('') + '</div>'
      : '<div class="empty"><strong>조건에 맞는 Gem이 없습니다</strong>검색어를 줄이거나 필터를 풀어 보세요.</div>') +
    '<p class="small-note" style="margin-top:18px">Gem 링크 없이 프롬프트만으로도 쓸 수 있습니다. 상세 화면에서 프롬프트를 복사해 Gemini에 붙여 넣으세요.</p>';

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
  const vars = Array.from(new Set((g.prompt.match(/\{\{([^}]+)\}\}/g) || []).map((v) => v.slice(2, -2))));
  const promptHtml = g.prompt
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/\{\{([^}]+)\}\}/g, '<span style="color:#ffd79a">{{$1}}</span>');

  const body =
    '<p class="desc" style="margin-top:0">' + esc(g.tagline || '') + '</p>' +
    '<div class="gd-meta" style="margin-top:12px"><span class="badge gray">' + esc(g.category) + '</span>' + aiBadge(g.aiStage) +
      (g.official ? '<span class="badge green">공식 인증</span>' : '') +
      '<button class="badge' + (getState().myLikes[g.id] ? ' red' : '') + '" data-like="' + esc(g.id) + '" style="cursor:pointer">' +
      icon('heart') + ' 좋아요 ' + (g.likes || 0) + '</button></div>' +
    '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin:18px 0 8px">' +
      '<h4 class="sec" style="margin:0">프롬프트</h4>' +
      '<button class="btn sm" data-copy-prompt>' + icon('copy') + '복사</button></div>' +
    '<div class="prompt-box" id="pb">' + promptHtml + '</div>' +
    (vars.length
      ? '<div class="vars"><div class="small-note" style="margin-bottom:2px">변수에 값을 넣으면 채워서 복사할 수 있습니다.</div>' +
        vars.map((v) => '<div class="field"><label>' + esc(v) + '</label><input class="input" data-var="' + attr(v) + '" placeholder="' + esc(v) + '" /></div>').join('') +
        '<button class="btn sm primary" data-copy-filled>값 채워 복사</button></div>'
      : '') +
    '<h4 class="sec">사용법</h4><p class="desc">' + esc(g.usage || 'Gemini에서 새 Gem을 만들고 지침에 프롬프트를 붙여 넣으세요.') + '</p>' +
    '<h4 class="sec">시작하기</h4>' +
    '<div class="gd-actions">' +
      '<a class="btn primary" href="https://gemini.google.com/app" target="_blank" rel="noopener">' + icon('spark') + 'Gemini에서 열기</a>' +
      (g.link ? '<a class="btn" href="' + attr(g.link) + '" target="_blank" rel="noopener">' + icon('external') + 'Gem 링크</a>' : '') +
    '</div>' +
    (g.tags && g.tags.length ? '<h4 class="sec">태그</h4><div class="chips">' + g.tags.map((t) => '<span class="chip">#' + esc(t) + '</span>').join('') + '</div>' : '') +
    '<p class="small-note" style="margin-top:18px">등록 ' + fmtDate(g.createdAt) + ' · ' + esc(g.author) + '</p>';

  const sheet = openSheet({ title: g.title, sub: g.category + ' · ' + g.author + (g.official ? ' · 공식 인증' : ''), body });

  const doCopy = async (text) => {
    const ok = await copyText(text);
    toast(ok ? '프롬프트를 복사했습니다' : '복사하지 못했습니다. 길게 눌러 선택해 주세요');
  };
  sheet.querySelector('[data-copy-prompt]').addEventListener('click', () => doCopy(g.prompt));
  const filled = sheet.querySelector('[data-copy-filled]');
  if (filled) {
    filled.addEventListener('click', () => {
      let text = g.prompt;
      sheet.querySelectorAll('[data-var]').forEach((inp) => {
        const k = '{{' + inp.dataset.var + '}}';
        text = text.split(k).join(inp.value.trim() || k);
      });
      doCopy(text);
    });
  }
  sheet.querySelectorAll('[data-like]').forEach((b) => b.addEventListener('click', async () => {
    try {
      const d = await act('like', { gemId: g.id });
      b.classList.toggle('red', !!d.liked);
      const n = (getState().gems.find((x) => x.id === g.id) || {}).likes || 0;
      b.innerHTML = icon('heart') + ' 좋아요 ' + n;
      refresh();
    } catch (e) { toast(e.message); }
  }));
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
        '<div class="field"><label for="gRole">구분</label><select class="input" id="gRole"><option value="student">학생</option><option value="faculty">교원</option><option value="staff">운영·조교</option></select></div>' +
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
