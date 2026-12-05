# 동의대 한의대 AI 허브 (DEU KM AI HUB)

동의대학교 한의과대학의 **AI 앱스토어 & 스마트 캠퍼스** 1단계 프로토타입입니다.
학생·교원이 만든 Gemini Gem을 등록·검색·좋아요로 공유하고, 교실 자료실·학년 라운지·동아리 신청·한의학관 호실 예약(조교 승인)·기능 제안 투표를 한 화면에서 다룹니다.

- 정식 주소(라이브): <https://beanalogue.github.io/deu-km-ai/> — 2026-12-04 GitHub Pages 활성화 완료
- 단일 파일 주소(같은 사이트의 한 파일 버전): <https://beanalogue.github.io/deu-km-ai/hub.html>
- 데이터: `beanalogue@g.deu.ac.kr` 드라이브 → `동의대_한의과대학_AI_플랫폼/01_DB시트/DEU_KM_AI_Hub_DB`
- 백엔드(2단계 배포 완료 2026-12-04, 버전 2): Google Apps Script 웹 앱 `DEU_KM_AI_Hub_API` — <https://script.google.com/macros/s/AKfycbwY8b4wsyv2ZX1Pvg5I1kPeIPrXSMKCpbm10ABiRwrZfJUqhZXVNgumT_SWoolj2GA_YQ/exec> (소유 `beanalogue.snrlab@gmail.com`)

## 공식 Gem

| Gem | 공유 링크 | 지식 파일 |
| --- | --- | --- |
| 동의대 학칙·규정 도우미 (`beanalogue@g.deu.ac.kr`) | <https://gemini.google.com/gem/e1ead7ac8cfc> | 동의대 핵심규정 20종 전문(TXT) — 동의대학교 드라이브 `동의대_핵심규정_20종`의 `.hwp/.hwpx` 20건을 텍스트로 추출 |

- Gem 공유 범위: 동의대학교(`@g.deu.ac.kr`) 조직 내 뷰어. 지식 파일도 같은 범위로 공유되어 조직 사용자가 그대로 사용할 수 있습니다.
- 앱의 `Gems` 탭 `link` 칸이 있으면 런처가 그 Gem을 새 탭으로 엽니다. `link`가 없으면 프롬프트를 자동 복사하고 `gemini.google.com`을 엽니다.
- `questions` 칸(줄바꿈으로 구분)에 추천 질문을 넣으면 런처에 그대로 나옵니다. 비어 있으면 앱이 기본 질문을 만듭니다.
  - 2026-12-04 재배포(v2)부터 시트 `questions` 값이 실제로 내려갑니다. 시트에서 고치면 바로 반영됩니다.

## 1단계 기능

| 메뉴 | 내용 |
| --- | --- |
| 홈 | 히어로·시험기간 AI 윤리 배너·**한의학관 미니 스테이지(2D)**·인기 TOP5·신규 Gem·공식 인증·교실 자료·라운지·오늘의 호실 |
| 앱스토어 | Gem 등록/검색(카테고리·AIAS 단계·정렬). 카드를 누르면 **우하단 플로팅 Gem 런처**(이름·배지·한 줄 소개, 추천 질문 3개 원클릭 복사, `@g.deu.ac.kr` 실제 Gem 바로 실행)·좋아요. 실제 Gem이 연결된 앱은 프롬프트를 패널 맨 아래 `프롬프트 참고 보기` 접힘(백업용)으로만 둡니다 |
| 캠퍼스 | 교실별 자료실(강의안·NotebookLM·참고자료) / 학년별 라운지(예1~본4, 글·댓글) / **동아리 전용 공간**(소개·활동 안내, 공지, 동아리원 게시판·댓글, 부원·신청 현황, 가입 신청·승인) |
| 사용 설명서 | 로그인 후 첫 접속에 한 번 뜨는 온보딩 모달(다시 보지 않기·시작하기) + 헤더 `? 사용법` 버튼으로 언제든 다시 열기 |
| 호실 예약 | 14일 날짜 선택, 1시간 단위 시간표, 중복 자동 차단, 내 예약 상태 / **조교 모드**: 승인·반려·호실 추가·수정 |
| 기능 제안 | 제안 등록, 기기당 1회 투표, 득표순 정렬 |
| AI 가이드 | AX교육센터 「AI·디지털기기 부정 사용 방지 시험 운영 안내」·**AIAS 5단계**·시험 전 체크리스트·부정행위 처리 절차·학생 안내 문구·윤리 원칙·문의처 |

## 저장 구조

프론트엔드는 정적 파일(GitHub Pages), 데이터는 Google Sheets 12개 탭입니다.

| 탭 | 쓰는 곳 |
| --- | --- |
| `Gems` / `Likes` | 앱스토어 등록·좋아요(기기별 1회) |
| `Materials` | 교실 자료실 |
| `Posts` / `Comments` | 학년 라운지 · 동아리 공지/게시글(`grade='동아리:<id>'`, `kind='notice'|'post'`)과 댓글 |
| `Clubs` / `ClubApps` | 동아리 소개·활동 안내·동아리장(`leaderEmail`) / 가입 신청·승인 상태(`status`: pending·approved·rejected), 신청자 `email`·`device` |
| `Rooms` / `Reservations` | 호실·예약(승인 상태) |
| `Ideas` / `IdeaVotes` | 기능 제안·투표 |
| `Notices` | 학사 정보 탭의 공지·학사일정·강의계획서·시간표 안내 |
| `Meta` | 운영 메모 |

`Gems` 시트에는 2단계에서 `runs`(실행수)·`demo`(예시 표시) 칸이 더해졌습니다. 백엔드가 스키마에 맞춰 없는 머리글을 자동으로 덧붙이므로 시트를 손으로 고칠 필요가 없습니다.

`Likes`·`IdeaVotes`는 기기 토큰으로 중복을 막고, 집계값은 `Gems.likes`·`Ideas.votes`에 함께 기록합니다. 예약은 신청 시 같은 호실·같은 시간의 승인/대기 건과 겹치면 거절합니다(Apps Script `LockService`로 동시성 보호).

## 화면 구성

- `index.html` + `css/app.css` + `js/` (빌드 도구 없는 ES 모듈, Pretendard 자체 호스팅)
- `js/seed.js` — 첫 화면용 시드 데이터(예시 포함)
- `js/config.js` — `API_URL`(Apps Script 웹 앱 주소). 비어 있으면 **체험 모드**(브라우저 저장)
- `apps-script/Code.gs` — API 전체(읽기 `bootstrap`, 쓰기 10종, 조교 3종)
- `tools/build_preview.py` — 단일 파일 미리보기 빌드(테스트용)

## 배포 (2단계)

자세한 절차는 [`docs/배포가이드.md`](docs/배포가이드.md)를 보세요.

1. **GitHub Pages** — 저장소 `Settings → Pages → Source: Deploy from a branch → main / (root) → Save`
2. **Apps Script** — 새 프로젝트에 `apps-script/Code.gs` 붙여넣기 → 웹 앱 배포(실행: 나, 액세스: 모든 사용자)
3. 배포 URL을 `js/config.js`의 `API_URL`에 넣고 push

## 조교 모드

- 상단 자물쇠 아이콘 → PIN 입력. 기본값 `3305`(학과사무실 번호 뒤 4자리).
- PIN 변경: Apps Script `프로젝트 설정 → 스크립트 속성 → ADMIN_PIN`.
- 승인 대기 목록에서 승인/반려(사유 입력), `호실 관리`에서 호실 추가·숨김·정원 수정.

## 데이터·개인정보

- 예약 신청 시 이름·소속·연락처를 받습니다. 연락처는 조교 모드에서만 보이고 공개 목록에는 나오지 않습니다.
- 동아리 지원서의 학번은 조교 모드와 해당 동아리장만 볼 수 있습니다. 신청자 이메일은 학교 계정 확인용으로만 쓰고 공개 목록에는 나오지 않습니다.
- 시드 데이터의 글·Gem 일부는 **시연용 예시**입니다. 실제 운영하면서 학과 콘텐츠로 교체하세요.
- 환자 정보·미공개 연구 데이터·저작권 제한 자료는 올리지 않는다는 확인 체크를 등록 폼에 두었습니다.

## 2단계 기능 (2026-12-04)

| 항목 | 상태 | 구현 |
| --- | --- | --- |
| Gem 실행수 집계 | ✅ 운영 | 런처 실행 버튼 클릭 시 `gem.run` → `Gems.runs` +1. 카드·런처·홈 통계·`실행 많은 순` 정렬에 표시 |
| QR 공유·딥링크 | ✅ 운영 | 카드 QR 버튼/런처 `QR 공유` → QR·링크 복사·이미지 저장·모바일 공유. 링크 `?gem=<id>`로 런처가 바로 열림 (qrcodejs 자체 호스팅) |
| 학교 공지·학사자료 연결 | ✅ 준비 완료 | 캠퍼스 › **학사 정보** 탭: `Notices` 시트 + 학과·대학·DOOR·학사일정·도서관 바로가기 + 공식 Gem 연결 + 연동 단계 안내 |
| 예시 데이터 표시 | ✅ 운영 | `demo` 칸 또는 `DEMO_GEM_IDS`로 카드·런처에 회색 `예시` 배지, `공식` 배지와 구분 |
| `@g.deu.ac.kr` 로그인·역할 | ✅ 운영 | `js/auth.js`(GIS)·로그인 버튼·`학교 계정 인증` 배지. OAuth 클라이언트 ID 2026-12-05 발급(`js/config.js`) |

- 로그인 클라이언트 ID가 없어도 앱은 그대로 동작합니다(기기 토큰 + 조교 PIN).
- 로그인은 이름 표시·`학교 계정 인증` 배지용이고, 관리 권한은 계속 조교 PIN이 기준입니다.
- 실시간 RAG(학교 공지·규정 챗봇)는 open-webui·Dify 도입과 학교 시스템 수집 정책 확인이 먼저라 3단계로 넘겼습니다.

## 동아리 공간 · 사용 설명서 (2026-12-05)

| 항목 | 구현 |
| --- | --- |
| 동아리 전용 공간 | `#/campus/club?id=<동아리 id>` — 소개·활동 안내(`Clubs.intro·activity·meet·leaderName`), 공지, 동아리원 게시판·댓글, 현재 부원·신청 대기 수 |
| 가입 신청 | 지원 동기를 적어 신청 → `ClubApps`에 `pending`으로 저장. 신청자 화면(동아리 공간·내 동아리)에 `대기중`/`승인됨`/`반려`가 본인 학교 계정 기준으로 남습니다 |
| 승인·반려 | `Clubs.leaderEmail`의 동아리장 또는 조교 PIN(관리자)이 동아리 공간의 **가입 신청 관리**에서 승인·반려 |
| 백엔드 | Apps Script v3 — `club.apply`(중복·모집 마감 검사), `club.decide`, `club.post.create`. `ClubApps`에 `email`·`device`·`decidedAt`·`memo`, `Clubs`에 `intro`·`activity`·`meet`·`leaderName`·`leaderEmail`, `Posts`에 `kind` 칸이 자동으로 덧붙습니다 |
| 첫 접속 사용 설명서 | 로그인 후 첫 진입(브라우저에 본 기록 없음)에 「동의대 한의과대학 AI 허브 사용 설명서」 모달. `다시 보지 않기`·`시작하기` |
| 상시 도움말 | 헤더 `? 사용법` 버튼 — 같은 설명서를 언제든 다시 |

## Google 링크의 계정 고정 (2026-12-05)

브라우저에 구글 계정이 여러 개 로그인돼 있으면 표시 없는 링크는 0번(맨 처음 로그인한) 계정으로 열립니다.
학생·교원 대부분이 개인 지메일을 0번에 두고 있어서 Gem·드라이브 링크가 개인 계정으로 열리는 문제가 있었습니다.

| 허브 로그인 상태 | Gem·자료 링크를 여는 주소 |
| --- | --- |
| 학교 계정(`@g.deu.ac.kr`·`@deu.ac.kr`) | `…?authuser=<학교 이메일>` — 그 계정으로 바로 열립니다. Gemini의 `/u/N/` 경로는 지웁니다 |
| 로그인 없음 / 외부 계정 | `accounts.google.com/AccountChooser?continue=<원래 주소>` — 계정 선택창에서 학교 계정을 고르고 이어서 엽니다 |

- 구현: `js/auth.js`의 `googleServiceUrl()`·`withGoogleAuth()`·`isGoogleServiceUrl()`. Gem 런처(`js/launcher.js`), 교실 자료실(`js/views/campus.js`), 학사 정보 공지 링크(`js/cards.js`)에 적용됩니다.
- 런처·자료 화면에 지금 어느 계정으로 열리는지 한 줄로 안내합니다.
- `authuser`는 숫자 인덱스 대신 이메일을 씁니다. 로그인 순서가 바뀌어도 링크가 깨지지 않습니다.
- 단일 파일 빌드는 `python3 tools/build_preview.py hub.html`(그리고 `hub-preview.html`)로 다시 만듭니다. `js/auth.js`가 `js/ui.js`·`js/cards.js`보다 먼저 묶이도록 `MODULES` 순서를 조정했습니다.
