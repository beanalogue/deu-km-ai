import { getState, publicStats, getMode } from '../store.js';
import { rankRow, gemCard, materialRow, postRow, statusBadge } from '../cards.js';
import { esc, icon, fmtDate, todayStr, dowOf, catIcon, refresh } from '../ui.js';

/* ── 학사일정 설정 — 날짜/문구를 여기서 수정하면 배너가 자동 갱신됩니다 ── */
const SCHEDULES = [
  {
    label: 'AI 윤리 캠페인',
    start: '2026-12-03', end: '2026-12-16',
    msg: '#AIOFFCampusWeekDongeui 시험기간 AI 윤리 셀프체크',
    ethicsGem: 'gem-ethics',
    type: 'campaign',
  },
  {
    label: '2학기 기말고사',
    date: '2026-12-14',
    msg: '2026학년도 2학기 기말고사',
    type: 'exam',
  },
  {
    label: '한의사 국가시험',
    date: '2027-01-10',
    msg: '제82회 한의사 국가시험',
    type: 'exam',
  },
];

function buildDdayBanner() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let banner = null;

  for (const ev of SCHEDULES) {
    if (ev.start && ev.end) {
      const s = new Date(ev.start); s.setHours(0, 0, 0, 0);
      const e = new Date(ev.end); e.setHours(0, 0, 0, 0);
      if (today >= s && today <= e) {
        const diff = Math.round((e - today) / 864e5);
        banner = { ev, diff, inProgress: true };
        break;
      }
    }
    if (ev.date) {
      const d = new Date(ev.date); d.setHours(0, 0, 0, 0);
      const diff = Math.round((d - today) / 864e5);
      if (diff >= 0 && diff <= 30) {
        if (!banner || diff < banner.diff) banner = { ev, diff, inProgress: false };
      }
    }
  }

  if (!banner) return '';

  const { ev, diff, inProgress } = banner;
  const dLabel = diff === 0 ? 'D-day' : 'D-' + diff;
  const ethicsBtn = ev.ethicsGem
    ? ' <button class="dday-ethics-btn" data-open-gem="' + esc(ev.ethicsGem) + '">AI 윤리 셀프체크 →</button>'
    : '';

  return '<div class="dday-banner">' +
    '<span class="dday-label">' + esc(ev.label) + '</span>' +
    '<span class="dday-d">' + dLabel + '</span>' +
    '<span class="dday-msg">' + esc(ev.msg) + '</span>' +
    ethicsBtn +
    '</div>';
}

export function render(root) {
  const s = getState();
  const st = publicStats();
  const today = todayStr();
  const top3 = s.gems.slice()
    .sort((a, b) => ((b.runs || 0) + (b.likes || 0) * 2) - ((a.runs || 0) + (a.likes || 0) * 2))
    .slice(0, 3);
  const top = s.gems.slice().sort((a, b) => (b.likes || 0) - (a.likes || 0)).slice(0, 5);
  const fresh = s.gems.slice().sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))).slice(0, 6);
  const official = s.gems.filter((g) => g.official).slice(0, 3);
  const mats = s.materials.slice().sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))).slice(0, 3);
  // 동아리 공지·게시글(grade='동아리:…')은 홈 라운지 목록에서 빼고 학년 라운지만 보여 줍니다.
  const loungePosts = s.posts.filter((p) => String(p.grade || '').indexOf('동아리:') !== 0);
  const posts = loungePosts.slice().sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))).slice(0, 3);
  const todayRes = s.reservations.filter((r) => r.date === today && r.status !== 'rejected');

  const roomBlock = (id, label, sub, cls) => {
    const room = s.rooms.find((r) => r.id === id);
    const n = todayRes.filter((r) => r.roomId === id).length;
    return '<button class="room ' + cls + (n ? ' busy' : '') + '" data-stage-room="' + esc(id) + '">' +
      '<b>' + esc(label) + '</b>' + (n ? '<span class="occ">' + n + '</span>' : '') + '</button>';
  };

  root.innerHTML =
    buildDdayBanner() +

    '<section class="hero">' +
      '<div class="hero-in"><div>' +
        '<span class="hero-kicker">' + icon('spark') + ' DEU KM AI HUB · 2단계</span>' +
        '<h1>한의대에서 만든 AI 도구를,<br /><em>한의대가 함께 씁니다.</em></h1>' +
        '<p>Gem과 프롬프트를 올리고, 교실 자료와 학년 라운지에서 함께 쓰고, 호실을 예약하세요.</p>' +
        '<div class="hero-cta">' +
          '<a class="btn primary" href="#/store">Gem 둘러보기</a>' +
          '<a class="btn" href="#/rooms">호실 예약</a>' +
          '<a class="btn" href="#/guide">AI 가이드</a>' +
        '</div>' +
      '</div>' +
      '<div class="hero-stats">' +
        '<div class="hero-stat"><b>' + st.gems + '</b><span>등록된 Gem</span></div>' +
        '<div class="hero-stat"><b>' + st.runs + '</b><span>Gem 실행</span></div>' +
        '<div class="hero-stat"><b>' + st.likes + '</b><span>좋아요</span></div>' +
        '<div class="hero-stat"><b>' + st.weekPosts + '</b><span>이번 주 라운지 글</span></div>' +
      '</div></div>' +
    '</section>' +

    '<div class="notice"><span class="badge">시험 기간</span>' +
      '<div><b>기말고사 AI 사용, 시험 전에 확인하세요.</b> 2026-2학기 기말부터 「AI·디지털기기 부정 사용 방지를 위한 시험 운영 안내」가 적용됩니다. ' +
      '학생 캠페인 <b>#AIOFFCampusWeekDongeui</b> (~12.11)</div>' +
      '<a class="link" href="#/guide">AIAS 5단계 보기 →</a></div>' +

    '<section class="section">' +
      '<div class="section-head"><h2>' + icon('layers') + ' 한의학관 미니 스테이지</h2>' +
        '<a class="more" href="#/rooms">호실 전체 →</a></div>' +
      '<div class="stage">' +
        '<div class="stage-head"><h3><span class="live"></span> 지금 한의학관</h3>' +
          '<span class="stat"><span>오늘 예약 <b>' + todayRes.length + '</b></span><span>라운지 글 <b>' + loungePosts.length + '</b></span><span>Gem <b>' + s.gems.length + '</b></span></span></div>' +
        '<div class="stage-map">' +
          '<div class="corridor"></div>' +
          roomBlock('room-202', '202 · 사무실', '', 'r1') +
          roomBlock('room-204', '204 · 세미나', '', 'r2') +
          roomBlock('room-205', '205 · 회의', '', 'r3') +
          roomBlock('room-313', '313 · 연구소', '', 'r4 bottom') +
          '<a class="room lounge r5 bottom" href="#/campus/lounges"><b>학년 라운지</b></a>' +
          '<a class="room lounge r6 bottom" href="#/campus/materials"><b>교실 자료실</b></a>' +
          '<span class="avatar a1"></span><span class="avatar a2"></span><span class="avatar a3"></span>' +
        '</div>' +
        '<div class="stage-legend"><span><i style="background:#24525b"></i>호실</span><span><i style="background:#c88a2f"></i>오늘 예약 있음</span><span><i style="background:#334b63"></i>라운지·자료실</span><span style="margin-left:auto">호실을 누르면 바로 예약으로 이동합니다</span></div>' +
      '</div>' +
    '</section>' +

    '<section class="section">' +
      '<div class="section-head"><h2>🔥 인기 Gem TOP 3</h2><a class="more" href="#/store">전체 보기 →</a></div>' +
      '<div class="rank top3">' + top3.map(rankRow).join('') + '</div>' +
    '</section>' +

    '<section class="section">' +
      '<div class="section-head"><h2>🆕 새로 올라온 Gem</h2><a class="more" href="#/store">앱스토어 →</a></div>' +
      '<div class="rail">' + fresh.map(gemCard).join('') + '</div>' +
      '<p class="small-note" style="margin-top:8px"><span class="badge gray">예시</span> 표시는 1단계 시연용 데이터입니다. 카드의 QR 버튼으로 휴대폰에 바로 전달할 수 있습니다.</p>' +
    '</section>' +

    (official.length ? '<section class="section">' +
      '<div class="section-head"><h2>🏛️ 공식 인증</h2><span class="more">학과사무실·교실이 관리</span></div>' +
      '<div class="gem-grid">' + official.map(gemCard).join('') + '</div>' +
    '</section>' : '') +

    '<section class="section two-col">' +
      '<div><div class="section-head"><h2>' + icon('book') + ' 교실 자료실</h2><a class="more" href="#/campus/materials">더 보기 →</a></div>' +
        '<div class="rows">' + mats.map(materialRow).join('') + '</div></div>' +
      '<div><div class="section-head"><h2>' + icon('message') + ' 학년 라운지</h2><a class="more" href="#/campus/lounges">더 보기 →</a></div>' +
        '<div class="rows">' + posts.map(postRow).join('') + '</div></div>' +
    '</section>' +

    '<section class="section">' +
      '<div class="section-head"><h2>' + icon('calendar') + ' 오늘의 호실</h2><a class="more" href="#/rooms">예약하기 →</a></div>' +
      (todayRes.length
        ? '<div class="rows">' + todayRes.sort((a, b) => a.start.localeCompare(b.start)).map((r) => {
            const room = s.rooms.find((x) => x.id === r.roomId) || { no: '?', name: '' };
            return '<div class="row"><span class="room-no" style="width:46px;height:38px;font-size:12px">' + esc(room.no) + '</span>' +
              '<span class="row-main"><strong>' + esc(r.purpose) + '</strong><span>' + esc(room.name) + ' · ' + esc(r.applicant) + '</span></span>' +
              '<span class="row-side">' + esc(r.start) + '–' + esc(r.end) + '<br />' + statusBadge(r.status) + '</span></div>';
          }).join('') + '</div>'
        : '<div class="empty"><strong>오늘 예약이 없습니다</strong>204·205·313호는 지금 비어 있습니다.</div>') +
    '</section>' +

    '<p class="small-note" style="text-align:center;margin-top:26px">' +
      (getMode() === 'local' ? '체험 모드 — 지금 남긴 내용은 이 브라우저에만 저장됩니다. ' : '') +
      '동의대 한의대 AI 허브 · 학과사무실 051-890-3305 · 3306 · ' +
      '<a href="#/admin?tab=inquiries" style="color:var(--brand);font-weight:600">온라인 문의하기</a></p>';

  root.querySelectorAll('[data-stage-room]').forEach((b) => {
    b.addEventListener('click', () => {
      const id = b.dataset.stageRoom;
      if (id === 'room-202') {
        location.hash = '#/rooms';
      } else {
        location.hash = '#/rooms?room=' + id;
      }
    });
  });
}
