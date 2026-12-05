"""PWA 아이콘(192·512)을 만듭니다 — S&R Lab 시그니처 엠블럼.

딥틸 #0F766E → 딥그린 #1B4332 대각 그라데이션 위에
연구실 엠블럼(원 테두리 · 물결 · 새싹)을 흰색 선으로 얹습니다.
PIL만 사용하며, 4배 슈퍼샘플링으로 그린 뒤 줄여 계단을 없앱니다.

    python3 tools/make_icons.py
"""
import math
import pathlib

from PIL import Image, ImageDraw

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "assets"

SS = 4              # 슈퍼샘플 배율
TEAL = (0x0F, 0x76, 0x6E)
GREEN = (0x1B, 0x43, 0x32)
WHITE = (255, 255, 255, 255)


def gradient(size):
    """좌상단 딥틸 → 우하단 딥그린 대각 그라데이션."""
    img = Image.new("RGB", (size, size))
    px = img.load()
    for y in range(size):
        for x in range(size):
            t = (x / size) * 0.55 + (y / size) * 0.45
            t = min(1.0, max(0.0, (t - 0.08) / 0.86))
            e = t * t * (3 - 2 * t)
            px[x, y] = tuple(round(TEAL[i] + (GREEN[i] - TEAL[i]) * e) for i in range(3))
    return img.convert("RGBA")


def rounded_mask(size, radius):
    m = Image.new("L", (size, size), 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, size - 1, size - 1], radius=radius, fill=255)
    return m


def wave(d, x0, x1, y, amp, thick, s):
    pts = []
    n = 72
    for i in range(n + 1):
        t = i / n
        x = x0 + (x1 - x0) * t
        pts.append((x * s, (y - amp * math.sin(t * math.pi * 2)) * s))
    d.line(pts, fill=WHITE, width=max(1, round(thick * s)), joint="curve")


def leaf(cx, cy, half_len, half_w, deg, s):
    """끝이 뾰족한 잎 모양 폴리곤. deg는 잎 축의 각도(도)."""
    a = math.radians(deg)
    pts = []
    n = 120
    for i in range(n):
        th = 2 * math.pi * i / n
        u = math.cos(th)                    # 축 방향 -1(밑동) ~ +1(끝)
        px = half_len * u
        py = half_w * math.sin(th) * (1 - abs(u) ** 2) ** 1.15
        pts.append((
            (cx + px * math.cos(a) - py * math.sin(a)) * s,
            (cy + px * math.sin(a) + py * math.cos(a)) * s,
        ))
    return pts


def emblem(size):
    """투명 배경 위에 흰색 엠블럼을 그립니다. size는 최종 픽셀 크기."""
    s = size / 100.0
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    thick = 3.2
    cxy, r = 50 * s, 34.6 * s

    # 물결은 원 안쪽으로 잘라 테두리에 닿는 것처럼 그립니다.
    waves = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    wd = ImageDraw.Draw(waves)
    wave(wd, 14, 86, 60, 3.6, thick * 0.9, s)
    wave(wd, 14, 86, 69, 4.1, thick * 0.9, s)
    wave(wd, 14, 86, 78, 3.4, thick * 0.9, s)
    clip = Image.new("L", (size, size), 0)
    ImageDraw.Draw(clip).ellipse([cxy - r + thick * s, cxy - r + thick * s,
                                  cxy + r - thick * s, cxy + r - thick * s], fill=255)
    img.alpha_composite(Image.composite(waves, Image.new("RGBA", (size, size), (0, 0, 0, 0)), clip))

    # 줄기 (물결에서 새싹이 올라오는 모양)
    stem = [(50 * s, 62 * s)]
    for i in range(1, 25):
        t = i / 24
        stem.append(((50 - 0.6 * math.sin(t * math.pi)) * s, (62 - 20 * t) * s))
    d.line(stem, fill=WHITE, width=max(1, round(thick * 0.95 * s)), joint="curve")

    # 잎 두 장 (줄기에서 갈라져 위쪽으로 뻗는 끝이 뾰족한 잎)
    d.polygon(leaf(39.2, 36.2, 12.8, 4.3, -140, s), fill=WHITE)
    d.polygon(leaf(58.6, 34.8, 11.4, 4.2, -46, s), fill=WHITE)

    # 원 테두리는 잎·물결 위에 마지막에 그립니다.
    d.ellipse([cxy - r, cxy - r, cxy + r, cxy + r], outline=WHITE, width=max(1, round(thick * s)))
    return img


def build(size):
    w = size * SS
    bg = gradient(w)
    bg.putalpha(rounded_mask(w, radius=round(0.218 * w)))

    emb_size = round(w * 0.68)
    bg.alpha_composite(emblem(emb_size), ((w - emb_size) // 2, (w - emb_size) // 2))
    return bg.resize((size, size), Image.LANCZOS)


def main():
    for size in (512, 192):
        path = OUT / f"icon-{size}.png"
        build(size).save(path, optimize=True)
        print(path.name, path.stat().st_size, "bytes")


if __name__ == "__main__":
    main()
