import { AIAS } from '../seed.js';
import { esc, icon, toast, copyText, openSheet, closeSheet } from '../ui.js';

const LS_CHECKS = 'deu.km.hub.checks.v1';

const CHECKS = [
  '이 시험에 적용할 AIAS 단계를 정했다.',
  '허용 도구·용도·학생이 직접 해야 할 부분을 공지했다.',
  'AI 사용 표시 방법을 안내했다.',
  '시험 전 DOOR·강의 공지로 미리 알리고, 시작 직전 구두로 한 번 더 안내했다.',
  '장애학생 보조공학기기 등 예외가 필요한 학생을 확인했다.',
];

const STUDENT_NOTICE =
  '담당 교수가 허용한 경우를 제외하고, 이 시험에서는 ChatGPT·Gemini·Copilot 등 생성형 AI와 번역·문법 교정·요약·검색 도구를 사용할 수 없습니다. 위반 시 「시험질서유지및부정행위처리규정」에 따라 부정행위로 처리됩니다. AI·디지털기기 사용 가능 범위가 궁금하면 시험 전에 담당 교수에게 문의하십시오.';

export function render(root) {
  const saved = readChecks();
  root.innerHTML =
    '<div class="page-head"><div><h1>AI 가이드</h1><p>동의대 교육혁신원 AX교육센터 자료와 AIAS 5단계를 기준으로 정리했습니다.</p></div></div>' +

    '<div class="guide-hero"><h2>기말고사 AI 사용, 시험 전에 확인하세요</h2>' +
      '<p>2026학년도 2학기 기말고사부터 「AI·디지털기기 부정 사용 방지를 위한 시험 운영 안내」가 적용됩니다. 대면·온라인·재택 시험 모두 같은 원칙입니다.</p></div>' +

    '<div class="alert info"><span>' + icon('shield') + '</span><div><strong>핵심 원칙 3가지</strong>' +
      '① 별도로 허용하지 않으면 시험 중 AI·디지털기기 사용은 금지입니다.<br />' +
      '② 허용한다면 무엇을 어디까지 쓸 수 있는지 시험 전에 구체적으로 알립니다.<br />' +
      '③ AI·디지털기기를 이용한 부정행위도 기존 규정으로 처리합니다.</div></div>' +

    '<section class="section"><div class="section-head"><h2>AIAS 5단계</h2><span class="more">AI Assessment Scale</span></div>' +
      '<div class="table-wrap"><table class="aias"><thead><tr><th>단계</th><th>구분</th><th>학생에게 허용되는 범위</th><th>적합한 평가 예</th></tr></thead><tbody>' +
        AIAS.map((a) => '<tr><td>' + a.stage + '</td><td><b style="display:block;color:var(--ink)">' + esc(a.group) + '</b>' + esc(a.name) + '</td><td>' + esc(a.allow) + '</td><td>' + esc(a.example) + '</td></tr>').join('') +
      '</tbody></table></div>' +
      '<p class="small-note" style="margin-top:8px">출처: 동의대학교 교육혁신원 AX교육센터 『AI·디지털기기 부정 사용 방지를 위한 시험 운영 안내』(교수자용).</p>' +
    '</section>' +

    '<section class="section"><div class="section-head"><h2>시험 전 체크리스트</h2><button class="more" id="resetChk">초기화</button></div>' +
      '<div class="checklist">' + CHECKS.map((c, i) => '<label><input type="checkbox" data-chk="' + i + '"' + (saved[i] ? ' checked' : '') + ' />' + esc(c) + '</label>').join('') + '</div>' +
      '<p class="small-note" style="margin-top:8px">교수자용 점검 항목입니다. 체크 상태는 이 브라우저에만 저장됩니다.</p>' +
    '</section>' +

    '<section class="section"><div class="section-head"><h2>부정행위 적발 시 조치</h2><span class="more">의심과 확인을 구분</span></div>' +
      '<div class="steps">' +
        '<div class="step"><b>1단계 · 의심</b>주의를 주고 계속 관찰합니다. 기기, 시각, 행동을 사실대로 기록합니다.</div>' +
        '<div class="step"><b>2단계 · 확인</b>시험을 중지하고 증거를 확보합니다. 기기 내용은 학생 입회와 동의 아래 확인하고, 부정행위 사실 확인서에 확인(서명)을 받습니다.</div>' +
        '<div class="step"><b>3단계 · 성적 처리</b>확인된 경우 해당 교과목 성적은 F(0점) 처리하며, 소명 기회를 부여합니다.</div>' +
        '<div class="step"><b>4단계 · 진상조사위원회</b>필요하면 발생일로부터 14일 이내 교무처장에게 신고서를 제출하고, 학장을 위원장으로 위원회를 구성합니다.</div>' +
      '</div>' +
    '</section>' +

    '<section class="section"><div class="section-head"><h2>학생 안내 문구 예시</h2><button class="more" id="copyNotice">복사</button></div>' +
      '<div class="card pad"><p class="desc" id="noticeText">' + esc(STUDENT_NOTICE) + '</p>' +
      '<p class="small-note" style="margin-top:10px">과목과 평가 방식에 맞게 고쳐 DOOR 공지나 시험 안내에 쓰세요.</p></div>' +
    '</section>' +

    '<section class="section"><div class="section-head"><h2>동의대 AI 윤리 원칙</h2></div>' +
      '<div class="card pad"><ul class="desc" style="margin:0;padding-left:18px">' +
        '<li><b>환자 정보는 입력하지 않습니다.</b> 이름·등록번호·연락처·상세 증례가 포함된 내용은 어떤 AI에도 넣지 않습니다.</li>' +
        '<li><b>미공개 연구 데이터는 올리지 않습니다.</b> 심사 중 논문, 특허 출원 전 자료, IRB 진행 중 데이터가 해당합니다.</li>' +
        '<li><b>출처를 표시합니다.</b> AI가 만든 초안을 그대로 제출하지 않고, 사용한 도구와 범위를 밝힙니다.</li>' +
        '<li><b>저작권을 지킵니다.</b> 교재·기출·강의자료를 AI에 올릴 때 공개 가능 여부를 먼저 확인합니다.</li>' +
        '<li><b>최종 판단은 사람이 합니다.</b> 규정·진단·처방에 관한 답은 원문과 담당자에게 다시 확인합니다.</li>' +
      '</ul></div>' +
    '</section>' +

    '<section class="section"><div class="section-head"><h2>@g.deu.ac.kr Gemini 활용 팁</h2></div>' +
      '<div class="two-col">' +
        '<div class="card pad"><h3 style="margin:0 0 6px;font-size:14.5px">Gem으로 반복 작업 줄이기</h3>' +
          '<p class="desc" style="font-size:13px">자주 쓰는 지침은 Gem으로 저장해 두면 매번 프롬프트를 붙이지 않아도 됩니다. 앱스토어의 Gem을 복사해 내 Gem으로 만들 수 있습니다.</p></div>' +
        '<div class="card pad"><h3 style="margin:0 0 6px;font-size:14.5px">NotebookLM으로 자료 묶기</h3>' +
          '<p class="desc" style="font-size:13px">강의자료·논문을 소스로 올리면 그 안에서만 답하는 노트북이 됩니다. 출처가 표시되므로 시험 대비에 안전합니다.</p></div>' +
        '<div class="card pad"><h3 style="margin:0 0 6px;font-size:14.5px">공유 범위 확인</h3>' +
          '<p class="desc" style="font-size:13px">Gem 링크를 공유할 때는 학교 계정 공개 범위를 확인하세요. 외부 공개 링크는 개인정보가 없는 것만.</p></div>' +
        '<div class="card pad"><h3 style="margin:0 0 6px;font-size:14.5px">모르면 학과로</h3>' +
          '<p class="desc" style="font-size:13px">학사 규정 해석은 학과사무실(202호, 051-890-3305·3306), AI 시험 운영은 AX교육센터(051-890-4427)로 문의하세요.</p></div>' +
      '</div>' +
    '</section>' +

    '<div class="alert warn"><span>' + icon('info') + '</span><div><strong>학생 캠페인</strong>2026. 11. 26.(목) ~ 12. 11.(금) AI 학습윤리 자율 준수 챌린지 <b>#AIOFFCampusWeekDongeui</b>가 진행 중입니다.</div></div>' +
    '<p class="small-note">문의 · 교육혁신원 AX교육센터 051-890-4427 · 학과사무실 051-890-3305·3306</p>';

  root.querySelectorAll('[data-chk]').forEach((c) => c.addEventListener('change', () => {
    const cur = readChecks();
    cur[c.dataset.chk] = c.checked;
    localStorage.setItem(LS_CHECKS, JSON.stringify(cur));
  }));
  const rs = root.querySelector('#resetChk');
  if (rs) rs.addEventListener('click', () => { localStorage.removeItem(LS_CHECKS); toast('체크를 초기화했습니다'); location.reload(); });
  const cn = root.querySelector('#copyNotice');
  if (cn) cn.addEventListener('click', async () => {
    const ok = await copyText(STUDENT_NOTICE);
    toast(ok ? '안내 문구를 복사했습니다' : '복사하지 못했습니다');
  });
}

function readChecks() {
  try { return JSON.parse(localStorage.getItem(LS_CHECKS)) || {}; } catch (e) { return {}; }
}
