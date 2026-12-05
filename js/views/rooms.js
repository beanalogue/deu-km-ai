import { act, getState, getMe, isAdmin, adminLogin, setPin, getPin } from '../store.js';
import { esc, attr, icon, toast, openSheet, closeSheet, refresh, todayStr, addDays, dowOf, fmtDate, deptFor, purposeExample } from '../ui.js';
import { reservedChip } from '../cards.js';

let selectedDate = todayStr();
let unsub = null;

const START_HOURS = [9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20];
const pad = (n) => String(n).padStart(2, '0');

export function render(root, params) {
  const s = getState();
  const me = getMe();
  if (params && params.room) selectedDate = todayStr();
  const focusRoom = params && params.room;

  const res = s.reservations.filter((r) => r.status !== 'rejected');
  const dayRes = res.filter((r) => r.date === selectedDate);
  const mine = s.reservations.filter((r) => me.name && r.applicant === me.name && r.date >= todayStr()).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
  const pending = s.reservations.filter((r) => r.status === 'pending');

  const dates = Array.from({ length: 14 }, (_, i) => addDays(todayStr(), i));
  const admin = isAdmin();

  root.innerHTML =
    '<div class="page-head"><div><h1>한의학관 호실 예약</h1><p>204·205·313호를 신청하고, 학사 조교가 승인합니다. 202호는 학사 문의 창구입니다.</p></div>' +
      (admin
        ? '<button class="btn" id="adminOut">' + icon('lock') + '조교 모드 종료</button>'
        : '<button class="btn" id="adminIn">' + icon('lock') + '조교 모드</button>') +
    '</div>' +
    (admin
      ? '<div class="admin-bar">' + icon('shield') + '<div><b>학사 조교 모드</b> · 승인 대기 ' + pending.length + '건</div>' +
        '<button class="btn sm" id="manageRooms" style="margin-left:auto">호실 관리</button></div>' +
        (pending.length
          ? '<div class="rows" style="margin-bottom:16px">' + pending.map((r) => {
              const room = s.rooms.find((x) => x.id === r.roomId) || { no: '?', name: '' };
              return '<div class="res-row"><span class="res-time">' + fmtDate(r.date) + '<b>' + esc(r.start) + '–' + esc(r.end) + '</b></span>' +
                '<span class="res-main"><strong>' + esc(room.no) + '호 · ' + esc(r.purpose) + '</strong><span>' + esc(r.applicant) + (r.dept ? ' · ' + esc(r.dept) : '') + (r.phone ? ' · ' + esc(r.phone) : '') + '</span></span>' +
                '<span style="display:flex;gap:6px;flex:none">' +
                '<button class="btn sm primary" data-approve="' + esc(r.id) + '">승인</button>' +
                '<button class="btn sm danger" data-reject="' + esc(r.id) + '">반려</button></span></div>';
            }).join('') + '</div>'
          : '<p class="small-note" style="margin:-4px 0 14px">승인 대기 중인 신청이 없습니다.</p>')
      : '') +
    '<div class="date-strip" role="tablist" aria-label="날짜 선택">' +
      dates.map((d) => {
        const n = res.filter((r) => r.date === d).length;
        return '<button class="date-chip' + (d === selectedDate ? ' on' : '') + (d === todayStr() ? ' today' : '') + (dowOf(d) === '일' ? ' sun' : '') + '" data-date="' + d + '" role="tab">' +
          '<span>' + dowOf(d) + '</span><b>' + Number(d.slice(8)) + '</b><small>' + (n ? '예약 ' + n : '여유') + '</small></button>';
      }).join('') +
    '</div>' +
    '<p class="small-note" style="margin:2px 0 12px">' + fmtDate(selectedDate, true) + ' (' + dowOf(selectedDate) + ') · 1시간 단위 · 승인 후 확정</p>' +
    s.rooms.map((room) => {
      const taken = dayRes.filter((r) => r.roomId === room.id);
      if (!room.active) {
        return '<div class="room-card"><div class="room-card-head"><span class="room-no">' + esc(room.no) + '</span>' +
          '<span class="room-info"><strong>' + esc(room.name) + '</strong><span>' + esc(room.floor) + ' · ' + esc(room.hours) + '</span></span>' +
          '<span class="badge gray">예약 대상 아님</span></div>' +
          '<div class="room-card-body"><p class="small-note" style="margin:0">' + esc(room.note || '') + '</p></div></div>';
      }
      const slots = START_HOURS.map((h) => {
        const start = pad(h) + ':00';
        const end = pad(h + 1) + ':00';
        const hit = taken.find((r) => r.start < end && start < r.end);
        const isMine = hit && me.name && hit.applicant === me.name;
        const past = selectedDate === todayStr() && h <= new Date().getHours();
        const cls = hit ? (isMine ? 'slot mine' : 'slot taken') : past ? 'slot past' : 'slot';
        const label = hit ? (isMine ? '내 신청' : '마감') : start;
        return '<button class="' + cls + '" data-slot="' + start + '" data-room="' + esc(room.id) + '"' + (hit || past ? ' disabled' : '') + ' title="' + esc(start) + '–' + esc(end) + '">' + label + '</button>';
      }).join('');
      return '<div class="room-card" id="rc-' + esc(room.id) + '">' +
        '<div class="room-card-head"><span class="room-no">' + esc(room.no) + '<br /><span style="font-size:9.5px;font-weight:500;color:var(--muted)">' + esc(room.floor) + '</span></span>' +
        '<span class="room-info"><strong>' + esc(room.name) + '</strong><span>정원 ' + (room.capacity || '-') + '명 · ' + esc(room.hours) + '</span>' +
        '<span style="display:block;font-size:11.5px;color:var(--faint)">' + esc(room.note || '') + '</span></span>' +
        (taken.length ? '<span class="badge ochre">' + taken.length + '건</span>' : '<span class="badge green">전체 여유</span>') + '</div>' +
        '<div class="room-card-body"><div class="slots">' + slots + '</div></div></div>';
    }).join('') +
    '<section class="section"><div class="section-head"><h2>' + icon('calendar') + ' 내 예약</h2><span class="more">' + (me.name ? esc(me.name) : '이름을 설정하면 내 예약이 보입니다') + '</span></div>' +
      (mine.length
        ? '<div class="rows">' + mine.map((r) => {
            const room = s.rooms.find((x) => x.id === r.roomId) || { no: '?', name: '' };
            return '<div class="res-row"><span class="res-time">' + fmtDate(r.date) + '<b>' + esc(r.start) + '–' + esc(r.end) + '</b></span>' +
              '<span class="res-main"><strong>' + esc(room.no) + '호 ' + esc(room.name) + '</strong><span>' + esc(r.purpose) + '</span>' +
              (r.status === 'rejected' && r.memo ? '<span style="color:var(--danger)">사유: ' + esc(r.memo) + '</span>' : '') + '</span>' +
              '<span>' + reservedChip(r.status) + '</span></div>';
          }).join('') + '</div>'
        : '<div class="empty"><strong>예약 내역이 없습니다</strong>' + (me.name ? '위 시간표에서 원하는 칸을 누르면 신청할 수 있습니다.' : '오른쪽 위 사람 아이콘에서 이름을 먼저 설정해 주세요.') + '</div>') +
    '</section>' +
    '<p class="small-note">예약 규칙 · 같은 시간 중복 신청 불가 · 사용 30분 전까지 취소(조교 문의) · 사용 후 정리 필수</p>';

  root.querySelectorAll('[data-date]').forEach((b) => b.addEventListener('click', () => { selectedDate = b.dataset.date; refresh(); }));
  root.querySelectorAll('[data-slot]').forEach((b) => b.addEventListener('click', () => {
    const room = s.rooms.find((x) => x.id === b.dataset.room);
    openReserveForm(room, selectedDate, b.dataset.slot);
  }));
  const ai = root.querySelector('#adminIn');
  if (ai) ai.addEventListener('click', openAdminLogin);
  const ao = root.querySelector('#adminOut');
  if (ao) ao.addEventListener('click', () => { setPin(''); toast('조교 모드를 종료했습니다'); refresh(); });
  const mr = root.querySelector('#manageRooms');
  if (mr) mr.addEventListener('click', openRoomManage);
  root.querySelectorAll('[data-approve]').forEach((b) => b.addEventListener('click', () => decide(b.dataset.approve, 'approved')));
  root.querySelectorAll('[data-reject]').forEach((b) => b.addEventListener('click', () => openReject(b.dataset.reject)));

  if (focusRoom) {
    const el = root.querySelector('#rc-' + focusRoom);
    if (el) setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'center' }), 120);
  }
}

async function decide(id, status, memo) {
  try {
    await act('admin.decide', { id, status, memo: memo || '', pin: getPin() });
    toast(status === 'approved' ? '승인했습니다' : '반려했습니다');
    refresh();
  } catch (e) { toast(e.message); }
}

function openReject(id) {
  const body =
    '<form class="form" id="rjForm"><div class="field"><label for="rjMemo">반려 사유</label>' +
    '<input class="input" id="rjMemo" placeholder="예: 같은 시간 교실 회의가 있습니다" /></div>' +
    '<div class="form-foot"><button type="button" class="btn" data-close>취소</button><button class="btn danger">반려</button></div></form>';
  const sheet = openSheet({ title: '예약 반려', sub: '신청자에게 사유가 표시됩니다', body });
  sheet.querySelector('#rjForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    closeSheet();
    await decide(id, 'rejected', sheet.querySelector('#rjMemo').value.trim());
  });
}

function openAdminLogin() {
  const body =
    '<form class="form" id="pinForm"><div class="field"><label for="pin">조교 PIN</label>' +
    '<input class="input" id="pin" type="password" inputmode="numeric" autocomplete="off" placeholder="4자리" /></div>' +
    '<p class="small-note">승인·반려·호실 관리는 학사 조교만 사용합니다. 2단계에서는 학교 계정 로그인으로 바뀝니다.</p>' +
    '<div class="form-foot"><button type="button" class="btn" data-close>취소</button><button class="btn primary">들어가기</button></div></form>';
  const sheet = openSheet({ title: '학사 조교 모드', sub: '예약 승인과 호실을 관리합니다', body });
  sheet.querySelector('#pinForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const pin = sheet.querySelector('#pin').value.trim();
    const ok = await adminLogin(pin);
    if (!ok) return toast('PIN이 맞지 않습니다');
    closeSheet(); toast('조교 모드로 들어왔습니다'); refresh();
  });
}

function openReserveForm(room, date, start) {
  const me = getMe();
  const endOptions = [1, 2, 3, 4].map((n) => {
    const h = Number(start.slice(0, 2)) + n;
    if (h > 21) return '';
    return '<option value="' + pad(h) + ':00"' + (n === 1 ? ' selected' : '') + '>' + pad(h) + ':00</option>';
  }).join('');
  const body =
    '<div class="gd-meta"><span class="badge green">' + esc(room.no) + '호</span><span class="badge line">' + esc(room.name) + '</span>' +
    '<span class="badge gray">' + fmtDate(date, true) + ' ' + esc(start) + '–</span></div>' +
    '<form class="form" id="resForm">' +
      '<div class="grid-2">' +
        '<div class="field"><label for="rStart">시작</label><input class="input" value="' + attr(start) + '" disabled /></div>' +
        '<div class="field"><label for="rEnd">종료</label><select class="input" id="rEnd">' + endOptions + '</select></div>' +
      '</div>' +
      '<div class="field"><label for="rPurpose">사용 목적</label><input class="input" id="rPurpose" required maxlength="60" placeholder="' + attr(purposeExample(me.role)) + '" /></div>' +
      '<div class="grid-2">' +
        '<div class="field"><label for="rName">신청자</label><input class="input" id="rName" value="' + attr(me.name || '') + '" required /></div>' +
        '<div class="field"><label for="rDept">소속</label><input class="input" id="rDept" value="' + attr(deptFor(me.role)) + '" /></div>' +
      '</div>' +
      '<div class="field"><label for="rPhone">연락처 <span class="hint">조교가 급히 연락할 때만 씁니다</span></label><input class="input" id="rPhone" inputmode="tel" placeholder="010-0000-0000" /></div>' +
      '<label class="check"><input type="checkbox" id="rAgree" /> 사용 후 정리하고, 승인 없이 시간을 변경하지 않겠습니다.</label>' +
      '<div class="form-foot"><button type="button" class="btn" data-close>취소</button><button class="btn primary">예약 신청</button></div>' +
    '</form>';
  const sheet = openSheet({ title: '예약 신청', sub: room.no + '호 ' + room.name + ' · ' + fmtDate(date), body });
  sheet.querySelector('#resForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!sheet.querySelector('#rAgree').checked) return toast('사용 규칙 확인이 필요합니다');
    const name = sheet.querySelector('#rName').value.trim();
    const btn = sheet.querySelector('button.primary');
    btn.disabled = true;
    try {
      await act('reserve.create', {
        roomId: room.id, date, start,
        end: sheet.querySelector('#rEnd').value,
        purpose: sheet.querySelector('#rPurpose').value.trim(),
        name,
        dept: sheet.querySelector('#rDept').value.trim(),
        phone: sheet.querySelector('#rPhone').value.trim(),
      });
      const prev = getMe(); setMeLocal(Object.assign(prev, { name }));
      closeSheet(); toast('예약을 신청했습니다. 조교 승인을 기다려 주세요');
      refresh();
    } catch (err) { btn.disabled = false; toast(err.message); }
  });
}

function setMeLocal(me) {
  try { localStorage.setItem('deu.km.hub.me.v1', JSON.stringify(me)); } catch (e) {}
}

export function openRoomManage() {
  const s = getState();
  const body =
    '<div class="rows">' + s.rooms.map((r) =>
      '<div class="row"><span class="room-no" style="width:46px;height:38px;font-size:12px">' + esc(r.no) + '</span>' +
      '<span class="row-main"><strong>' + esc(r.name) + '</strong><span>' + esc(r.floor) + ' · 정원 ' + (r.capacity || '-') + ' · ' + esc(r.hours) + '</span></span>' +
      '<button class="btn sm" data-edit-room="' + esc(r.id) + '">수정</button></div>').join('') + '</div>' +
    '<div class="form" style="margin-top:14px"><button class="btn" id="addRoom">' + icon('plus') + '호실 추가</button></div>';
  const sheet = openSheet({ title: '호실 관리', sub: '조교 모드', body, wide: true });
  sheet.querySelectorAll('[data-edit-room]').forEach((b) => b.addEventListener('click', () => openRoomEdit(b.dataset.editRoom)));
  sheet.querySelector('#addRoom').addEventListener('click', () => openRoomEdit(null));
}

export function openRoomEdit(id) {
  const s = getState();
  const r = id ? s.rooms.find((x) => x.id === id) : { no: '', name: '', floor: '2층', capacity: 10, active: true, hours: '09:00–21:00', note: '' };
  if (!r) return;
  const body =
    '<form class="form" id="roomForm">' +
      '<div class="grid-2">' +
        '<div class="field"><label for="roNo">호실 번호</label><input class="input" id="roNo" value="' + attr(r.no) + '" placeholder="예: 206" /></div>' +
        '<div class="field"><label for="roName">이름</label><input class="input" id="roName" value="' + attr(r.name) + '" placeholder="예: 세미나실" /></div>' +
      '</div>' +
      '<div class="grid-2">' +
        '<div class="field"><label for="roFloor">층</label><input class="input" id="roFloor" value="' + attr(r.floor) + '" /></div>' +
        '<div class="field"><label for="roCap">정원</label><input class="input" id="roCap" type="number" min="0" value="' + attr(r.capacity) + '" /></div>' +
      '</div>' +
      '<div class="field"><label for="roHours">운영 시간</label><input class="input" id="roHours" value="' + attr(r.hours) + '" /></div>' +
      '<div class="field"><label for="roNote">안내 문구</label><input class="input" id="roNote" value="' + attr(r.note) + '" /></div>' +
      '<label class="check"><input type="checkbox" id="roActive" ' + (r.active ? 'checked' : '') + ' /> 예약 받기 (끄면 안내만 표시)</label>' +
      '<div class="form-foot"><button type="button" class="btn" data-close>취소</button><button class="btn primary">저장</button></div>' +
    '</form>';
  const sheet = openSheet({ title: id ? '호실 수정' : '호실 추가', sub: '조교 모드', body });
  sheet.querySelector('#roomForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const room = {
      id: r.id,
      no: sheet.querySelector('#roNo').value.trim(),
      name: sheet.querySelector('#roName').value.trim(),
      floor: sheet.querySelector('#roFloor').value.trim(),
      capacity: Number(sheet.querySelector('#roCap').value) || 0,
      hours: sheet.querySelector('#roHours').value.trim(),
      note: sheet.querySelector('#roNote').value.trim(),
      active: sheet.querySelector('#roActive').checked,
    };
    if (!room.no || !room.name) return toast('호실 번호와 이름을 채워 주세요');
    try {
      await act('admin.room.save', { room, pin: getPin() });
      closeSheet(); toast('저장했습니다'); refresh();
    } catch (err) { toast(err.message); }
  });
}
