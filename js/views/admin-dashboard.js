/* 📋 조교 관리 대시보드
   - 호실 예약 승인·반려 + 호실 추가·수정·숨김
   - 학생 문의 접수·상태 관리(접수됨/확인중/답변완료)
   - 이용 통계 대시보드 연결
   인증: 조교 PIN (기존 rooms 흐름과 동일) */
import { act, getState, getMe, isAdmin, adminLogin, setPin, getPin } from '../store.js';
import { esc, attr, icon, toast, openSheet, closeSheet, refresh, fmtDate } from '../ui.js';
import { openRoomManage } from './rooms.js';
import { openAdminStats } from './admin-stats.js';

/* ── 학생 문의 로컬 저장소 ──────────────────────────────────────────────── */
const LS_INQ = 'deu.km.hub.inquiries.v1';
const INQ_CATS = ['학사', '호실', '시스템', '기타'];
const INQ_STATUS = { received: '접수됨', checking: '확인중', answered: '답변완료' };
const INQ_BADGE = { received: 'badge ochre', checking: 'badge', answered: 'badge green' };

function getInqs() {
  try { return JSON.parse(localStorage.getItem(LS_INQ) || '[]'); } catch (e) { return []; }
}
function saveInqs(arr) {
  try { localStorage.setItem(LS_INQ, JSON.stringify(arr)); } catch (e) { /* ignore */ }
}
function createInq(p) {
  const inq = {
    id: 'inq-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
    category: p.category || '학사',
    title: p.title.trim(), body: p.body.trim(),
    name: p.name.trim(), contact: (p.contact || '').trim(),
    status: 'received', adminMemo: '',
    createdAt: new Date().toISOString(), answeredAt: '',
  };
  const arr = getInqs();
  arr.unshift(inq);
  saveInqs(arr);
  return inq;
}
function updateInq(id, updates) {
  const arr = getInqs();
  const i = arr.findIndex((x) => x.id === id);
  if (i < 0) return null;
  Object.assign(arr[i], updates);
  if (updates.status === 'answered' && !arr[i].answeredAt) arr[i].answeredAt = new Date().toISOString();
  saveInqs(arr);
  return arr[i];
}

/* ── 메인 렌더 ──────────────────────────────────────────────────────────── */
export function render(root, params) {
  const admin = isAdmin();
  const tab = (params && params.tab) || 'reservations';
  const s = getState();
  const pending = s.reservations.filter((r) => r.status === 'pending');
  const inqs = getInqs();
  const unread = inqs.filter((x) => x.status === 'received').length;

  root.innerHTML =
    '<div class="page-head">' +
      '<div><h1>📋 조교 관리 대시보드</h1><p>예약 승인·호실 관리 · 학생 문의 처리 · 이용 통계</p></div>' +
      (admin ? '<button class="btn" id="dashOut">' + icon('lock') + '조교 모드 종료</button>' : '') +
    '</div>' +

    (!admin
      ? adminLoginBlock() +
        '<hr class="rule" style="margin:20px 0" />' +
        '<section class="section">' +
          '<div class="section-head"><h2>' + icon('message') + ' 학생 문의하기</h2>' +
            '<span class="more">학사·호실·시스템 문의를 남겨 주세요</span></div>' +
          inquiryFormHtml() +
        '</section>'
      :
        dashTabsHtml(tab, pending.length, unread) +
        (tab === 'reservations' ? reservationsTabHtml(s, pending) : '') +
        (tab === 'inquiries' ? inquiriesAdminTabHtml(inqs) : '') +
        (tab === 'stats' ? statsTabHtml() : '')
    );

  /* ── 이벤트 연결 ── */
  if (admin) {
    const ao = root.querySelector('#dashOut');
    if (ao) ao.addEventListener('click', () => { setPin(''); toast('조교 모드를 종료했습니다'); refresh(); });

    if (tab === 'reservations') {
      const mr = root.querySelector('#dashManageRooms');
      if (mr) mr.addEventListener('click', openRoomManage);
      root.querySelectorAll('[data-approve]').forEach((b) => b.addEventListener('click', () => approveRes(b.dataset.approve)));
      root.querySelectorAll('[data-reject]').forEach((b) => b.addEventListener('click', () => openRejectSheet(b.dataset.reject)));
    }
    if (tab === 'inquiries') {
      root.querySelectorAll('[data-inq-id]').forEach((b) => b.addEventListener('click', () => {
        const inq = getInqs().find((x) => x.id === b.dataset.inqId);
        if (inq) openInqManage(inq);
      }));
      root.querySelectorAll('.inq-filter-btn').forEach((b) => b.addEventListener('click', () => {
        const status = b.dataset.status;
        root.querySelectorAll('.inq-filter-btn').forEach((x) => x.classList.toggle('on', x === b));
        root.querySelectorAll('[data-inq-id]').forEach((row) => {
          const inq = getInqs().find((x) => x.id === row.dataset.inqId);
          row.style.display = (!status || status === 'all' || (inq && inq.status === status)) ? '' : 'none';
        });
      }));
      const nib = root.querySelector('#dashNewInqBtn');
      if (nib) nib.addEventListener('click', () => openInqFormSheet());
    }
    if (tab === 'stats') {
      const sb = root.querySelector('#dashStatsBtn');
      if (sb) sb.addEventListener('click', openAdminStats);
    }
  } else {
    const pf = root.querySelector('#dashPinForm');
    if (pf) pf.addEventListener('submit', async (e) => {
      e.preventDefault();
      const pin = root.querySelector('#dashPin').value.trim();
      const ok = await adminLogin(pin);
      if (!ok) return toast('PIN이 맞지 않습니다');
      toast('조교 모드로 들어왔습니다'); refresh();
    });
    const iqf = root.querySelector('#inqForm');
    if (iqf) mountInquiryForm(root);
  }
}

/* ── 탭 스트립 ── */
function dashTabsHtml(tab, pendingCnt, unreadCnt) {
  const tabs = [
    { key: 'reservations', label: '예약·호실 승인', badge: pendingCnt },
    { key: 'inquiries', label: '학생 문의', badge: unreadCnt },
    { key: 'stats', label: '📊 통계', badge: 0 },
  ];
  return '<div class="subtabs">' +
    tabs.map((t) =>
      '<a href="#/admin?tab=' + t.key + '" class="' + (tab === t.key ? 'on' : '') + '">' +
      esc(t.label) +
      (t.badge ? ' <span class="badge ochre" style="font-size:10px;padding:0 5px">' + t.badge + '</span>' : '') +
      '</a>'
    ).join('') +
  '</div>';
}

/* ── 예약·호실 탭 ── */
function reservationsTabHtml(s, pending) {
  return '<div class="admin-bar">' + icon('shield') +
    '<div><b>학사 조교 모드</b> · 승인 대기 ' + pending.length + '건</div>' +
    '<button class="btn sm" id="dashManageRooms" style="margin-left:auto">호실 관리</button></div>' +
    (pending.length
      ? '<div class="rows" style="margin-bottom:16px">' +
        pending.map((r) => {
          const room = s.rooms.find((x) => x.id === r.roomId) || { no: '?', name: '' };
          return '<div class="res-row">' +
            '<span class="res-time">' + fmtDate(r.date) + '<b>' + esc(r.start) + '–' + esc(r.end) + '</b></span>' +
            '<span class="res-main"><strong>' + esc(room.no) + '호 · ' + esc(r.purpose) + '</strong>' +
            '<span>' + esc(r.applicant) + (r.dept ? ' · ' + esc(r.dept) : '') + (r.phone ? ' · ' + esc(r.phone) : '') + '</span></span>' +
            '<span style="display:flex;gap:6px;flex:none">' +
            '<button class="btn sm primary" data-approve="' + esc(r.id) + '">승인</button>' +
            '<button class="btn sm danger" data-reject="' + esc(r.id) + '">반려</button>' +
            '</span></div>';
        }).join('') + '</div>'
      : '<p class="small-note" style="margin:-4px 0 14px">승인 대기 중인 신청이 없습니다.</p>') +
    '<p class="small-note">호실 추가·수정·숨김은 오른쪽 상단 「호실 관리」에서 할 수 있습니다.</p>';
}

/* ── 학생 문의 관리 탭 (admin) ── */
function inquiriesAdminTabHtml(inqs) {
  const statusCount = (s) => inqs.filter((x) => x.status === s).length;
  const filterHtml = '<div class="chips" style="margin-bottom:12px">' +
    [['all', '전체 ' + inqs.length], ['received', '접수됨 ' + statusCount('received')], ['checking', '확인중 ' + statusCount('checking')], ['answered', '답변완료 ' + statusCount('answered')]].map(([v, l]) =>
      '<button class="chip inq-filter-btn' + (v === 'all' ? ' on' : '') + '" data-status="' + v + '">' + esc(l) + '</button>'
    ).join('') + '</div>';

  const listHtml = inqs.length
    ? '<div class="rows">' + inqs.map((inq) => inqRowHtml(inq)).join('') + '</div>'
    : '<div class="empty"><strong>접수된 문의가 없습니다</strong>학생들이 「문의하기」 버튼으로 접수할 수 있습니다.</div>';

  return filterHtml + listHtml +
    '<div style="margin-top:14px"><button class="btn" id="dashNewInqBtn">' + icon('plus') + '문의 직접 접수</button></div>';
}

function inqRowHtml(inq) {
  return '<button class="inq-row" data-inq-id="' + esc(inq.id) + '">' +
    '<div class="inq-main">' +
      '<div style="display:flex;gap:5px;align-items:center;margin-bottom:5px">' +
        '<span class="badge gray">' + esc(inq.category) + '</span>' +
        '<span class="' + (INQ_BADGE[inq.status] || 'badge') + '">' + esc(INQ_STATUS[inq.status] || inq.status) + '</span>' +
      '</div>' +
      '<strong>' + esc(inq.title) + '</strong>' +
      '<p>' + esc(inq.body) + '</p>' +
      '<div class="inq-meta">' +
        '<span>' + esc(inq.name) + '</span>' +
        (inq.contact ? '<span> · ' + esc(inq.contact) + '</span>' : '') +
        '<span> · ' + (inq.createdAt ? new Date(inq.createdAt).toLocaleDateString('ko-KR') : '') + '</span>' +
        (inq.adminMemo ? '<span class="badge line" style="font-size:10px;margin-left:4px">메모 있음</span>' : '') +
      '</div>' +
    '</div>' +
    icon('right') +
  '</button>';
}

/* ── 통계 탭 ── */
function statsTabHtml() {
  return '<div class="guide-hero">' +
    '<h2>📊 이용 통계</h2>' +
    '<p>Gem 실행·좋아요·카테고리·신분별 현황과 CSV 다운로드를 확인합니다.</p>' +
  '</div>' +
  '<button class="btn primary" id="dashStatsBtn">' + icon('layers') + '통계 대시보드 열기</button>';
}

/* ── 조교 PIN 로그인 블록 (미인증 시) ── */
function adminLoginBlock() {
  return '<div class="auth-box">' +
    '<div class="auth-top">' +
      '<span class="auth-pic ph">' + icon('lock') + '</span>' +
      '<div class="auth-main"><strong>학사 조교 전용 · 조교 PIN 로그인</strong><span>예약 승인·반려·호실 관리·문의 처리</span></div>' +
    '</div>' +
    '<form class="form" id="dashPinForm" style="margin-top:14px">' +
      '<div class="field"><label for="dashPin">조교 PIN</label>' +
        '<input class="input" id="dashPin" type="password" inputmode="numeric" autocomplete="off" placeholder="4자리" /></div>' +
      '<p class="small-note">PIN은 학과사무실에서 받습니다. 2단계에서 학교 계정 인증으로 전환 예정입니다.</p>' +
      '<div class="form-foot"><button class="btn primary">' + icon('right') + '조교 모드 진입</button></div>' +
    '</form>' +
  '</div>';
}

/* ── 학생 문의 접수 폼 HTML ── */
function inquiryFormHtml() {
  const me = getMe();
  return '<form class="form" id="inqForm">' +
    '<div class="field"><label for="inqCat">문의 유형</label>' +
      '<select class="input" id="inqCat">' + INQ_CATS.map((c) => '<option>' + esc(c) + '</option>').join('') + '</select>' +
    '</div>' +
    '<div class="field"><label for="inqTitle">제목</label>' +
      '<input class="input" id="inqTitle" required maxlength="80" placeholder="예: 졸업 학점 계산 문의" /></div>' +
    '<div class="field"><label for="inqBody">내용</label>' +
      '<textarea class="input" id="inqBody" required maxlength="1000" rows="4" placeholder="궁금하신 내용을 자세히 적어 주세요"></textarea></div>' +
    '<div class="grid-2">' +
      '<div class="field"><label for="inqName">이름</label>' +
        '<input class="input" id="inqName" required value="' + attr(me.name || '') + '" placeholder="홍길동" /></div>' +
      '<div class="field"><label for="inqContact">연락처 <span class="hint">선택</span></label>' +
        '<input class="input" id="inqContact" placeholder="010-0000-0000" /></div>' +
    '</div>' +
    '<p class="small-note">문의 내용은 조교에게 전달되며 접수·확인·답변 상태로 관리됩니다. 개인정보는 처리 목적 외에 쓰이지 않습니다.</p>' +
    '<div class="form-foot"><button class="btn primary block">' + icon('check') + '문의 접수하기</button></div>' +
  '</form>';
}

function mountInquiryForm(root) {
  const form = root.querySelector('#inqForm');
  if (!form) return;
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const title = form.querySelector('#inqTitle').value.trim();
    const body = form.querySelector('#inqBody').value.trim();
    const name = form.querySelector('#inqName').value.trim();
    if (!title || !body || !name) return toast('제목·내용·이름을 모두 입력해 주세요');
    createInq({
      category: form.querySelector('#inqCat').value,
      title, body, name,
      contact: form.querySelector('#inqContact').value.trim(),
    });
    toast('문의가 접수됐습니다. 조교가 확인 후 처리합니다.');
    form.reset();
  });
}

/* ── 문의 접수 시트 (조교용 직접 접수) ── */
function openInqFormSheet() {
  const me = getMe();
  const body =
    '<form class="form" id="inqSheetForm">' +
    '<div class="field"><label for="isqCat">문의 유형</label>' +
      '<select class="input" id="isqCat">' + INQ_CATS.map((c) => '<option>' + esc(c) + '</option>').join('') + '</select></div>' +
    '<div class="field"><label for="isqTitle">제목</label>' +
      '<input class="input" id="isqTitle" required maxlength="80" placeholder="제목" /></div>' +
    '<div class="field"><label for="isqBody">내용</label>' +
      '<textarea class="input" id="isqBody" required rows="4"></textarea></div>' +
    '<div class="grid-2">' +
      '<div class="field"><label for="isqName">이름</label>' +
        '<input class="input" id="isqName" required value="' + attr(me.name || '') + '" /></div>' +
      '<div class="field"><label for="isqContact">연락처</label>' +
        '<input class="input" id="isqContact" /></div>' +
    '</div>' +
    '<div class="form-foot"><button type="button" class="btn" data-close>취소</button><button class="btn primary">접수</button></div>' +
    '</form>';
  const sheet = openSheet({ title: '문의 직접 접수', sub: '조교 대신 접수', body });
  sheet.querySelector('#inqSheetForm').addEventListener('submit', (e) => {
    e.preventDefault();
    createInq({
      category: sheet.querySelector('#isqCat').value,
      title: sheet.querySelector('#isqTitle').value.trim(),
      body: sheet.querySelector('#isqBody').value.trim(),
      name: sheet.querySelector('#isqName').value.trim(),
      contact: sheet.querySelector('#isqContact').value.trim(),
    });
    closeSheet();
    toast('접수됐습니다');
    refresh();
  });
}

/* ── 문의 처리 시트 (조교용) ── */
function openInqManage(inq) {
  let selectedStatus = inq.status;
  const body =
    '<div class="gd-meta">' +
      '<span class="badge gray">' + esc(inq.category) + '</span>' +
      '<span class="' + (INQ_BADGE[inq.status] || 'badge') + '">' + esc(INQ_STATUS[inq.status] || inq.status) + '</span>' +
    '</div>' +
    '<p class="desc" style="font-size:13.5px;white-space:pre-wrap">' + esc(inq.body) + '</p>' +
    '<div class="kv"><span>이름</span><b>' + esc(inq.name) + '</b></div>' +
    (inq.contact ? '<div class="kv"><span>연락처</span><b>' + esc(inq.contact) + '</b></div>' : '') +
    '<div class="kv"><span>접수일</span><b>' + (inq.createdAt ? new Date(inq.createdAt).toLocaleString('ko-KR') : '-') + '</b></div>' +
    (inq.answeredAt ? '<div class="kv"><span>처리일</span><b>' + new Date(inq.answeredAt).toLocaleString('ko-KR') + '</b></div>' : '') +
    '<form class="form" id="inqManageForm" style="margin-top:16px">' +
      '<div class="field"><label>상태 변경</label>' +
        '<div class="chips">' +
        Object.entries(INQ_STATUS).map(([v, l]) =>
          '<button type="button" class="chip' + (inq.status === v ? ' on' : '') + '" data-inq-status="' + v + '">' + esc(l) + '</button>'
        ).join('') +
        '</div></div>' +
      '<div class="field"><label for="inqMemo">조교 메모 <span class="hint">학생에게는 보이지 않습니다</span></label>' +
        '<textarea class="input" id="inqMemo" rows="3" placeholder="처리 내용, 답변 메모...">' + attr(inq.adminMemo || '') + '</textarea></div>' +
      '<div class="form-foot"><button type="button" class="btn" data-close>취소</button><button class="btn primary">저장</button></div>' +
    '</form>';

  const sheet = openSheet({ title: esc(inq.title), sub: esc(inq.name) + ' · ' + esc(inq.category), body });

  sheet.querySelectorAll('[data-inq-status]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sheet.querySelectorAll('[data-inq-status]').forEach((b) => b.classList.toggle('on', b === btn));
      selectedStatus = btn.dataset.inqStatus;
    });
  });

  sheet.querySelector('#inqManageForm').addEventListener('submit', (e) => {
    e.preventDefault();
    updateInq(inq.id, { status: selectedStatus, adminMemo: sheet.querySelector('#inqMemo').value.trim() });
    closeSheet();
    toast('저장했습니다');
    refresh();
  });
}

/* ── 예약 승인 ── */
async function approveRes(id) {
  try {
    await act('admin.decide', { id, status: 'approved', memo: '', pin: getPin() });
    toast('승인했습니다');
    refresh();
  } catch (e) { toast(e.message); }
}

/* ── 예약 반려 시트 ── */
function openRejectSheet(id) {
  const body =
    '<form class="form" id="rjForm"><div class="field"><label for="rjMemo">반려 사유</label>' +
    '<input class="input" id="rjMemo" placeholder="예: 같은 시간 교실 회의가 있습니다" /></div>' +
    '<div class="form-foot"><button type="button" class="btn" data-close>취소</button><button class="btn danger">반려</button></div></form>';
  const sheet = openSheet({ title: '예약 반려', sub: '신청자에게 사유가 표시됩니다', body });
  sheet.querySelector('#rjForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const memo = sheet.querySelector('#rjMemo').value.trim();
    closeSheet();
    try {
      await act('admin.decide', { id, status: 'rejected', memo, pin: getPin() });
      toast('반려했습니다');
      refresh();
    } catch (err) { toast(err.message); }
  });
}
