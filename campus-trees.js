// 東・南に1画素進むベクトルから、幹の座標を衛星画像の列と行に戻す。
export function coniferLookup(canopy, toXZ) {
  const { width, height, axes, bits } = canopy?.conifer ?? {};
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 ||
      !Array.isArray(axes) || axes.length !== 3 || typeof bits !== "string" ||
      !axes.every(p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite))) return null;
  let bytes;
  try { bytes = atob(bits); } catch { return null; }
  if (bytes.length !== Math.ceil(width * height / 8)) return null;
  const [[x0, z0], [x1, z1], [x2, z2]] = axes.map(([lon, lat]) => toXZ(lon, lat));
  const a = x1 - x0, b = x2 - x0, c = z1 - z0, d = z2 - z0;
  const det = a * d - b * c;
  if (!det) return null;
  return (x, z) => {
    const i = Math.floor(((x - x0) * d - (z - z0) * b) / det);
    const j = Math.floor(((z - z0) * a - (x - x0) * c) / det);
    if (i < 0 || j < 0 || i >= width || j >= height) return false;
    const k = j * width + i;
    return Boolean(bytes.charCodeAt(k >> 3) & (128 >> (k & 7)));
  };
}

export function campusTrees({ canopy, toXZ, inCampus, blocked, avenue, fields, pointInPoly, trail, noise }) {
  const cells = canopy?.cells;
  if (!Array.isArray(cells) || !cells.length || !cells.every((p) => Array.isArray(p) && p.length === 2 &&
    p.every(Number.isFinite))) return [];
  const plots = fields.filter((f) => ["pasture", "field", "corn", "bare", "paddy"].includes(f.kind))
    .map((f) => f.pts.map(([lon, lat]) => toXZ(lon, lat)));
  const road = avenue.map(([lon, lat]) => toXZ(lon, lat));
  function nearAvenue(x, z) {
    for (let i = 1; i < road.length; i++) {
      const [ax, az] = road[i - 1], [bx, bz] = road[i];
      const dx = bx - ax, dz = bz - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
      if (Math.hypot(x - ax - dx * t, z - az - dz * t) < 11) return true;
    }
    return false;
  }

  const extra = [];
  for (const [i, j] of cells) {
    const [cx, cz] = toXZ(i / 1e6, j / 1e6);
    if (trail.some(pt => (pt.x - cx) ** 2 + (pt.z - cz) ** 2 < 10 ** 2)) continue;
    const x = cx + (noise(i, j, 11) - 0.5) * 5, z = cz + (noise(i, j, 12) - 0.5) * 5;
    if (!inCampus(x, z) || nearAvenue(x, z) || blocked(x, z) ||
        plots.some((poly) => pointInPoly(x, z, poly))) continue;
    extra.push({ x, z, i, j, campus: true });
  }
  return extra;
}
