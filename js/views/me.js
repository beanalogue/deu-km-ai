import { getMe, setMe, getMode, getState, resetLocal, isAdmin, setPin } from '../store.js';
import { esc, attr, icon, toast, openSheet, closeSheet, refresh } from '../ui.js';
import { GRADES } from '../seed.js';

export function openMe() {
  const me = getMe();
  const s = getState();
  const live = getMode() === 'live';
  const body =
    '<form class="form" id="meForm">' +
      '<div class="field"><label for="meName">이름 <span class="hint">예약·글에 표시됩니다</span></label>' +
        '<input class="input" id="meName" value="' + attr(me.name) + '" placeholder="예: 홍길동" /></div>' +
      '<div class="grid-2">' +
        '<div class="field"><label for="meRole">구분</label><select class="input" id="meRole">' +
          '<option value="student"' + (me.role === 'student' ? ' selected' : '') + '>학생</option>' +
          '<option value="faculty"' + (me.role === 'faculty' ? ' selected' : '') + '>교원</option>' +
          '<option value="staff"' + (me.role === 'staff' ? ' selected' : '') + '>운영·조교</option>' +
        '</select></div>' +
        '<div class="field"><label for="meGrade">학년</label><select class="input" id="meGrade">' +
          GRADES.map((g) => '<option' + (me.grade === g ? ' selected' : '') + '>' + g + '</option>').join('') +
        '</select></div>' +
      '</div>' +
      '<div class="form-foot"><button class="btn primary">저장</button></div>' +
    '</form>' +

    '<h4 class="sec">연결 상태</h4>' +
    '<div class="kv"><span>데이터</span><b>' + (live ? 'Google Sheets 연동' : '이 브라우저에만 저장') + '</b></div>' +
    '<div class="kv"><span>마지막 동기화</span><b>' + (s.meta && s.meta.updatedAt ? new Date(s.meta.updatedAt).toLocaleString('ko-KR') : '-') + '</b></div>' +
    '<div class="kv"><span>조교 모드</span><b>' + (isAdmin() ? '켜짐' : '꺼짐') + '</b></div>' +
    (live ? '' : '<div class="alert warn" style="margin-top:12px"><span>' + icon('info') + '</span><div>지금은 <b>체험 모드</b>입니다. 등록한 Gem·예약은 이 기기에만 남고 다른 사람에게 보이지 않습니다.</div></div>') +

    '<h4 class="sec">데이터</h4>' +
    '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
      '<button class="btn sm" id="expBtn">' + icon('download') + 'JSON 내보내기</button>' +
      '<button class="btn sm" id="resetBtn">' + icon('refresh') + '체험 데이터 초기화</button>' +
      (isAdmin() ? '<button class="btn sm" id="pinOut">조교 모드 끄기</button>' : '') +
    '</div>' +

    '<h4 class="sec">이 허브에 대하여</h4>' +
    '<p class="desc" style="font-size:13px">동의대학교 한의과대학 AI 앱스토어 1단계 프로토타입입니다. Gem 공유와 랭킹, 교실 자료실, 학년 라운지, 동아리 신청, 호실 예약·조교 승인, 기능 제안을 한 곳에서 다룹니다.<br /><br />' +
    '2단계에서는 @g.deu.ac.kr Google 로그인과 권한 관리로 바뀌고, 학교 공지·학사 규정을 실시간으로 읽는 챗봇으로 확장합니다.</p>' +
    '<div class="kv"><span>문의</span><b>학과사무실 051-890-3305</b></div>' +
    '<div class="kv"><span>운영</span><b>동의대 한의과대학 AI 허브</b></div>' +
    '<p class="small-note" style="margin-top:10px">이름·연락처는 예약 승인과 동아리 안내에만 쓰입니다. 체험 모드에서는 서버로 전송되지 않습니다.</p>';

  const sheet = openSheet({ title: '내 정보 · 설정', sub: '이름·학년·연결 상태', body });

  sheet.querySelector('#meForm').addEventListener('submit', (e) => {
    e.preventDefault();
    setMe({
      name: sheet.querySelector('#meName').value.trim(),
      role: sheet.querySelector('#meRole').value,
      grade: sheet.querySelector('#meGrade').value,
    });
    closeSheet(); toast('저장했습니다'); refresh();
  });

  sheet.querySelector('#expBtn').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(getState(), null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'deu-km-ai-hub-' + new Date().toISOString().slice(0, 10) + '.json';
    a.click();
    URL.revokeObjectURL(a.href);
    toast('내보냈습니다');
  });
  sheet.querySelector('#resetBtn').addEventListener('click', () => {
    if (!confirm('이 브라우저에 저장한 체험 데이터를 처음 상태로 되돌립니다. 계속할까요?')) return;
    resetLocal(); closeSheet(); toast('초기화했습니다'); refresh();
  });
  const po = sheet.querySelector('#pinOut');
  if (po) po.addEventListener('click', () => { setPin(''); closeSheet(); toast('조교 모드를 껐습니다'); refresh(); });
}
