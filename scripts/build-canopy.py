"""学内の樹林候補を再作成する。プロジェクト直下で python scripts/build-canopy.py
依存ライブラリは numpy、rasterio、pyproj、scipy、shapely 2.1 以降。
引数に切り出し済みの GeoTIFF があるフォルダを渡すと、その画像から作る。
"""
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
          "S2C_54TWN_20260401_0_L2A", "S2B_54TWN_20251127_0_L2A"]
WORLD = "/vsis3/esa-worldcover/v200/2021/map/ESA_WorldCover_10m_2021_v200_N42E141_Map.tif"
root = Path("data")
boundary = sh.from_geojson((root / "boundary.json").read_text())
osm = json.loads((root / "osm.json").read_text(encoding="utf-8"))
to_utm = Transformer.from_crs(4326, 32654, always_xy=True).transform
to_ll = Transformer.from_crs(32654, 4326, always_xy=True).transform
bounds = (141.497, 43.064, 141.533, 43.084)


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
    # この4シーンの COG は earthsearch:boa_offset_applied=true。共通の倍率は比で消える。
    red, nir, scl = [align(band(scene, name)) for name in ("red", "nir", "scl")]
    valid = np.isin(scl, [4, 5]) & (red > 0) & (nir > 0)
    print(scene, "valid", valid[campus].sum(), "/", campus.sum())
    return np.divide(nir - red, nir + red, out=np.full(shape, np.nan), where=valid)


aug, sep, apr, nov = map(ndvi, SCENES)
# 夏に緑があるだけの畑などを除き、既存林か WorldCover の樹木クラスと重なる場所を選ぶ。
fields = mask(polygons(f for f in osm["fields"] if f["kind"] in
                       ("meadow", "farmland", "farmyard", "construction")))
excluded = fields | mask(polygons(osm["buildings"] + osm["water"]))
summer = np.fmin(aug, sep)
trees = ((wc == 10) & (summer >= 0.50)) | (woods & (summer >= 0.60))
trees &= ~excluded & campus
trees &= uniform_filter(trees.astype(float), 3) > 0.15

# 春先・晩秋に緑が残り、夏との差が小さいほど常緑の候補とする。
# 欠測は近くの樹林から補い、周囲にも情報がなければ中立とする。
def smooth(values):
    valid = trees & np.isfinite(values)
    weight = gaussian_filter(valid.astype(float), 1.0)
    total = gaussian_filter(np.where(valid, values, 0.), 1.0)
    return np.divide(total, weight, out=np.full(shape, np.nanmedian(values[valid])), where=weight > 0.04)


retention = 0.55 * smooth(apr) + 0.45 * smooth(nov) - 0.28 * smooth(summer)
# 相対順位で、常緑の確率や個体ごとの同定結果ではない。
quantiles = np.sort(retention[trees])
score = np.searchsorted(quantiles, retention) / len(quantiles)
rows, cols = np.where(trees)
lon, lat = to_ll(*(grid * (cols + 0.5, rows + 0.5)))
cells = [[round(x * 1e6), round(y * 1e6), round(rank * 100)]
         for x, y, rank in zip(lon, lat, score[trees])]
data = dict(scenes=SCENES, worldCover="ESA WorldCover 2021 v200 N42E141",
            columns=["lonE6", "latE6", "evergreenRank"], cells=cells)
(root / "canopy.json").write_text(json.dumps(data, separators=(",", ":")) + "\n", encoding="utf-8")
print("tree cells by campus area", [int((trees & mask(g)).sum()) for g in boundary.geoms])
