// 地面を構成する2枚の三角形に沿って、高さや法線の各成分を補間する。
export function sampleTerrain(grid, x, z, values = grid.heights, stride = 1, channel = 0) {
  const { x0, z0, dx, dz, nx, nz } = grid;
  const u = Math.max(0, Math.min(nx, (x - x0) / dx));
  const v = Math.max(0, Math.min(nz, (z - z0) / dz));
  const i = Math.min(nx - 1, Math.floor(u)), j = Math.min(nz - 1, Math.floor(v));
  const a = (i + j * (nx + 1)) * stride + channel, b = a + (nx + 1) * stride;
  const c = b + stride, d = a + stride;
  const fu = u - i, fv = v - j;
  return fu + fv <= 1
    ? values[a] + (values[d] - values[a]) * fu + (values[b] - values[a]) * fv
    : values[c] + (values[b] - values[c]) * (1 - fu) + (values[d] - values[c]) * (1 - fv);
}
