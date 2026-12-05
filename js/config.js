// 배포 후 Apps Script 웹앱 URL을 넣습니다. 비어 있으면 브라우저 저장(체험 모드)으로 동작합니다.
export const API_URL = 'https://script.google.com/macros/s/AKfycbwY8b4wsyv2ZX1Pvg5I1kPeIPrXSMKCpbm10ABiRwrZfJUqhZXVNgumT_SWoolj2GA_YQ/exec';

// 조교 모드 체험용 PIN(실데이터 모드에서는 Apps Script의 ADMIN_PIN이 기준입니다).
export const DEMO_ADMIN_PIN = '3305';

/* ── 학교 계정 로그인(2단계) ─────────────────────────────────────────────
   2026-12-05 발급 — Google Cloud 프로젝트 `DEU-KM-AI`(소유 beanalogue.snrlab@gmail.com),
   OAuth 클라이언트 `DEU KM AI Hub (GitHub Pages)` (웹 애플리케이션).
     승인된 JavaScript 원본: https://beanalogue.github.io
     승인된 리디렉션 URI:    https://beanalogue.github.io/deu-km-ai/
     동의 화면: 외부(External)·프로덕션 게시 → @g.deu.ac.kr·@deu.ac.kr 계정이 로그인
   클라이언트 ID는 비밀이 아닙니다(브라우저 코드에 그대로 들어갑니다).
   클라이언트 보안 비밀은 쓰지 않습니다. 절차는 docs/배포가이드.md 참고. */
export const GOOGLE_CLIENT_ID = '964513865978-qc781c0s4d46p9puc18aa0oil0vjh7kr.apps.googleusercontent.com';

// 로그인 허용 도메인 (이 목록에 없는 계정은 '외부 계정'으로 표시됩니다)
export const ALLOWED_DOMAINS = ['g.deu.ac.kr', 'deu.ac.kr'];

// QR·공유 링크에 쓰는 공개 주소(로컬에서 열어도 QR은 이 주소를 가리킵니다)
export const SITE_URL = 'https://beanalogue.github.io/deu-km-ai/';
