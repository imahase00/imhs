"""イナビカリ: IMG/イナビカリ/ の原本からドット絵の配信用コピーを作る。

- 顔の一覧表（3×2）を1人ずつ切り分け、1/8 に縮小して色数を減らし、背景を透明にする
  → docs/games/inabikari/img/faces.png（64×64 を横6×縦6 に並べた1枚）
- イベント背景・表紙は 240 幅に縮小して色数を減らす（ドットの粒をそろえる）
原本は読み取りのみ。
使い方: python tools/assets_inabikari.py
"""
from __future__ import annotations

from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "IMG" / "イナビカリ"
OUT = ROOT / "docs" / "games" / "inabikari" / "img"

FACE = 64
# 原本 → 左上から右へ、上の段・下の段の順の顔ID
FACE_SHEETS = [
    ("六人のサッカー少年ドット絵.png", ["yoneno", "wakasugi", "kikuchi", "iwayama", "dewa", "kagemura"]),
    ("ドット絵の少年サッカー選手6人.png", ["kotouge", "kobayashi", "kurusu", "noda", "kudo", "wanaka"]),
    ("ゼンノとカスザワの6人.png", ["nehan", "nanzoin", "tsuhaguro", "sho", "nakano", "hayashida"]),
    ("六人の少年サッカー選手.png", ["tsuchiya", "kimura", "suzumura", "maehara", "koga", "nagatome"]),
    ("六人の中学生サッカー少年.png", ["mugino", "mizuhara", "tsuda", "nishizawa", "nanami", "kamishiro"]),
    ("サッカーRPG六人の表情集.png", ["imhs", "yoneno-shout", "wakasugi-shout", "nanzoin-grin", "yoneno-cry", "wakasugi-smile"]),
]
FACE_IDS = [i for _, ids in FACE_SHEETS for i in ids]

SCENES = [
    ("夕焼けの河川敷サッカー場.png", "bg-riverbank"),
    ("桜咲く甘栗中学校の朝.png", "bg-school"),
    ("星空の街灯と古タイヤ公園.png", "bg-park"),
    ("全国大会開会式のスタジアム.png", "bg-opening"),
    ("夜の全国決勝スタジアム.png", "bg-final"),
]


def is_bg(px: np.ndarray, ref: np.ndarray) -> np.ndarray:
    """無地の薄い灰色の背景か（四隅で測った背景色に近い。白いユニフォームは含めない）"""
    return (np.abs(px.astype(int) - ref[None, None, :]).max(axis=2) <= 7)


def flood_bg(mask: np.ndarray) -> np.ndarray:
    """外周からつながっている背景だけを残す（白目や白い襟は消さない）"""
    h, w = mask.shape
    seen = np.zeros_like(mask)
    stack = [(y, x) for y in range(h) for x in (0, w - 1)] + [(y, x) for x in range(w) for y in (0, h - 1)]
    while stack:
        y, x = stack.pop()
        if y < 0 or x < 0 or y >= h or x >= w or seen[y, x] or not mask[y, x]:
            continue
        seen[y, x] = True
        stack += [(y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)]
    return seen


def face_cell(sheet: Image.Image, col: int, row: int) -> Image.Image:
    cw, ch = sheet.width // 3, sheet.height // 2
    cell = sheet.crop((col * cw, row * ch, (col + 1) * cw, (row + 1) * ch)).convert("RGB")
    k = cw // FACE
    h = (ch // k) * k
    full = np.array(cell)[:h, : FACE * k]
    ref = np.median(np.concatenate([full[:12, :12].reshape(-1, 3), full[:12, -12:].reshape(-1, 3)]), axis=0).astype(int)
    # 背景（外周からつながる灰色）を原寸で判定する。縮小後に判定すると灰色が輪郭に混ざってにじむ
    m = Image.fromarray(np.pad(np.where(is_bg(full, ref), 255, 0).astype(np.uint8), 1, constant_values=255), "L").copy()
    from PIL import ImageDraw
    ImageDraw.floodfill(m, (0, 0), 128)
    bg = (np.array(m)[1:-1, 1:-1] == 128)
    fg = (~bg).astype(np.float64)
    # k×k ごとに、背景を除いた色だけで平均する → 半分以上が絵なら不透明
    H, W = h // k, FACE
    fsum = fg.reshape(H, k, W, k).sum(axis=(1, 3))
    col_sum = (full.astype(np.float64) * fg[..., None]).reshape(H, k, W, k, 3).sum(axis=(1, 3))
    avg = (col_sum / np.maximum(fsum, 1)[..., None]).clip(0, 255).astype(np.uint8)
    opaque = fsum >= (k * k) * 0.5
    q = Image.fromarray(avg, "RGB").quantize(colors=28, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert("RGB")
    a = np.array(q)
    rgba = np.dstack([a, np.where(opaque, 255, 0).astype(np.uint8)])
    out = Image.new("RGBA", (FACE, FACE))
    im = Image.fromarray(rgba, "RGBA")
    out.paste(im, (0, FACE - im.height))
    return out


def faces() -> None:
    atlas = Image.new("RGBA", (FACE * 6, FACE * 6))
    for s, (name, ids) in enumerate(FACE_SHEETS):
        sheet = Image.open(SRC / name)
        for k, fid in enumerate(ids):
            atlas.paste(face_cell(sheet, k % 3, k // 3), ((k % 6) * FACE if False else (k % 6) * FACE, s * FACE))
    OUT.mkdir(parents=True, exist_ok=True)
    atlas.save(OUT / "faces.png", optimize=True)


def scenes() -> None:
    for name, sid in SCENES:
        im = Image.open(SRC / name).convert("RGB")
        w = 240
        small = im.resize((w, im.height * w // im.width), Image.BOX)
        q = small.quantize(colors=48, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert("RGB")
        q.save(OUT / f"{sid}.png", optimize=True)


def cover() -> None:
    """表紙（ランチャーのゲームカード）"""
    im = Image.open(SRC / "雷光のピッチ、背中合わせの二人.png").convert("RGB")
    im = im.resize((900, im.height * 900 // im.width), Image.LANCZOS)
    im.save(OUT / "cover.webp", quality=86, method=6)


if __name__ == "__main__":
    faces()
    scenes()
    cover()
    print("faces", len(FACE_IDS), "scenes", len(SCENES), "->", OUT)
