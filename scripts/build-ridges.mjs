// 大学付近から見た山並みを地理院タイル（DEM10B）から計算する。
// node scripts/build-ridges.mjs --fetch で再作成。散歩中の通信はない。
// https://maps.gsi.go.jp/development/ichiran.html
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { decodeElevation, readTile } from "./elevation.mjs";

const origin = { longitude:141.51084, latitude:43.07533, eye:49.1 };
const count = 3072, radius = 6371000, phi = origin.latitude*Math.PI/180;
const C = Math.cos(phi), S = Math.sin(phi);
const zones = [[11,1650,18000,35],[10,18000,87500,72]];
const tiles = new Map();
const key = (z,x,y) => z*2**24+x*4096+y;
const mapY = lat => .5-Math.asinh(Math.tan(lat))/(2*Math.PI);

async function getTiles(z,minimum,limit,source) {
  const n = 2**z, step = 2*Math.PI*radius*C/n;
  const ox = (.5+origin.longitude/360)*n, oy = mapY(phi)*n;
  const range = Math.ceil(limit/step);
  for (let y=Math.floor(oy)-range; y<=Math.floor(oy)+range; y++) {
    for (let x=Math.floor(ox)-range; x<=Math.floor(ox)+range; x++) {
      const a=Math.abs(x+.5-ox), b=Math.abs(y+.5-oy);
      if (Math.hypot(Math.max(0,a-.5),Math.max(0,b-.5))*step>limit*1.021+300 ||
          Math.hypot(a+.5,b+.5)*step<minimum*.97-300) continue;
      const tile = "dem_png/"+z+"/"+x+"/"+y+".png";
      let data;
      if (source === "--fetch") data=await readTile(tile);
      else {
        // 陸のない区画は標高タイルがない。手元で再確認するときも他の欠損は許さない。
        try { data=readFileSync(resolve(source,tile.replaceAll("/","-"))); }
        catch (e) {
          if (e.code!=="ENOENT" || z!==10 ||
              ![913372,912373,912374,913374,913379,914379,915379].includes(x*1000+y)) throw e;
        }
      }
      if (data) tiles.set(key(z,x,y),decodeElevation(data));
      else if (z===11) throw new Error("大学周辺の標高がありません "+tile);
    }
  }
}

function pixel(z,x,y) {
  const id = key(z,x>>8,y>>8);
  if (!tiles.has(id)) return NaN;
  return tiles.get(id)[(x & 255)+(y & 255)*256];
}

// 方位ごとの視線に沿って球面上を進む。近い斜面ほど細かく取り、
// 標高だけで決めず、観察者の水平線からの仰角を比べる。
function scan(profile, z, start, limit, spacing) {
  const size = 256*2**z;
  const rings=[];
  for (let r=start;r<limit;r+=spacing) {
    const angle=r/radius;
    rings.push({c:Math.cos(angle),s:Math.sin(angle),channel:r<6800?2:r<32500?1:0});
  }
  for (let k=0;k<count;k++) {
    // 空のテクスチャ座標は左端が西、1/4が北、中央が東、3/4が南。
    const theta=(k+.5)/count*2*Math.PI - Math.PI;
    const east=Math.cos(theta), north=-Math.sin(theta);
    for (const {c,s,channel} of rings) {
      const sinLat=S*c+C*s*north;
      const dLon=Math.atan2(east*s*C,c-S*sinLat);
      const px=(.5+origin.longitude/360+dLon/(2*Math.PI))*size-.5;
      const py=mapY(Math.asin(sinLat))*size-.5;
      const x=Math.floor(px),y=Math.floor(py),u=px-x,v=py-y;
      const h=(pixel(z,x,y)*(1-u)+pixel(z,x+1,y)*u)*(1-v)
        +(pixel(z,x,y+1)*(1-u)+pixel(z,x+1,y+1)*u)*v;
      if (!Number.isFinite(h)) continue;
      const angle = Math.atan2((radius+h)*c-radius-origin.eye,(radius+h)*s);
      const i=3*k+channel;
      if (angle>profile[i]) profile[i]=angle;
    }
  }
}

const source = process.argv[2];
if (!source) throw new Error("--fetch または標高タイルを置いたフォルダを指定してください");
const profile = new Float64Array(count*3);
for (const zone of zones) {
  await getTiles(...zone.slice(0,3),source);
  scan(profile,...zone);
}
if (tiles.size<49 || Math.max(...profile)<.019 || Math.max(...profile)>.061) {
  throw new Error("山並みの範囲を確認してください");
}
const packed=Buffer.from(profile.map(a=>Math.round(a*4096)));
const header="// 国土地理院の標高タイルを加工。西から北、東、南の順に並べた遠・中・近景の仰角。\n"+
  "// scripts/build-ridges.mjs で生成。角度の単位は 1/4096 ラジアン。\n";
const data="export const ridges = "+JSON.stringify(packed.toString("base64"))+";\n";
writeFileSync(new URL("../src/world/hill-profile.js",import.meta.url),header+data);
console.log(tiles.size,"区画",count,"方位",Math.max(...profile)*180/Math.PI,"度");
