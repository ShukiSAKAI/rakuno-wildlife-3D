"""学内の樹林候補を再作成する。プロジェクト直下で python scripts/build-canopy.py
依存ライブラリは numpy、rasterio、pyproj、scipy、shapely 2.1 以降。
引数に切り出し済みの GeoTIFF があるフォルダを渡すと、その画像から作る。
"""
import base64
import json
import sys
from pathlib import Path

import numpy as np
import rasterio as rio
from rasterio.warp import reproject, transform_bounds
from rasterio.windows import from_bounds
from rasterio.features import rasterize
from pyproj import Transformer
from scipy.ndimage import gaussian_filter, uniform_filter
import shapely as sh

SCENES = ["S2A_54TWN_20260811_1_L2A", "S2B_54TWN_20260923_0_L2A",
          "S2C_54TWN_20260401_0_L2A", "S2B_54TWN_20251127_0_L2A",
          "S2B_54TWN_20260106_1_L2A", "S2B_54TWN_20260225_0_L2A"]
WORLD = "/vsis3/esa-worldcover/v200/2021/map/ESA_WorldCover_10m_2021_v200_N42E141_Map.tif"
root = Path("data")
boundary = sh.from_geojson((root / "boundary.json").read_text())
osm = json.loads((root / "osm.json").read_text(encoding="utf-8"))
to_utm = Transformer.from_crs(4326, 32654, always_xy=True).transform
to_ll = Transformer.from_crs(32654, 4326, always_xy=True).transform
bounds = (141.492, 43.060, 141.538, 43.094)


def read(url, filename):
    with rio.Env(AWS_NO_SIGN_REQUEST="YES", GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR"), \
            rio.open(Path(sys.argv[1]) / filename if len(sys.argv) > 1 else url) as src:
        win = from_bounds(*transform_bounds(4326, src.crs, *bounds), transform=src.transform)
        a, b = win.toslices()
        window = rio.windows.Window.from_slices(a, b)
        return src.read(1, window=window), src.window_transform(window), src.crs


def band(scene, name):
    date = scene[10:18]
    key = {"red": "B04", "nir": "B08", "scl": "SCL"}[name]
    url = ("/vsis3/sentinel-cogs/sentinel-s2-l2a-cogs/54/T/WN/"
           f"{date[:4]}/{int(date[4:6])}/{scene}/{key}.tif")
    return read(url, f"{date}-{name}.tif")


ref, grid, crs = band(SCENES[0], "red")
assert crs.to_epsg() == 32654 and grid.a == 10 and grid.e == -10
shape = ref.shape


def align(data):
    src, affine, source_crs = data
    dst = np.zeros(shape, dtype=np.float32)
    reproject(src, dst, src_transform=affine, src_crs=source_crs, dst_transform=grid,
              dst_crs=crs, resampling=rio.enums.Resampling.nearest)
    return dst


def mask(poly):
    projected = sh.transform(poly, to_utm, interleaved=False)
    return rasterize([projected], out_shape=shape, transform=grid).astype(bool)


def polygons(features):
    return sh.union_all([sh.Polygon(f["pts"]).buffer(0) for f in features if len(f["pts"]) >= 3])


campus = mask(boundary)
woods = mask(polygons(osm["woods"]))
wc = align(read(WORLD, "wc-map.tif"))


def ndvi(scene):
    # 各画像は反射率のオフセットを適用済み。共通の倍率は比で消える。
    red, nir, scl = [align(band(scene, name)) for name in ("red", "nir", "scl")]
    # 冬は樹冠と雪が同じ画素に入るため積雪区分も使う。雲とその影は全季節で除く。
    valid = np.isin(scl, [4, 5, 11] if scene in SCENES[4:] else [4, 5]) & (red > 0) & (nir > 0)
    print(scene, "valid", valid[campus].sum(), "/", campus.sum())
    return np.divide(nir - red, nir + red, out=np.full(shape, np.nan), where=valid)


aug, sep, apr, nov, jan, feb = map(ndvi, SCENES)
# 夏に緑があるだけの畑などを除き、既存林か WorldCover の樹木クラスと重なる場所を選ぶ。
fields = mask(polygons(f for f in osm["fields"] if f["kind"] in
                       ("meadow", "farmland", "farmyard", "construction")))
excluded = fields | mask(polygons(osm["buildings"] + osm["water"]))
summer = np.fmin(aug, sep)
trees = ((wc == 10) & (summer >= 0.50)) | (woods & (summer >= 0.60))
trees &= ~excluded
trees &= uniform_filter(trees.astype(float), 3) > 0.15

# 雲で欠けた場所を近くの林から補う。観測できた画素では局所的な差を残す。
def smooth(values):
    valid = trees & np.isfinite(values)
    weight = gaussian_filter(valid.astype(float), 1.0)
    total = gaussian_filter(np.where(valid, values, 0.), 1.0)
    local = np.divide(total, weight, out=np.zeros(shape), where=weight > 0.04)
    return np.where(valid, 0.75 * values + 0.25 * local, local)


# 夏から春先・晩秋への緑の減り方を、積雪期の緑で補う。係数は景観再現用の近似。
winter = (smooth(jan) + smooth(feb)) / 2
spring, autumn = smooth(apr), smooth(nov)
retention = (spring + autumn) / 2 - 0.35 * smooth(summer) + winter
# 学内の樹林を緑の弱い群・中間・強い群に分け、強い群を常緑針葉樹と推定。
# 各群の本数を指定せず、中心値からの距離だけで判定する。
sample = retention[trees & campus]
centers = np.percentile(sample, [10, 50, 90])
for _ in range(50):
    labels = np.argmin(abs(sample[:, None] - centers), axis=1)
    means = np.array([sample[labels == i].mean() for i in range(3)])
    if np.allclose(centers, means):
        break
    centers = means
threshold = centers[1:].mean()
# 雪で樹冠が隠れた混交林も拾う。観察地点と照合した学内用の目安で、樹種の同定ではない。
persistent = (np.minimum(spring, autumn) >= 0.48) & (spring + autumn >= 1) & (winter >= 0.08)
conifer = (retention >= threshold) | persistent
print("centers", centers, "threshold", threshold, "conifer cells", (conifer & trees & campus).sum())

# 周辺の林や散策路でも実際の幹の位置から同じ10m格子を引けるよう、1画素1ビットで保存。
# 小範囲なので格子の中心と東・南の単位ベクトルで経緯度を近似する。
h, w = shape
def ll(col, row):
    return np.array(to_ll(*(grid * (col, row))))

mid = ll(w / 2, h / 2)
dx = (ll(w, h / 2) - ll(0, h / 2)) / w
dy = (ll(w / 2, h) - ll(w / 2, 0)) / h
origin = mid - (dx * w + dy * h) / 2
axes = [origin, origin + dx, origin + dy]
for x in (0, w):
    for y in (0, h):
        assert np.linalg.norm((origin + dx*x + dy*y - ll(x, y)) * [81400, 111320]) < 1
cover = dict(width=w, height=h, axes=[p.tolist() for p in axes],
             bits=base64.b64encode(np.packbits(conifer).tobytes()).decode())
trees &= campus
rows, cols = np.where(trees)
lon, lat = to_ll(*(grid * (cols + 0.5, rows + 0.5)))
cells = [[round(x * 1e6), round(y * 1e6)] for x, y in zip(lon, lat)]
data = dict(scenes=SCENES, worldCover="ESA WorldCover 2021 v200 N42E141",
            columns=["lonE6", "latE6"], cells=cells, conifer=cover)
(root / "canopy.json").write_text(json.dumps(data, separators=(",", ":")) + "\n", encoding="utf-8")
print("tree cells by campus area", [int((trees & mask(g)).sum()) for g in boundary.geoms])
