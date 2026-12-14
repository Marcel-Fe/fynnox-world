"""Schneidet Spielgrafiken aus den Codex-Referenzboegen (Ordner darueber) aus und
stellt sie mit rembg (isnet-general-use, lokal) frei.

Aufruf:  npm run assets   (oder: python -I scripts/cut_assets.py)
Ergebnis: public/art/<gruppe>/<name>.png + public/art/manifest.json

Koordinaten beziehen sich auf die Originalboegen (1448x1086).
Herkunft aller Bilder: siehe ../ASSET-HERKUNFT.md (KI-Bilder aus Codex, 11.09.2026).
"""
import json
import os
import sys

import numpy as np
from PIL import Image
from rembg import new_session, remove
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHEETS = os.path.dirname(ROOT)
OUT = os.path.join(ROOT, 'public', 'art')


def sheet(stamp: str) -> str:
    return os.path.join(SHEETS, f'Codex-Bild 11. Sept. 2026, {stamp}.png')


RUN = sheet('20_11_29')
JUMP = sheet('20_11_24')
FX = sheet('20_11_10')
TRAPS = sheet('20_11_02')
BOARD = sheet('20_11_38')
UI = sheet('20_11_46')
POSES = sheet('20_11_56')
REGIONS = sheet('20_11_34')
HOVER = sheet('20_11_15')
HOVER_REF = sheet('20_12_00')
SWIM = sheet('20_11_20')
LOOT = sheet('20_11_42')

# Animationsstreifen: (sheet, streifen-box, [(name, x-mitte), ...])
STRIPS = [
    ('fynnox', RUN, (12, 245, 1440, 548), [(f'run_{i+1}', x) for i, x in enumerate(
        [110, 283, 470, 642, 812, 983, 1168, 1340])]),
    ('fynnox', JUMP, (12, 150, 1440, 548), [
        ('jump_crouch', 150), ('jump_takeoff', 390), ('jump_rise', 620),
        ('jump_peak', 865), ('jump_fall', 1095), ('jump_land', 1340)]),
    ('fynnox', JUMP, (12, 645, 1440, 900), [
        ('slide_start', 165), ('slide_loop_1', 447), ('slide_loop_2', 735),
        ('slide_loop_3', 1030), ('slide_end', 1330)]),
]

# Einzelteile: (gruppe, name, sheet, box, min_anteil_nebenteile)
# min_anteil: Nebenteile kleiner als dieser Anteil der groessten Flaeche fallen weg
# (Staubkruemel). None = alles behalten (Funkeln, Splitter gehoeren dazu).
ITEMS = [
    ('fynnox', 'idle_side', RUN, (22, 655, 205, 958), 0.03),
    ('fynnox', 'idle_front', POSES, (62, 165, 295, 548), 0.03),
    ('fynnox', 'idle_34', POSES, (365, 140, 620, 548), 0.03),
    ('fynnox', 'celebrate', POSES, (22, 585, 345, 968), 0.03),
    ('fynnox', 'pointing', POSES, (382, 582, 685, 968), 0.03),
    ('fynnox', 'jump_happy', POSES, (1078, 128, 1435, 548), 0.03),

    ('fx', 'coin_1', FX, (28, 245, 148, 372), None),
    ('fx', 'coin_2', FX, (172, 245, 288, 372), None),
    ('fx', 'coin_3', FX, (330, 245, 392, 372), None),
    ('fx', 'coin_4', FX, (420, 245, 548, 372), None),
    ('fx', 'coin_5', FX, (578, 245, 698, 372), None),
    ('fx', 'crystal', FX, (758, 248, 848, 372), 0.05),
    ('fx', 'chest_closed', FX, (28, 462, 168, 618), 0.05),
    ('fx', 'chest_opening', FX, (192, 455, 338, 618), 0.05),
    ('fx', 'chest_open', FX, (366, 440, 512, 618), 0.05),
    ('fx', 'chest_reward', FX, (535, 432, 695, 618), None),
    ('fx', 'dust_small', FX, (530, 735, 615, 805), None),
    ('fx', 'dust_mid', FX, (625, 715, 745, 805), None),
    ('fx', 'dust_big', FX, (752, 680, 948, 808), None),
    ('fx', 'hit', FX, (980, 700, 1155, 822), None),
    ('fx', 'sparkle', FX, (1198, 688, 1425, 822), None),
    ('fx', 'flag', FX, (52, 892, 195, 1036), 0.05),
    ('fx', 'flag_done', FX, (438, 902, 645, 1036), None),
    ('fx', 'warning', FX, (695, 900, 820, 1038), 0.05),

    ('traps', 'boulder', TRAPS, (82, 245, 282, 425), 0.05),
    ('traps', 'crate', TRAPS, (620, 825, 820, 990), 0.05),
    ('traps', 'barrier', TRAPS, (866, 835, 1150, 968), 0.05),
    ('traps', 'plank_1', TRAPS, (905, 240, 1065, 388), 0.05),
    ('traps', 'plank_3', TRAPS, (1262, 240, 1425, 388), None),
    ('traps', 'warn_sign', TRAPS, (345, 530, 530, 705), 0.05),

    ('board', 'node_normal', BOARD, (18, 212, 182, 398), 0.05),
    ('board', 'node_start', BOARD, (192, 212, 358, 398), 0.05),
    ('board', 'node_crystal', BOARD, (372, 212, 538, 398), 0.05),
    ('board', 'node_chest', BOARD, (548, 212, 718, 398), 0.05),
    ('board', 'node_event', BOARD, (728, 212, 898, 398), 0.05),
    ('board', 'node_bonus', BOARD, (902, 212, 1072, 398), 0.05),
    ('board', 'node_goal', BOARD, (1082, 205, 1252, 398), 0.05),
    ('board', 'node_question', BOARD, (1262, 212, 1432, 398), 0.05),
    ('board', 'trap_spikes', BOARD, (18, 465, 222, 645), 0.05),
    ('board', 'trap_lava', BOARD, (236, 465, 444, 645), 0.05),
    ('board', 'bridge_broken', BOARD, (456, 462, 680, 662), 0.05),
    ('board', 'bridge_wood', BOARD, (686, 460, 914, 662), 0.05),
    ('board', 'bridge_stone', BOARD, (926, 470, 1164, 662), 0.05),
    ('board', 'pier', BOARD, (1166, 460, 1434, 668), 0.05),
    ('board', 'lighthouse', BOARD, (16, 715, 280, 1012), None),
    ('board', 'neon_gate', BOARD, (286, 715, 558, 1012), 0.05),
    ('board', 'snow_path', BOARD, (566, 715, 824, 1012), 0.05),
    ('board', 'forest_path', BOARD, (830, 715, 1124, 1012), 0.05),
    ('board', 'city_path', BOARD, (1126, 715, 1434, 1012), 0.05),

    ('ui', 'tab_world', UI, (398, 180, 552, 328), 0.05),
    ('ui', 'tab_karts', UI, (563, 180, 717, 328), 0.05),
    ('ui', 'tab_characters', UI, (728, 180, 882, 328), 0.05),
    ('ui', 'tab_shop', UI, (895, 180, 1049, 328), 0.05),
    ('ui', 'tab_adventure', UI, (1065, 180, 1222, 328), 0.05),
    ('ui', 'tab_settings', UI, (1238, 180, 1397, 328), 0.05),
    ('ui', 'coin', UI, (36, 430, 168, 568), 0.05),
    ('ui', 'crystal', UI, (172, 425, 298, 572), 0.05),
    ('ui', 'energy', UI, (312, 428, 420, 572), 0.05),
    ('ui', 'btn_play', UI, (476, 415, 650, 590), 0.05),
    ('ui', 'btn_dice', UI, (666, 410, 856, 590), 0.05),
    ('ui', 'btn_back', UI, (872, 430, 1028, 568), 0.05),
    ('ui', 'btn_pause', UI, (1052, 430, 1203, 568), 0.05),
    ('ui', 'chest', UI, (36, 645, 214, 812), 0.05),
    ('ui', 'map', UI, (236, 645, 420, 812), 0.05),
    ('ui', 'star', UI, (450, 655, 605, 812), 0.05),
    ('ui', 'trophy', UI, (626, 645, 805, 812), 0.05),
    ('ui', 'gift', UI, (830, 645, 1000, 812), 0.05),
    ('ui', 'scroll', UI, (1040, 645, 1195, 812), 0.05),
    ('ui', 'warning', UI, (50, 885, 215, 1035), 0.05),
    ('ui', 'skull', UI, (255, 885, 420, 1035), 0.05),
    ('ui', 'event', UI, (1220, 885, 1395, 1040), 0.05),
    ('ui', 'logo', POSES, (8, 2, 385, 182), None),
]

# Hoverboard-Rush: Seitenposen aus dem Posenbogen; die Rueckenansicht gibt es nur
# im Entwurf - daraus wird allein die Figur freigestellt, nie der Bildschirm.
HOVER_ITEMS = [
    ('hover', 'back', HOVER_REF, (292, 868, 640, 1392), 0.05),
    ('hover', 'laser', TRAPS, (305, 825, 568, 978), None),
    ('hover', 'ride', HOVER, (30, 165, 340, 500), 0.05),
    ('hover', 'boost', HOVER, (440, 605, 735, 918), 0.05),
    ('hover', 'jump', HOVER, (770, 565, 1070, 860), 0.05),
    ('hover', 'land', HOVER, (1100, 622, 1430, 922), 0.05),
]

# Tauchen: Schwimm-Zyklus, (name, x-mitte, mitte der Tauchrolle). Die Tauchrolle am Ruecken
# bewegt sich beim Schwimmen kaum - an ihr werden alle 8 Bilder ausgerichtet.
DIVE_BOX = (14, 262, 1434, 486)
DIVE_FRAMES = [(f'swim_{i+1}', x, roll) for i, (x, roll) in enumerate([
    (118, (112, 342)), (295, (289, 343)), (466, (459, 346)), (640, (624, 346)),
    (815, (796, 343)), (985, (975, 345)), (1162, (1145, 343)), (1330, (1310, 345))])]
# gemeinsame Bildgroesse und Lage der Tauchrolle darin
DIVE_SIZE = (218, 240)
DIVE_ANCHOR = (98, 92)
DIVE_ITEMS = [
    ('dive', 'swim_big', SWIM, (58, 605, 432, 878), 0.05),
    ('dive', 'jelly', TRAPS, (905, 535, 1135, 716), 0.05),
    ('dive', 'urchin', TRAPS, (1188, 535, 1406, 712), 0.05),
]
# Kristallhoehle: Bretter und Felsen malt der Code selbst (im Bogen sind sie schraeg von oben gezeichnet)
CAVE_ITEMS = [
    ('cave', 'spike_block', TRAPS, (652, 230, 832, 405), 0.05),
    ('cave', 'cluster', LOOT, (600, 200, 835, 424), None),
]
# Sauerstoff-Blase: kreisrund, deshalb geometrisch statt mit rembg (mitte x, mitte y, radius)
OXYGEN_CIRCLE = (1050, 536, 46)

# Regionsgemaelde (Bildausschnitt der Karte ohne Titelband und Textschild)
REGION_ART = [
    ('snow', (22, 262, 358, 590)),
    ('forest', (382, 262, 716, 590)),
    ('volcano', (736, 262, 1072, 590)),
    ('neon', (1092, 262, 1430, 590)),
    ('city', (22, 742, 466, 985)),
    ('beach', (488, 742, 946, 985)),
    ('bay', (968, 742, 1432, 985)),
]

_session = None


def session():
    global _session
    if _session is None:
        _session = new_session('isnet-general-use')
    return _session


def cutout(img: Image.Image) -> np.ndarray:
    """RGBA-Array mit freigestelltem Motiv."""
    res = remove(img.convert('RGB'), session=session(), post_process_mask=True)
    return np.array(res.convert('RGBA'))


def drop_specks(arr: np.ndarray, min_share) -> np.ndarray:
    if min_share is None:
        return arr
    mask = arr[:, :, 3] > 24
    lab, n = ndimage.label(mask)
    if n <= 1:
        return arr
    sizes = ndimage.sum(mask, lab, range(1, n + 1))
    keep = np.zeros(n + 1, bool)
    keep[1:] = sizes >= sizes.max() * min_share
    out = arr.copy()
    out[~keep[lab], 3] = 0
    return out


SPEEDLINE_FIX = {'jump_rise'}


def drop_speedlines(arr: np.ndarray) -> np.ndarray:
    """Entfernt hellblaue Bewegungsstriche (heller als Jeans/Halstuch) und danach
    abgetrennte Reste."""
    r, g, b = (arr[:, :, i].astype(int) for i in range(3))
    line = (b > 190) & (r > 110) & (b - r > 25) & (g > 150)
    out = arr.copy()
    out[line, 3] = 0
    return drop_specks(out, 0.04)


def trim(arr: np.ndarray, pad: int = 2):
    ys, xs = np.where(arr[:, :, 3] > 12)
    y0, y1 = max(ys.min() - pad, 0), min(ys.max() + pad + 1, arr.shape[0])
    x0, x1 = max(xs.min() - pad, 0), min(xs.max() + pad + 1, arr.shape[1])
    return arr[y0:y1, x0:x1], (x0, y0)


def save(group: str, name: str, arr: np.ndarray, manifest: dict, extra=None):
    os.makedirs(os.path.join(OUT, group), exist_ok=True)
    # WebP mit Transparenz: ca. 5-8x kleiner als PNG, laeuft in allen aktuellen Browsern
    Image.fromarray(arr).save(os.path.join(OUT, group, f'{name}.webp'), 'WEBP', quality=88, method=6)
    entry = {'w': int(arr.shape[1]), 'h': int(arr.shape[0])}
    if extra:
        entry.update(extra)
    manifest[f'{group}/{name}'] = entry


def run_strips(manifest, strips=STRIPS):
    for group, path, box, frames in strips:
        src = Image.open(path)
        arr = cutout(src.crop(box))
        mask = arr[:, :, 3] > 24
        lab, n = ndimage.label(mask)
        sizes = ndimage.sum(mask, lab, range(1, n + 1))
        coms = ndimage.center_of_mass(mask, lab, range(1, n + 1))
        centers = [x - box[0] for _, x in frames]
        owner = {}
        big = sizes.max()
        for i in range(n):
            if sizes[i] < big * 0.01:
                continue
            cx = coms[i][1]
            owner[i + 1] = int(np.argmin([abs(cx - c) for c in centers]))
        for fi, (name, _) in enumerate(frames):
            ids = [k for k, v in owner.items() if v == fi]
            sel = np.isin(lab, ids)
            frame = arr.copy()
            frame[~sel, 3] = 0
            frame = drop_specks(frame, 0.04)
            if name in SPEEDLINE_FIX:
                frame = drop_speedlines(frame)
            cut, (ox, oy) = trim(frame)
            save(group, name, cut, manifest, {'sheetX': int(ox + box[0]), 'sheetY': int(oy + box[1])})
            print('frame', name, cut.shape[1], 'x', cut.shape[0])


def swim_frame(strip: Image.Image, i: int) -> np.ndarray:
    """Ein Schwimmbild: freistellen, lose Blasen weg, auf gemeinsame Flaeche legen."""
    xs = [x for _, x, _ in DIVE_FRAMES]
    left = DIVE_BOX[0] if i == 0 else (xs[i - 1] + xs[i]) // 2 - 12
    right = DIVE_BOX[2] if i == 7 else (xs[i] + xs[i + 1]) // 2 + 12
    cell = strip.crop((left, DIVE_BOX[1], right, DIVE_BOX[3]))
    arr = drop_specks(cutout(cell), 0.2)
    w, h = DIVE_SIZE
    out = np.zeros((h, w, 4), np.uint8)
    rx, ry = DIVE_FRAMES[i][2]
    ox, oy = DIVE_ANCHOR[0] - (rx - left), DIVE_ANCHOR[1] - (ry - DIVE_BOX[1])
    sx0, sy0 = max(0, -ox), max(0, -oy)
    sx1, sy1 = min(arr.shape[1], w - ox), min(arr.shape[0], h - oy)
    out[sy0 + oy:sy1 + oy, sx0 + ox:sx1 + ox] = arr[sy0:sy1, sx0:sx1]
    return out


def drop_halo(arr: np.ndarray) -> np.ndarray:
    """Heller Leuchtschein um die Qualle: vom Rand her alles sehr Helle wegfuellen."""
    rgb = arr[:, :, :3].astype(int)
    free = (arr[:, :, 3] < 24) | ((rgb[:, :, 0] > 120) & (rgb[:, :, 1] > 200) & (rgb[:, :, 2] > 215))
    lab, _ = ndimage.label(np.pad(free, 1, constant_values=True))
    outside = (lab == lab[0, 0])[1:-1, 1:-1]
    out = arr.copy()
    keep = ndimage.binary_erosion(~outside, iterations=1, border_value=1)
    alpha = ndimage.uniform_filter(np.where(keep, out[:, :, 3], 0).astype(float), size=2)
    out[:, :, 3] = alpha.astype(np.uint8)
    return drop_specks(out, 0.05)


def round_cut(path: str, circle) -> np.ndarray:
    cx, cy, r = circle
    img = np.array(Image.open(path).convert('RGB').crop((cx - r, cy - r, cx + r, cy + r)))
    yy, xx = np.mgrid[0:2 * r, 0:2 * r]
    dist = np.hypot(xx + 0.5 - r, yy + 0.5 - r)
    return np.dstack([img, (np.clip(r - 0.5 - dist, 0, 1) * 255).astype(np.uint8)])


def run_swim(manifest):
    strip = Image.open(SWIM)
    for i, (name, _, _) in enumerate(DIVE_FRAMES):
        save('dive', name, swim_frame(strip, i), manifest)
        print('swim', name)


# Diese Teile verliert rembg teilweise (blaue Fahne, gelber Blitz, blaue Kacheln):
# dort nur den hellen Kartenhintergrund vom Rand her wegfuellen.
KEYED = {'flag', 'flag_done', 'hit', 'tab_world', 'tab_karts', 'tab_characters', 'tab_shop',
         'tab_adventure', 'tab_settings', 'btn_back', 'btn_pause'}


HALO = {'jelly'}


def keyout(img: Image.Image, tol: int = 26) -> np.ndarray:
    rgb = np.array(img.convert('RGB')).astype(int)
    h, w, _ = rgb.shape
    border = np.concatenate([rgb[0], rgb[-1], rgb[:, 0], rgb[:, -1]])
    bg = np.median(border, axis=0)
    near = (np.abs(rgb - bg).max(axis=2) < tol) & (rgb.min(axis=2) > 175)
    lab, _ = ndimage.label(near)
    edge_ids = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    bgmask = np.isin(lab, list(edge_ids))
    alpha = np.where(bgmask, 0, 255).astype(np.uint8)
    # weiche Kante: 1 px abtragen, leicht weichzeichnen
    alpha = ndimage.grey_erosion(alpha, size=(2, 2))
    alpha = ndimage.uniform_filter(alpha.astype(float), size=2).astype(np.uint8)
    return np.dstack([rgb.astype(np.uint8), alpha])


def run_items(manifest, only_names=None, items=ITEMS):
    cache = {}
    for group, name, path, box, min_share in items:
        if only_names and name not in only_names:
            continue
        src = cache.setdefault(path, Image.open(path))
        raw = keyout(src.crop(box)) if name in KEYED else cutout(src.crop(box))
        arr = drop_specks(raw, min_share)
        if name in HALO:
            arr = drop_halo(arr)
        cut, _ = trim(arr)
        save(group, name, cut, manifest)
        print('item', f'{group}/{name}', cut.shape[1], 'x', cut.shape[0])


PARALLAX = sheet('20_10_41')
# Tempel-Flucht-Ebenen aus dem Parallax-Bogen (Kachel-Innenbereich)
PARALLAX_ART = [
    ('temple_front', (26, 318, 188, 538)),
    ('temple_mid', (201, 318, 360, 538)),
    ('temple_back', (373, 318, 533, 538)),
    ('temple_far', (544, 318, 707, 538)),
    ('hover_mid', (916, 318, 1075, 538)),
    ('hover_back', (1087, 318, 1248, 538)),
    ('hover_far', (1261, 318, 1423, 538)),
]
DIVE_LAYERS = [
    ('dive_front', (26, 718, 189, 943)),
    ('dive_mid', (200, 718, 361, 943)),
    ('dive_back', (372, 718, 534, 943)),
    ('dive_far', (544, 718, 706, 943)),
]


CAVE_LAYERS = [
    ('cave_front', (739, 722, 906, 944)),
    ('cave_mid', (915, 722, 1077, 944)),
    ('cave_back', (1086, 722, 1249, 944)),
    ('cave_far', (1259, 722, 1425, 944)),
]


def run_parallax(manifest, layers=PARALLAX_ART):
    src = Image.open(PARALLAX).convert('RGB')
    for name, box in layers:
        save('parallax', name, np.array(src.crop(box).convert('RGBA')), manifest)
        print('parallax', name)


def run_regions(manifest):
    src = Image.open(REGIONS).convert('RGB')
    for name, box in REGION_ART:
        img = np.array(src.crop(box).convert('RGBA'))
        save('regions', name, img, manifest)
        print('region', name)


def main():
    only = sys.argv[1:] or ['strips', 'items', 'hover', 'dive', 'cave', 'regions', 'parallax']
    path = os.path.join(OUT, 'manifest.json')
    manifest = json.load(open(path, encoding='utf8')) if os.path.exists(path) else {}
    if 'strips' in only:
        run_strips(manifest)
    if 'items' in only:
        run_items(manifest)
    if 'hover' in only:
        run_items(manifest, items=HOVER_ITEMS)
    if 'dive' in only:
        run_swim(manifest)
        run_items(manifest, items=DIVE_ITEMS)
        save('dive', 'oxygen', round_cut(FX, OXYGEN_CIRCLE), manifest)
        run_parallax(manifest, DIVE_LAYERS)
    if 'cave' in only:
        run_items(manifest, items=CAVE_ITEMS)
        run_parallax(manifest, CAVE_LAYERS)
    if 'keyed' in only:
        run_items(manifest, KEYED)
    if 'parallax' in only:
        run_parallax(manifest)
    if 'regions' in only:
        run_regions(manifest)
    os.makedirs(OUT, exist_ok=True)
    with open(path, 'w', encoding='utf8') as f:
        json.dump(manifest, f, indent=1, sort_keys=True)
    print('fertig ->', OUT)


if __name__ == '__main__':
    main()
