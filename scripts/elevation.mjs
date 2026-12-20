// 地理院タイルの色は、標高を cm 単位の符号付き24ビット整数で表す。
// https://maps.gsi.go.jp/development/demtile.html
import { crc32, inflateSync } from "node:zlib";
import { setTimeout as wait } from "node:timers/promises";

const size = 256, zoom = 15, n = 2 ** zoom;
const signature = Buffer.from([137,80,78,71,13,10,26,10]);
const bad = () => { throw new Error("標高のPNGタイルが壊れているか、形式が変わっています"); };

// 国土地理院の 256×256、非インターレース RGB8 だけを受け付ける。
// 欠測値と壊れたファイルは区別し、後者なら配信用データを更新しない。
export function decodeElevation(png) {
  if (!png.subarray(0, 8).equals(signature)) bad();
  const parts = [];
  let end = false;
  for (let i = 8; i + 12 <= png.length;) {
    const bytes = png.readUInt32BE(i), stop = i + 8 + bytes;
    if (stop + 4 > png.length || crc32(png.subarray(i + 4, stop)) !== png.readUInt32BE(stop)) bad();
    const kind = png.toString("ascii", i + 4, i + 8);
    if (i === 8 && kind !== "IHDR") bad();
    if (kind === "IHDR" && (bytes !== 13 || png.readUInt32BE(i+8) !== size ||
        png.readUInt32BE(i+12) !== size || png[i+16] !== 8 || png[i+17] !== 2 ||
        png[i+18] || png[i+19] || png[i+20])) bad();
    if (kind === "IDAT") parts.push(png.subarray(i + 8, stop));
    if (kind === "IEND") { end = true; break; }
    i = stop + 4;
  }
  if (!end || !parts.length) bad();
  const stride = 3 * size + 1, length = stride * size;
  const pixels = inflateSync(Buffer.concat(parts), { maxOutputLength: length });
  if (pixels.length !== length) bad();
  const heights = new Float64Array(size*size);
  for (let j = 0, k = 0; j < size; j++) {
    const row = j * stride, filter = pixels[row];
    if (filter > 4) bad();
    for (let i = 1; i < stride; i++) {
      const at = row + i;
      const left = i > 3 ? pixels[at-3] : 0, up = j ? pixels[at-stride] : 0;
      const corner = j && i > 3 ? pixels[at-stride-3] : 0;
      if (filter === 1) pixels[at] += left;
      if (filter === 2) pixels[at] += up;
      if (filter === 3) pixels[at] += (left + up) >> 1;
      if (filter === 4) {
        const a = Math.abs(up-corner), b = Math.abs(left-corner), c = Math.abs(left+up-2*corner);
        pixels[at] += a <= b && a <= c ? left : b <= c ? up : corner;
      }
      if (i % 3 === 0) {
        const value = pixels.readIntBE(at-2, 3);
        heights[k++] = value === -8388608 ? NaN : value / 100;
      }
    }
  }
  return heights;
}

export async function readTile(path) {
  await wait(220);
  const res = await fetch("https://cyberjapandata.gsi.go.jp/xyz/" + path, {
    headers: { "User-Agent": "rakuno-wildlife-demo/0.1 (campus 3D demo)" },
    signal: AbortSignal.timeout(30000),
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error("標高取得 " + res.status + " " + path);
  return Buffer.from(await res.arrayBuffer());
}

const lonToX = lon => (lon+180) * n / 360;
const latToY = lat => (1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI) * n / 2;
const yToLat = y => Math.atan(Math.sinh(Math.PI * (1 - 2*y/n))) * 180 / Math.PI;

// 各点の出典は DEM5A → B → C → DEM10B の順。最後のものだけ1段粗い親タイル。
// 江別市付近では1区画を176分割すると約5.1m間隔になり、元の測点間隔に近い。
export async function campusElevation(bbox, read = readTile, divisions = 176) {
  const x0 = Math.floor(lonToX(bbox.west)), x1 = Math.floor(lonToX(bbox.east));
  const y0 = Math.floor(latToY(bbox.north)), y1 = Math.floor(latToY(bbox.south));
  const width = (x1+1-x0)*size, height = (y1+1-y0)*size;
  const raw = new Float64Array(width*height).fill(NaN);
  const parents = new Map();
  for (let y=y0; y<=y1; y++) for (let x=x0; x<=x1; x++) {
    let missing = size*size;
    for (const layer of ["dem5a_png","dem5b_png","dem5c_png","dem_png"]) {
      const parent = layer === "dem_png";
      const key = parent ? layer+"/14/"+(x>>1)+"/"+(y>>1)+".png" : layer+"/"+zoom+"/"+x+"/"+y+".png";
      let data = parents.get(key);
      if (data === undefined) {
        const buffer = await read(key);
        data = buffer && decodeElevation(buffer);
        if (parent) parents.set(key, data);
      }
      if (!data) continue;
      for (let j=0; j<size; j++) for (let i=0; i<size; i++) {
        const at = ((y-y0)*size+j)*width+(x-x0)*size+i;
        if (Number.isFinite(raw[at])) continue;
        const index = parent ? ((y%2)*128+(j>>1))*size+(x%2)*128+(i>>1) : j*size+i;
        if (Number.isFinite(data[index])) { raw[at] = data[index]; missing--; }
      }
      if (!missing) break;
    }
    if (missing) throw new Error("標高の欠測 " + x + "/" + y + " " + missing + "点");
  }

  // タイルのデータは画素の中心にある。四隅から始まるゲームの格子へつなぎ直す。
  const w = (x1+1-x0)*divisions+1, h = (y1+1-y0)*divisions+1, data = [];
  for (let j=0; j<h; j++) {
    const v = Math.min(height-1, Math.max(0,j*size/divisions-.5));
    const b = Math.min(height-2,Math.floor(v)), t = v-b;
    for (let i=0; i<w; i++) {
      const u = Math.min(width-1, Math.max(0,i*size/divisions-.5));
      const a = Math.min(width-2,Math.floor(u)), s = u-a, k = b*width+a;
      const rise = (raw[k]*(1-s) + raw[k+1]*s)*(1-t) + (raw[k+width]*(1-s) + raw[k+width+1]*s)*t;
      data.push(Math.round(rise*10)/10);
    }
  }
  return { w, h, data, west:x0/n*360-180, east:(x1+1)/n*360-180, north:yToLat(y0), south:yToLat(y1+1) };
}
