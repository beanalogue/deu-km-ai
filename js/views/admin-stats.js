import { getState } from '../store.js';
import { esc, icon, openSheet } from '../ui.js';

/* Chart.js를 첫 호출 시에만 동적으로 로드합니다 */
let _chartJsReady = null;
function loadChartJs() {
  if (_chartJsReady) return _chartJsReady;
  _chartJsReady = new Promise((resolve) => {
    if (window.Chart) { resolve(); return; }
    const s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/chart.js@4.4.3/dist/chart.umd.min.js';
    s.onload = resolve;
    s.onerror = resolve; // 오류여도 진행 (차트가 없어도 KPI 카드는 보임)
    document.head.appendChild(s);
  });
  return _chartJsReady;
}

export async function openAdminStats() {
  const s = getState();

  /* ── KPI 집계 ── */
  const totalGems = s.gems.length;
  const totalRuns = s.gems.reduce((a, g) => a + (g.runs || 0), 0);
  const totalLikes = s.gems.reduce((a, g) => a + (g.likes || 0), 0);
  const loungePosts = (s.posts || []).filter((p) => String(p.grade || '').indexOf('동아리:') !== 0).length;
  const clubPosts = (s.posts || []).filter((p) => String(p.grade || '').indexOf('동아리:') === 0).length;

  /* ── TOP 5 Gem (실행수 + 좋아요×2 기준) ── */
  const top5 = s.gems.slice()
    .sort((a, b) => ((b.runs || 0) + (b.likes || 0) * 2) - ((a.runs || 0) + (a.likes || 0) * 2))
    .slice(0, 5);

  /* ── 카테고리별 집계 ── */
  const catMap = {};
  s.gems.forEach((g) => { catMap[g.category] = (catMap[g.category] || 0) + 1; });
  const catLabels = Object.keys(catMap);
  const catData = catLabels.map((k) => catMap[k]);

  /* ── 신분별 집계 ── */
  const roleMap = { '학부생': 0, '대학원생': 0, '교원': 0, '운영·조교': 0, '기타': 0 };
  const roleKey = { student: '학부생', grad: '대학원생', faculty: '교원', staff: '운영·조교' };
  s.gems.forEach((g) => { const k = roleKey[g.role] || '기타'; roleMap[k]++; });
  const roleLabels = Object.keys(roleMap).filter((k) => roleMap[k] > 0);
  const roleData = roleLabels.map((k) => roleMap[k]);

  const kpiHtml =
    '<div class="kpi-grid">' +
      kpiCard('등록된 Gem', totalGems, icon('layers')) +
      kpiCard('누적 실행', totalRuns, icon('play')) +
      kpiCard('누적 좋아요', totalLikes, icon('heart')) +
      kpiCard('라운지 글', loungePosts + clubPosts, icon('message')) +
    '</div>';

  const chartsHtml =
    '<div class="stats-charts">' +
      '<div class="stat-chart-box"><h4>인기 Gem TOP 5 (인기점수순)</h4><canvas id="barChart" height="200"></canvas></div>' +
      '<div class="stat-chart-box"><h4>카테고리별 Gem 비중</h4><canvas id="catChart" height="200"></canvas></div>' +
      '<div class="stat-chart-box"><h4>신분별 Gem 등록 비중</h4><canvas id="roleChart" height="200"></canvas></div>' +
    '</div>';

  const csvHtml =
    '<div style="margin-top:18px">' +
      '<button class="btn primary" id="csvDownBtn">' + icon('download') + '성과 보고용 CSV 다운로드</button>' +
      '<p class="small-note" style="margin-top:6px">Gem별 제목·카테고리·공식여부·실행수·좋아요·작성자 — UTF-8 BOM 포함</p>' +
    '</div>';

  const body = kpiHtml + chartsHtml + csvHtml;

  const sheet = openSheet({ title: '📊 이용 통계', sub: 'Gem·라운지·동아리 현황', body, wide: true });

  /* CSV 다운로드 */
  sheet.querySelector('#csvDownBtn').addEventListener('click', () => downloadCsv(s.gems));

  /* Chart.js 로드 후 차트 렌더 */
  await loadChartJs();
  if (!window.Chart) return;

  const COLORS = ['#14584c','#1e7263','#2a9d8f','#a96f22','#b0453a','#6c7d85','#5d9e7a','#c88a2f'];

  /* TOP 5 Bar */
  const barCtx = sheet.querySelector('#barChart');
  if (barCtx) {
    new window.Chart(barCtx, {
      type: 'bar',
      data: {
        labels: top5.map((g) => g.title.length > 14 ? g.title.slice(0, 13) + '…' : g.title),
        datasets: [{
          label: '인기 점수',
          data: top5.map((g) => (g.runs || 0) + (g.likes || 0) * 2),
          backgroundColor: COLORS.slice(0, 5),
          borderRadius: 6,
        }],
      },
      options: {
        responsive: true,
        plugins: { legend: { display: false } },
        scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } },
      },
    });
  }

  /* Category Donut */
  const catCtx = sheet.querySelector('#catChart');
  if (catCtx) {
    new window.Chart(catCtx, {
      type: 'doughnut',
      data: { labels: catLabels, datasets: [{ data: catData, backgroundColor: COLORS }] },
      options: { responsive: true, plugins: { legend: { position: 'bottom', labels: { font: { size: 11 } } } } },
    });
  }

  /* Role Donut */
  const roleCtx = sheet.querySelector('#roleChart');
  if (roleCtx) {
    new window.Chart(roleCtx, {
      type: 'doughnut',
      data: { labels: roleLabels, datasets: [{ data: roleData, backgroundColor: COLORS }] },
      options: { responsive: true, plugins: { legend: { position: 'bottom', labels: { font: { size: 11 } } } } },
    });
  }
}

function kpiCard(label, value, iconHtml) {
  return '<div class="kpi-card"><div class="kpi-icon">' + iconHtml + '</div>' +
    '<div class="kpi-body"><b>' + esc(value) + '</b><span>' + esc(label) + '</span></div></div>';
}

function downloadCsv(gems) {
  const header = ['ID', '제목', '카테고리', '공식여부', '실행수', '좋아요', '작성자', '등록일'];
  const rows = gems.map((g) => [
    g.id,
    g.title,
    g.category,
    g.official ? 'Y' : 'N',
    g.runs || 0,
    g.likes || 0,
    g.author,
    (g.createdAt || '').slice(0, 10),
  ]);
  const csvContent = [header, ...rows]
    .map((r) => r.map((v) => '"' + String(v).replace(/"/g, '""') + '"').join(','))
    .join('\r\n');
  const BOM = '\uFEFF';
  const blob = new Blob([BOM + csvContent], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'deu-km-ai-gems-' + new Date().toISOString().slice(0, 10) + '.csv';
  a.click();
  URL.revokeObjectURL(a.href);
}
