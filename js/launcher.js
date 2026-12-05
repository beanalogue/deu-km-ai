import { esc, attr, icon, toast, copyText, aiBadge, roleBadge, fmtDate, catIcon, refresh } from './ui.js';
import { getState, act, trackGemRun } from './store.js';
import { openShare } from './qr.js';
import { googleServiceUrl, googleAccountNote, isGoogleServiceUrl } from './auth.js';

const GEM_URL = /^https:\/\/gemini\.google\.com\/(?:u\/\d+\/)?gem\//;
const GEMINI_HOME = 'https://gemini.google.com/app';

let hostEl = null;
let openId = null;
let escHandler = null;

function varsOf(prompt) {
  return Array.from(new Set((prompt.match(/\{\{([^}]+)\}\}/g) || []).map((v) => v.slice(2, -2))));
}

function questionsOf(g) {
  const raw = Array.isArray(g.questions) ? g.questions : String(g.questions || '').split(/\n+/);
  const list = raw.map((q) => String(q).trim()).filter(Boolean);
  if (list.length) return list.slice(0, 3);
  const vars = varsOf(g.prompt || '');
  const out = [];
  if (vars.length) out.push(vars[0] + '에 맞춰 예시로 한 번 보여 주세요');
  out.push('이 Gem을 처음 씁니다. 무엇을 넣으면 되는지 예시로 알려 주세요');
  out.push('결과를 표로 정리해 주세요');
  out.push('이 Gem으로 할 수 있는 일과 할 수 없는 일을 알려 주세요');
  return out.slice(0, 3);
}

function runLabelFor(g) {
  if (GEM_URL.test(g.link || '')) return 'Gemini Gem 바로 실행';
  if (g.link) return 'Gem 링크 열기';
  return '프롬프트 복사하고 Gemini 열기';
}

function hintFor(g) {
  if (GEM_URL.test(g.link || '')) return '@g.deu.ac.kr 계정으로 로그인되어 있어야 열립니다. 추천 질문은 복사해 대화창에 붙여 넣으면 됩니다.';
  if (g.link) return '이 Gem은 Gemini 밖의 도구로 연결됩니다. 새 창에서 열립니다.';
  return '아직 공식 Gem 링크가 없는 시연용 Gem입니다. 프롬프트를 자동으로 복사해 드리고 Gemini를 엽니다. Gemini에서 새 Gem을 만들고 지침 칸에 붙여 넣으세요.';
}

/* 이 Gem을 여는 주소 — 구글 서비스면 학교 계정으로 열리도록 바꿔 줍니다. */
function runUrlFor(g) {
  return googleServiceUrl(g.link || GEMINI_HOME);
}

/* 구글 링크일 때만 계정 안내 한 줄을 붙입니다. */
function accountHtmlFor(g) {
  if (!isGoogleServiceUrl(g.link || GEMINI_HOME)) return '';
  const note = googleAccountNote();
  return '<p class="gl-acct ' + note.tone + '">' + icon('google') + '<span>' + note.html + '</span></p>';
}

/* 프롬프트 블록.
   실제 Gem이 연결된 앱(isGem)은 Gem 안에 지침이 이미 들어 있어 실행에 프롬프트가 필요 없습니다.
   그래서 화면에는 크게 띄우지 않고 하단의 작은 '프롬프트 참고 보기' 접힘으로만 둡니다(시트 데이터는 백업용으로 그대로 유지).
   Gem 링크가 없는 앱은 예전처럼 프롬프트를 펼친 채 보여 주어 바로 복사해 쓸 수 있게 합니다. */
function promptSectionHtml(g, isGem) {
  const vars = varsOf(g.prompt || '');
  const promptHtml = esc(g.prompt || '').replace(/\{\{([^}]+)\}\}/g, '<span class="gl-var">{{$1}}</span>');
  const body =
    (isGem ? '<p class="gl-prompt-note">Gem에 지침이 이미 들어 있어 실행할 때는 필요하지 않습니다. 새 Gem을 만들거나 다른 AI로 옮길 때 쓰는 백업 원문입니다.</p>' : '') +
    '<pre class="prompt-box">' + promptHtml + '</pre>' +
    (vars.length
      ? '<div class="gl-vars">' + vars.map((v) => '<label>' + esc(v) + '<input class="input" data-gl-var="' + attr(v) + '" placeholder="' + esc(v) + '" /></label>').join('') + '</div>' +
        '<div class="gl-prompt-foot"><button class="btn sm" data-gl-copy-prompt>프롬프트 복사</button><button class="btn sm primary" data-gl-copy-filled>값 채워 복사</button></div>'
      : '<div class="gl-prompt-foot"><button class="btn sm" data-gl-copy-prompt>프롬프트 복사</button></div>') +
    (g.usage ? '<p class="gl-usage">' + esc(g.usage) + '</p>' : '');
  return '<details class="gl-prompt' + (isGem ? ' gl-prompt-backup' : '') + '"' + (isGem ? '' : ' open') + '>' +
    '<summary>' + icon('down') + (isGem ? '프롬프트 참고 보기' : '시스템 프롬프트') +
      '<span class="gl-count">' + (g.prompt || '').length.toLocaleString() + '자</span></summary>' +
    '<div class="gl-prompt-body">' + body + '</div>' +
  '</details>';
}

export function closeLauncher() {
  if (hostEl) { hostEl.remove(); hostEl = null; }
  if (escHandler) { document.removeEventListener('keydown', escHandler); escHandler = null; }
  openId = null;
}

export function openLauncher(id) {
  const g = getState().gems.find((x) => x.id === id);
  if (!g) return;
  if (openId === id && hostEl) { closeLauncher(); return; }
  closeLauncher();
  openId = id;

  const qs = questionsOf(g);
  const isGem = GEM_URL.test(g.link || '');
  const promptSection = promptSectionHtml(g, isGem);

  hostEl = document.createElement('div');
  hostEl.id = 'gemLauncher';
  hostEl.innerHTML =
    '<aside class="gl" role="dialog" aria-modal="false" aria-label="' + attr(g.title) + ' 실행 패널">' +
      '<div class="gl-head">' +
        '<span class="gl-ico" aria-hidden="true">' + catIcon(g.category) + '</span>' +
        '<div class="gl-headmain">' +
          '<div class="gl-badges">' +
            (g.official ? '<span class="badge green">공식 인증</span>' : '<span class="badge gray">' + esc(g.category) + '</span>') +
            aiBadge(g.aiStage) +
            (isGem ? '<span class="badge line">실제 Gem 연결</span>' : '') +
            (g.demo ? '<span class="badge gray">예시</span>' : '') +
            '<span class="badge line" data-gl-runs>실행 ' + (g.runs || 0) + '</span>' +
          '</div>' +
          '<h3>' + esc(g.title) + '</h3>' +
          '<p>' + esc(g.tagline || '') + '</p>' +
        '</div>' +
        '<button class="gl-x" data-gl-share aria-label="QR로 공유">' + icon('qr') + '</button>' +
        '<button class="gl-x" data-gl-close aria-label="닫기">' + icon('close') + '</button>' +
      '</div>' +
      '<div class="gl-body">' +
        '<a class="btn primary gl-run" data-gl-run href="' + attr(runUrlFor(g)) + '" target="_blank" rel="noopener noreferrer">' + icon('spark') + '<span>' + runLabelFor(g) + '</span>' + icon('external') + '</a>' +
        accountHtmlFor(g) +
        '<p class="gl-hint">' + esc(hintFor(g)) + '</p>' +
        '<h4 class="gl-sub">추천 질문</h4>' +
        qs.map((q) => '<button class="gl-q" data-gl-copy="' + attr(q) + '"><span>' + esc(q) + '</span>' + icon('copy') + '</button>').join('') +
        (isGem ? '' : promptSection) +
        '<div class="gl-foot">' +
          '<span>' + esc(g.author) + (g.role ? ' ' + roleBadge(g.role) : '') + ' · ' + fmtDate(g.createdAt, true) + '</span>' +
          '<button class="badge line gl-share" data-gl-share2>' + icon('qr') + ' QR 공유</button>' +
          '<button class="badge' + (getState().myLikes[g.id] ? ' red' : '') + ' gl-like" data-gl-like>' + icon('heart') + ' 좋아요 ' + (g.likes || 0) + '</button>' +
        '</div>' +
        (isGem ? promptSection : '') +
      '</div>' +
    '</aside>';

  document.body.appendChild(hostEl);

  const panel = hostEl.querySelector('.gl');

  hostEl.querySelector('[data-gl-close]').addEventListener('click', closeLauncher);
  hostEl.querySelector('[data-gl-share]').addEventListener('click', () => openShare(g.id));
  const share2 = hostEl.querySelector('[data-gl-share2]');
  if (share2) share2.addEventListener('click', () => openShare(g.id));

  hostEl.querySelector('[data-gl-run]').addEventListener('click', (e) => {
    // 열기 직전에 주소를 다시 계산합니다(다른 탭에서 로그인했을 수 있음).
    const a = e.currentTarget;
    a.href = runUrlFor(g);
    // 실제 Gem이든 시연용이든 실행으로 집계합니다(숫자는 시트 Gems.runs에 남음).
    trackGemRun(g.id).then((n) => {
      const el = hostEl && hostEl.querySelector('[data-gl-runs]');
      if (el) el.textContent = '실행 ' + n;
      // 목록 카드의 실행수도 함께 갱신
      document.querySelectorAll('[data-runs="' + g.id + '"]').forEach((c) => {
        c.innerHTML = icon('play') + n;
      });
    });
    // 링크 이동은 앵커 기본 동작에 맡기고, 시연용 Gem은 프롬프트를 함께 복사합니다.
    if (g.link) return;
    copyText(g.prompt || '').then((ok) => {
      toast(ok ? '프롬프트를 복사했습니다. Gemini 지침 칸에 붙여 넣으세요' : '프롬프트를 복사하지 못했습니다. 아래에서 직접 복사해 주세요');
    });
  });

  hostEl.querySelectorAll('[data-gl-copy]').forEach((b) => b.addEventListener('click', async () => {
    const ok = await copyText(b.dataset.glCopy);
    toast(ok ? '질문을 복사했습니다. Gemini 대화창에 붙여 넣으세요' : '복사하지 못했습니다');
  }));

  hostEl.querySelectorAll('[data-gl-copy-prompt]').forEach((b) => b.addEventListener('click', async () => {
    const ok = await copyText(g.prompt || '');
    toast(ok ? '프롬프트를 복사했습니다' : '복사하지 못했습니다');
  }));

  const filled = hostEl.querySelector('[data-gl-copy-filled]');
  if (filled) {
    filled.addEventListener('click', async () => {
      let text = g.prompt || '';
      hostEl.querySelectorAll('[data-gl-var]').forEach((inp) => {
        const k = '{{' + inp.dataset.glVar + '}}';
        text = text.split(k).join(inp.value.trim() || k);
      });
      const ok = await copyText(text);
      toast(ok ? '값을 채워 복사했습니다' : '복사하지 못했습니다');
    });
  }

  const like = hostEl.querySelector('[data-gl-like]');
  if (like) {
    like.addEventListener('click', async () => {
      try {
        const d = await act('like', { gemId: g.id });
        like.classList.toggle('red', !!d.liked);
        const n = (getState().gems.find((x) => x.id === g.id) || {}).likes || 0;
        like.innerHTML = icon('heart') + ' 좋아요 ' + n;
        refresh();
      } catch (e) { toast(e.message); }
    });
  }

  escHandler = (e) => { if (e.key === 'Escape') closeLauncher(); };
  document.addEventListener('keydown', escHandler);

  setTimeout(() => { const b = panel.querySelector('[data-gl-run]'); if (b) b.focus({ preventScroll: true }); }, 40);
}

document.addEventListener('pointerdown', (e) => {
  if (!hostEl) return;
  const t = e.target;
  if (hostEl.contains(t)) return;
  if (t.closest && t.closest('[data-open-gem]')) return;
  if (t.closest && t.closest('#modalRoot')) return; // 공유 시트 안을 누를 땐 런처를 유지
  closeLauncher();
});

/* 화면을 옮기면 런처는 닫습니다(다른 탭·동아리 공간으로 이동할 때 남지 않도록). */
window.addEventListener('hashchange', closeLauncher);
