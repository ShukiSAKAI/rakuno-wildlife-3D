// 候補は10m格子の中心。画像の順位を樹種の確率としては扱わない。
export function campusTrees({ canopy, toXZ, inCampus, blocked, avenue, fields, pointInPoly, trail, noise }) {
  const cells = canopy?.cells;
  if (!Array.isArray(cells) || !cells.length || !cells.every((p) => Array.isArray(p) && p.length === 3 &&
    p.every(Number.isFinite) && p[2] >= 0 && p[2] <= 100)) return [];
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
  for (const [i, j, rank] of cells) {
    const [cx, cz] = toXZ(i / 1e6, j / 1e6);
    // 散策路では既存の密度を保ち、最寄りの画素で常緑樹の配置にだけ重みを付ける。
    let overlaps = false;
    for (const pt of trail) {
      const distance = (pt.x - cx) ** 2 + (pt.z - cz) ** 2;
      if (distance < 10 ** 2) overlaps = true;
      if (distance < (pt.nearest ?? 16 ** 2)) {
        pt.nearest = distance;
        pt.rank = rank;
      }
    }
    if (overlaps) continue;
    const x = cx + (noise(i, j, 11) - 0.5) * 5, z = cz + (noise(i, j, 12) - 0.5) * 5;
    if (!inCampus(x, z) || nearAvenue(x, z) || blocked(x, z) ||
        plots.some((poly) => pointInPoly(x, z, poly))) continue;
    extra.push({ x, z, i, j, rank, campus: true });
  }
  return extra;
}

// 常緑らしさの高い場所に針葉樹を寄せつつ、林ごとに広葉樹も混ぜる。
export function splitBySeason(points, count, noise) {
  const weight = (p) => (p.rank ?? 50) + 65 * noise(p.i, p.j, 31);
  const sorted = [...points].sort((a, b) => weight(b) - weight(a));
  return [sorted.slice(0, count), sorted.slice(count)];
}
