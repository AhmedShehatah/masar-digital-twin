"""
Builds public/data/imagery/sat-2006.jpg, the 2006 satellite base map.

No high-resolution imagery of the campus exists online for 2006 (Esri's archive
starts in 2010), so this fuses two real 2006 scenes from the public archives on
Microsoft Planetary Computer:

  * ASTER L1T, 23 Dec 2006, 15 m: gives the detail (brightness)
  * Landsat 5 surface reflectance, 29 Nov 2006, 30 m: gives the true colors

The result is tone-matched to Esri's 2010 imagery so the years blend when the
time machine switches between them.

Needs numpy and pillow:  python scripts/build_imagery_2006.py
Keep BOUNDS in sync with SAT_2006_BOUNDS in src/map/basemaps.ts.
"""
import io
import math
import subprocess
from pathlib import Path

import numpy as np
from numpy.lib.stride_tricks import sliding_window_view
from PIL import Image

W, S, E, N = 31.60, 26.39, 31.74, 26.53
ASTER = 'AST_L1T_00312232006083557_20150517134015'
LANDSAT = 'LT05_L2SP_175042_20061129_02_T1'
ESRI_2010 = 10  # Wayback release with the Feb 2010 capture
OUT = Path(__file__).resolve().parent.parent / 'public/data/imagery/sat-2006.jpg'

API = 'https://planetarycomputer.microsoft.com/api/data/v1/item/crop'


def fetch(url: str) -> bytes:
    r = subprocess.run(['curl', '-sfL', '-m', '120', url], capture_output=True)
    if r.returncode:
        raise SystemExit(f'download failed: {url}')
    return r.stdout


def crop(collection: str, item: str, query: str) -> np.ndarray:
    url = f'{API}/{W},{S},{E},{N}.npy?collection={collection}&item={item}&{query}'
    return np.load(io.BytesIO(fetch(url)), allow_pickle=True).astype(np.float64)


def blur(x: np.ndarray, k: int) -> np.ndarray:
    pad = [(k // 2, k // 2)] * 2 + [(0, 0)] * (x.ndim - 2)
    return sliding_window_view(np.pad(x, pad, mode='edge'), (k, k), axis=(0, 1)).mean(axis=(-1, -2))


def esri_reference(h: int, w: int) -> np.ndarray:
    """Esri's 2010 imagery resampled onto the crop's lat/lon grid."""
    z = 14
    n = 2 ** z
    tx = lambda lon: (lon + 180) / 360 * n
    ty = lambda lat: (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
    x0, x1, y0, y1 = int(tx(W)), int(tx(E)), int(ty(N)), int(ty(S))
    mos = np.zeros(((y1 - y0 + 1) * 256, (x1 - x0 + 1) * 256, 3))
    for X in range(x0, x1 + 1):
        for Y in range(y0, y1 + 1):
            tile = fetch(f'https://wayback.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/WMTS/1.0.0/default028mm/MapServer/tile/{ESRI_2010}/{z}/{Y}/{X}')
            mos[(Y - y0) * 256:(Y - y0 + 1) * 256, (X - x0) * 256:(X - x0 + 1) * 256] = np.asarray(Image.open(io.BytesIO(tile)).convert('RGB'))
    px = ((np.array([tx(W + (i + 0.5) / w * (E - W)) for i in range(w)]) - x0) * 256).astype(int)
    py = ((np.array([ty(N - (j + 0.5) / h * (N - S)) for j in range(h)]) - y0) * 256).astype(int)
    return blur(mos, 3)[py[:, None], px[None, :]]


def main() -> None:
    aster = crop('aster-l1t', ASTER, 'assets=VNIR&asset_bidx=VNIR%7C1,2,3&max_size=4096')
    _, h, w = aster.shape
    land = crop('landsat-c2-l2', LANDSAT, f'assets=red&assets=green&assets=blue&width={w}&height={h}')
    mask = (aster[3] > 0) & (land[3] > 0)

    # Landsat colors (surface reflectance), ASTER detail (mean of its green and red bands)
    rgb = (land[:3].transpose(1, 2, 0) * 0.0000275 - 0.2).clip(0.001, 1)
    lum_l = rgb.mean(-1)
    lum_a = (aster[0] + aster[1]) / 2
    detail = lum_a / (blur(lum_a, 5) / blur(lum_l, 5))
    out = rgb / lum_l[..., None] * detail[..., None]

    # tone-match to Esri 2010 on its warm, high-resolution pixels (skips its bluish fill-in tiles)
    ref = esri_reference(h, w)
    m = mask & ((ref[..., 0] - ref[..., 2] > 12) | (ref[..., 1] > ref[..., 0]))
    for c in range(3):
        o, r = out[..., c][m], ref[..., c][m]
        out[..., c] = r.mean() + (out[..., c] - o.mean()) * (r.std() / o.std())
    g = out.mean(-1, keepdims=True)
    out = (g + (out - g) * 1.35).clip(0, 255)
    out[~mask] = 0

    OUT.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(out.astype(np.uint8)).save(OUT, quality=88, optimize=True)
    print(f'{OUT} {w}x{h}, {mask.mean():.1%} covered')


if __name__ == '__main__':
    main()
