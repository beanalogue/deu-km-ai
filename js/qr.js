import { esc, attr, icon, toast, openSheet } from './ui.js';
import { getState } from './store.js';
import { SITE_URL } from './config.js';

/* 딥링크: 사이트 주소에 ?gem=<id> 를 붙이면 그 Gem의 런처가 바로 열립니다. */
export function shareUrl(gemId) {
  let base = SITE_URL;
  if (!base) {
    const dir = location.pathname.replace(/[^/]*$/, '');
    base = location.origin + dir;
  }
  const u = new URL(base, location.href);
  u.search = '';
  u.hash = '';
  u.searchParams.set('gem', gemId);
  return u.toString();
}

export function hasQrLib() {
  return typeof window !== 'undefined' && typeof window.QRCode === 'function';
}

export function makeQr(el, text) {
  el.innerHTML = '';
  if (!hasQrLib()) return false;
  try {
    new window.QRCode(el, {
      text,
      width: 208,
      height: 208,
      colorDark: '#14202a',
      colorLight: '#ffffff',
      correctLevel: window.QRCode.CorrectLevel.M,
    });
    return true;
  } catch (e) {
    console.warn('QR 생성 실패', e);
    return false;
  }
}

export async function copyLink(gemId) {
  const url = shareUrl(gemId);
  try {
    await navigator.clipboard.writeText(url);
    toast('공유 링크를 복사했습니다');
    return true;
  } catch (e) {
    toast('복사하지 못했습니다. 링크를 길게 눌러 복사해 주세요');
    return false;
  }
}

/* Gem 공유 시트 — QR · 링크 복사 · 모바일 공유 · 이미지 저장 */
export function openShare(gemId) {
  const g = getState().gems.find((x) => x.id === gemId);
  if (!g) return;
  const url = shareUrl(gemId);

  const body =
    '<div class="qr-wrap">' +
      '<div class="qr-box" id="qrBox" aria-label="QR 코드"></div>' +
      '<p class="qr-cap">휴대폰 카메라로 스캔하면 이 Gem이 바로 열립니다.</p>' +
    '</div>' +
    '<div class="field"><label for="qrUrl">공유 링크 <span class="hint">딥링크 ?gem=' + esc(g.id) + '</span></label>' +
      '<input class="input mono" id="qrUrl" value="' + attr(url) + '" readonly /></div>' +
    '<div class="form-foot" style="gap:8px;flex-wrap:wrap">' +
      '<button type="button" class="btn sm primary" id="qrCopy">' + icon('copy') + '링크 복사</button>' +
      '<button type="button" class="btn sm" id="qrSave">' + icon('download') + 'QR 이미지 저장</button>' +
      '<button type="button" class="btn sm" id="qrOpen">' + icon('external') + '이 주소로 열기</button>' +
    '</div>' +
    '<p class="small-note" style="margin-top:12px">QR에는 이 허브의 주소만 담깁니다. Gem 자체(학칙·규정 도우미 등)는 <b>@g.deu.ac.kr 계정</b>으로 로그인한 사람만 열 수 있습니다.</p>';

  const sheet = openSheet({ title: 'QR로 공유 · ' + g.title, sub: '학부생·대학원생·교원에게 이 Gem을 바로 전달', body });

  const box = sheet.querySelector('#qrBox');
  const ok = makeQr(box, url);
  if (!ok) box.innerHTML = '<p class="small-note">QR 라이브러리를 불러오지 못했습니다. 아래 링크를 복사해 공유해 주세요.</p>';

  sheet.querySelector('#qrCopy').addEventListener('click', () => copyLink(gemId));

  sheet.querySelector('#qrSave').addEventListener('click', () => {
    const canvas = box.querySelector('canvas');
    if (!canvas) return toast('QR 이미지를 만들지 못했습니다');
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = 'deu-km-ai-' + g.id + '.png';
    a.click();
    toast('QR 이미지를 저장했습니다');
  });

  sheet.querySelector('#qrOpen').addEventListener('click', () => {
    window.open(url, '_blank', 'noopener');
  });

  if (navigator.share) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn sm';
    btn.innerHTML = icon('external') + '공유하기';
    btn.addEventListener('click', () => {
      navigator.share({ title: g.title + ' · 동의대 한의대 AI 허브', text: g.tagline || '', url }).catch(() => {});
    });
    sheet.querySelector('.form-foot').appendChild(btn);
  }
}
