// 배포 후 Apps Script 웹앱 URL을 넣습니다. 비어 있으면 브라우저 저장(체험 모드)으로 동작합니다.
export const API_URL = 'https://script.google.com/macros/s/AKfycbwY8b4wsyv2ZX1Pvg5I1kPeIPrXSMKCpbm10ABiRwrZfJUqhZXVNgumT_SWoolj2GA_YQ/exec';

// 조교 모드 체험용 PIN(실데이터 모드에서는 Apps Script의 ADMIN_PIN이 기준입니다).
export const DEMO_ADMIN_PIN = '3305';

/* ── 학교 계정 로그인(2단계) ─────────────────────────────────────────────
   Google Cloud에서 OAuth 클라이언트 ID(웹 애플리케이션)를 만들고 아래에 넣으면
   상단 '내 정보'에서 @g.deu.ac.kr 계정으로 로그인할 수 있습니다.
   비어 있으면 로그인 버튼은 '준비 중'으로 표시되고, 앱은 지금처럼
   기기 토큰(브라우저 저장) 방식으로 그대로 동작합니다.

   클라이언트 ID를 만들 때 넣을 값
     승인된 JavaScript 원본: https://beanalogue.github.io
     승인된 리디렉션 URI:    https://beanalogue.github.io/deu-km-ai/
   자세한 절차는 docs/운영가이드.md 「학교 계정 로그인 켜기」를 보세요. */
export const GOOGLE_CLIENT_ID = '';

// 로그인 허용 도메인 (이 목록에 없는 계정은 '외부 계정'으로 표시됩니다)
export const ALLOWED_DOMAINS = ['g.deu.ac.kr', 'deu.ac.kr'];

// QR·공유 링크에 쓰는 공개 주소(로컬에서 열어도 QR은 이 주소를 가리킵니다)
export const SITE_URL = 'https://beanalogue.github.io/deu-km-ai/';
