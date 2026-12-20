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
          "S2B_54TWN_20260106_1_L2A", "S2B_54TWN_20260225_0_L2A",
          "S2A_54TWN_20261010_1_L2A", "S2B_54TWN_20261023_1_L2A"]
WORLD = "/vsis3/esa-worldcover/v200/2021/map/ESA_WorldCover_10m_2021_v200_N42E141_Map.tif"
# CHMv2。下の2区画で学内全域を覆う。配信するのはゲーム用に
# 集計・補正した数値だけ。出典と原画像の撮影時期は src/ui/licenses.js に記載。
CHM = "/vsicurl/https://dataforgood-fb-data.s3.amazonaws.com/forests/v2/global/dinov3_global_chm_v2_ml3/chm/"
CHM_TILES = ["1312230232", "1312232010"]
root = Path("data")
boundary = sh.from_geojson((root / "boundary.json").read_text())
osm = json.loads((root / "osm.json").read_text(encoding="utf-8"))
to_utm = Transformer.from_crs(4326, 32654, always_xy=True).transform
to_ll = Transformer.from_crs(32654, 4326, always_xy=True).transform
bounds = (141.492, 43.060, 141.538, 43.094)


def read(url, filename, area=bounds):
    with rio.Env(AWS_NO_SIGN_REQUEST="YES", GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR"), \
            rio.open(Path(sys.argv[1]) / filename if len(sys.argv) > 1 else url) as src:
        win = from_bounds(*transform_bounds(4326, src.crs, *area), transform=src.transform)
        a, b = win.toslices()
        window = rio.windows.Window.from_slices(a, b).intersection(rio.windows.Window(0,0,src.width,src.height))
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
# 境界にかかる10m格子も対象にする。北の圃場に沿う林は格子の中心が
# 道路側に外れる。幹を置くときは必ず実際の座標で敷地内に絞る。
touches = rasterize([sh.transform(boundary, to_utm, interleaved=False)],
                    out_shape=shape, transform=grid, all_touched=True).astype(bool)
woods = mask(polygons(osm["woods"]))
wc = align(read(WORLD, "wc-map.tif"))


def crown_heights():
    # 2019年5月の樹冠。道路と白樺並木の左右を横断する断面に合わせ、
    # 上空から見た樹冠のずれを西2m、南4mほど戻す。幹の測量値ではない。
    frame = grid * rio.Affine.scale(.1, .1)
    chm = np.zeros((shape[0]*10,shape[1]*10), dtype=np.uint8)
    for tile in CHM_TILES:
        src, affine, source_crs = read(CHM+tile+".tif", "chm-"+tile+".tif",
                                       (141.498,43.065,141.5316,43.0834))
        reproject(src, chm, src_transform=affine, src_crs=source_crs, dst_transform=frame,
                  dst_crs=crs, init_dest_nodata=False, resampling=rio.enums.Resampling.bilinear)
    # 別の区画へ回り込まないよう外側はゼロのままにする。
    offset = np.zeros_like(chm)
    offset[4:,:-2] = chm[:-4,2:]
    # 10m格子を北西・北東・南西・南東に四分割して、各5mの中の
    # 上位の高さを残す。畑の草やごく小さな孤立点は木の列として扱わない。
    samples = offset.reshape(shape[0],2,5,shape[1],2,5).transpose(0,3,1,4,2,5).reshape(*shape,4,25)
    support = (samples >= 3).sum(axis=-1)
    crown = np.partition(samples,19,axis=3)[:,:,:,19]
    crown[(support<6) | (crown<3)] = 0
    return crown, support.sum(axis=2)/100


crown, canopy_cover = crown_heights()


def ndvi(scene):
    # 各画像は反射率のオフセットを適用済み。共通の倍率は比で消える。
    red, nir, scl = [align(band(scene, name)) for name in ("red", "nir", "scl")]
    # 冬は樹冠と雪が同じ画素に入るため積雪区分も使う。雲とその影は全季節で除く。
    valid = np.isin(scl, [4, 5, 11] if scene in SCENES[4:6] else [4, 5]) & (red > 0) & (nir > 0)
    print(scene, "valid", valid[campus].sum(), "/", campus.sum())
    return np.divide(nir - red, nir + red, out=np.full(shape, np.nan), where=valid)


aug, sep, apr, nov, jan, feb, early, late = map(ndvi, SCENES)
summer = np.fmin(aug, sep)
# 夏に緑があるだけの畑などを除き、既存林か WorldCover の樹木クラスと重なる場所を選ぶ。
plots = polygons(f for f in osm["fields"] if f["kind"] in
                 ("meadow", "farmland", "farmyard", "construction"))
# 10mの格子が畑をまたぐ場所は、縁の木まで丸ごと消さない。
# 畑側に中心がある格子は、夏秋の緑と高さの裏付けがある場合だけ残す。
# 実際の幹は campus-trees.js で境界の外側に限って置く。
projected = sh.transform(plots, to_utm, interleaved=False)
margin = projected.difference(projected.buffer(-5))
edge = rasterize([margin], out_shape=shape, transform=grid).astype(bool)
edge &= (crown.max(axis=2) >= 5) & (canopy_cover >= .16)
edge &= (summer >= .5) & (np.minimum(early, late) >= .45)
fields = mask(plots) & ~edge
water = mask(polygons(osm["water"]))
# 枝が池にせり出す所では、画素の中心が水面でも岸の一部は樹冠に覆われる。
# 候補は陸と重なる縁だけ。ゲーム側で幹の位置を個別に調べ、水際から離す。
shore = (uniform_filter(water.astype(float), 3) < .99) & (canopy_cover >= .35)
shore &= (crown.max(axis=2) >= 6) & (summer >= .6) & (np.minimum(early,late) >= .5)
excluded = fields | mask(polygons(osm["buildings"])) | (water & ~shore)
trees = ((wc == 10) & (summer >= 0.50)) | (woods & (summer >= 0.60))
# 秋の2枚とも緑が少ない場所は開けたままにする。既存の林で夏の観測が
# 欠けた場合のみ、両方の秋画像で緑が十分に残っていれば補う。
trees &= ~((early < .38) & (late < .38))
trees |= woods & (wc == 10) & ~np.isfinite(summer) & (np.minimum(early, late) >= .65)
trees &= uniform_filter(trees.astype(float), 3) > 0.15
# 2019年に推定した木の広がりと、2026年の夏秋両方の緑が重なる
# 場所なら、林ポリゴンから漏れた細い並木・校舎の間の林も候補にする。
peak = crown.max(axis=2)
trees &= (~campus | (peak >= 3) | (woods & (summer >= .68) & (late >= .58)))
trees |= campus & (peak >= 5) & (canopy_cover >= .16) & (summer >= .43) & (np.fmin(early,late) >= .40)
# 道・住宅地の影が混じる縁では樹高と秋の2時点を優先する。
trees |= touches & (peak >= 6) & (canopy_cover >= .24) & (summer >= .34) & (np.minimum(early,late) >= .45)
trees &= ~excluded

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

# 葉のある時期の緑と周囲30m四方の連続性で林縁と林内を描き分ける。
# 樹木候補の四分位などから決めた描画上の目安。被覆率や実際の本数ではない。
def ramp(values, low, high):
    return np.clip((values-low)/(high-low), 0, 1)


neighbors = uniform_filter(trees.astype(float), 3)
late_green = (smooth(early) + smooth(late)) * .5
signal = .48*ramp(smooth(summer), .55, .88) + .32*ramp(late_green, .48, .81)
signal += .20*ramp(neighbors, .22, .95)
signal = np.where(peak>=3, signal*.48 + canopy_cover*.52, signal*.4)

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
# 緑の濃い低木は近傍の判定だけに使い、幹を置けない区画は配信しない。
trees &= touches & (peak >= 3)
rows, cols = np.where(trees)
lon, lat = to_ll(*(grid * (cols + 0.5, rows + 0.5)))
cells = [[round(x * 1e6), round(y * 1e6)] for x, y in zip(lon, lat)]
data = dict(scenes=SCENES, worldCover="ESA WorldCover 2021 v200 N42E141",
            columns=["lonE6", "latE6"], cells=cells, conifer=cover,
            chm=dict(source="CHMv2",tiles=CHM_TILES,date="2019-05",
                     quadrants=base64.b64encode(crown[trees].tobytes()).decode()),
            density=base64.b64encode(np.rint(signal[trees]*255).astype(np.uint8).tobytes()).decode())
print("density quartiles", np.percentile(signal[trees], [0, 25, 50, 75, 100]))
(root / "canopy.json").write_text(json.dumps(data, separators=(",", ":")) + "\n", encoding="utf-8")
print("tree cells by campus area", [int((trees & mask(g)).sum()) for g in boundary.geoms])
