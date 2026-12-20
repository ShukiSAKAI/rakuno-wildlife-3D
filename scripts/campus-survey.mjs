import { gatePosts } from "../src/world/approach.js";
import { pointInPoly } from "../src/world/building-space.js";

// 2026年12月の学内情報。取得元の地図を残し、配信用の地図だけに適用する。
// 配列の順や輪郭の始点に依存しないよう、外接矩形の中心と幅・奥行きで照合。
// 用途・名前・寸法が変わった施設は再確認するまで除外しない。
const retired = new Set([
  // 南西の圃場西端。北のコート脇は残す。
  "141502357,43068656/400x281", "141502485,43068722/885x1056", "141502785,43068619/548x342",
  "141502946,43068533/1408x1875", "141502791,43068519/548x342", "141502610,43068619/548x342",
  "141502793,43068567/548x342", "141502594,43068498/548x342", "141503341,43068230/2882x898",
  "141503188,43068701/932x2993", "141503652,43068216/1140x1303", "141502599,43068389/1464x734",
  "141502923,43068691/1103x486",
  // 東の旧施設。現地情報と夏秋の植生が整合する範囲。実習室・温室周辺と南東は保留。
  "141507886,43069537/3132x1790", "141507462,43068837/2343x673", "141507759,43069333/754x714",
  "141507478,43068948/4263x961", "141507817,43069814/867x1602", "141507830,43070067/1402x1889",
  "141507860,43069343/754x714", "141507201,43069526/754x714", "141507900,43069920/754x714",
  "141507505,43069464/1112x618", "141507269,43069276/895x346",
]);

// 大学の構内図（2025年版）で希望の塔側から順に照合。高さは景観用の推定値。
const sports = new Map([
  ["141512382,43073996", ["体育館", "健民館1", 16]],
  ["141512744,43073690", ["体育館", "健民館2", 11]],
  ["141512975,43073490", ["トレーニングセンター", "健民館3", 7]],
]);

// 2020年竣工の新館は旧第2体育館とテニスコート1面の跡地にまたがる。
// 同窓会の竣工写真・構内図・衛星の反射率から東端を推定。既存の南側渡り廊下に合わせる。
const arena = [
  [141.5121117,43.0740562], [141.5123735,43.0737901], [141.5124048,43.0738065],
  [141.5126529,43.0739367], [141.5128227,43.0740258], [141.5125612,43.074292],
  [141.5121117,43.0740562],
];

function arenaWalk(roads) {
  // 旧体育館脇の小道を新館と残り4面の間へ。両端の接続を保つ。
  const path = roads.find(r => r.kind === "footway" && r.pts.length === 4 &&
    r.pts[0][0] === 141.512345 && r.pts[1][0] === 141.5124628 &&
    r.pts[2][0] === 141.5126739 && r.pts[3][0] === 141.5127824);
  if (!path) return;
  path.pts = [path.pts[0], [141.5125209,43.0743483], [141.5126359,43.0742621],
    [141.5128562,43.0740379], [141.5128566,43.0740209], [141.5128317,43.0740125], path.pts[3]];
  path.surface = "paved";
  roads.push({kind:"footway",name:"",surface:"paved",width:3,pts:[path.pts[0],[141.5123894,43.0742018]]});
}

// 地図に幅のない構内通路。外壁や倉庫と重なる区間で、両側の間を通るように調整する。
function classroomLanes(roads) {
  const corner = roads.filter(r=>r.pts.some(([x,y])=>x===141.5108084 && y===43.0727691));
  if (corner.length===2 && corner.every(r=>r.kind==="service" && !r.width &&
      r.pts[1]?.[0]===141.5108084 && r.pts[1][1]===43.0727691)) {
    // B2とA4の間。二つの道がつながる点を一緒に動かす。
    for (const road of corner) road.pts[1]=[141.5108086,43.0727545];
  }
  const lane=roads.find(r=>r.kind==="service" && !r.width && r.pts.length===5 &&
    r.pts[0][0]===141.511718 && r.pts[1][0]===141.5114041 && r.pts[2][0]===141.5113362 &&
    r.pts[3][0]===141.5112392 && r.pts[4][0]===141.51105);
  if (lane) {
    // A1裏の小屋の間を通る区間は幅約2m。
    const [a,b,c,d,e]=lane.pts;
    lane.width=2.1;
    lane.pts=[a,[141.5116489,43.0738265],[141.5115987,43.0738005],[141.5115409,43.0737667],
      b,c,[141.5112961,43.0737414],d,e];
  }
}

// ゲーム内の壁面から見積もった通路の補正。新しい測量値ではない。
// 道の両端が変わったときや幅が指定されたときは、元データを優先する。
function laneEdges(roads) {
  const match = (pts,i,x,y) => pts[i]?.[0]===x && pts[i]?.[1]===y;
  function section(a,b,kind="service") {
    for (const road of roads) {
      if (road.kind!==kind || road.width || road.aisle) continue;
      const i=road.pts.findIndex((p,j)=>match(road.pts,j,...a) && match(road.pts,j+1,...b));
      if (i>=0) return {road,i};
    }
  }
  function between(a,b,extra,kind) {
    const link=section(a,b,kind);
    if (link) link.road.pts.splice(link.i+1,0,...extra);
  }
  // 合宿所、研究棟、ホールの丸い階段、温室脇、Bゲート。
  between([141.5128189,43.0732545],[141.5129577,43.073134],
    [[141.5128603,43.0732095],[141.5129224,43.0731421]]);
  between([141.5106643,43.072221],[141.5109781,43.0718982],
    [[141.5107386,43.0721163],[141.5108296,43.0720204]]);
  between([141.508236,43.0730633],[141.5077188,43.0734073],
    [[141.5081267,43.0731223],[141.5080542,43.0731708]],"footway");
  between([141.5072731,43.0706992],[141.5073616,43.0699723],[[141.5072784,43.0706003]]);
  between([141.5063994,43.0725077],[141.5062392,43.0726331],
    [[141.5063308,43.0725469],[141.5062553,43.072606]],"unclassified");
  // B3とB4の間だけ幅を絞る。前後の道とつながる端点は動かさない。
  const neck=section([141.5100746,43.0723172],[141.5101919,43.0723708]);
  if (neck && neck.i===3 && neck.road.pts.length===6) {
    const {road}=neck, [a,b,c]=road.pts.slice(3);
    road.pts.length=4;
    roads.push({...road,width:2,pts:[a,[141.5101073,43.0723298],[141.5101482,43.0723498],b]},
      {...road,pts:[b,c]});
  }
  // 小屋脇と、学生サービスセンター玄関へ向かう行き止まり。
  const garage=section([141.5121049,43.0736389],[141.5121285,43.0733959]);
  if (garage?.i===1) garage.road.pts.splice(1,1,[141.5120798,43.0736376],[141.5121009,43.0735847]);
  const court=section([141.5103413,43.0736345],[141.5101424,43.0735226]);
  const door=section([141.5101424,43.0735226],[141.5101231,43.0735408]);
  if (court && door && door.road.pts.length===2) {
    court.road.width=3.1;
    door.road.width=2.7;
    door.road.pts[1]=[141.5101329,43.0735316];
  }
  // ロータリーと北側の案内所。後者は2区間の接続点だけを動かす。
  const bend=section([141.5126494,43.0767207],[141.5126487,43.0766773]);
  if (bend?.i===1) bend.road.pts.splice(1,2,[141.5126422,43.0767208],[141.5126275,43.076676]);
  const gate=roads.filter(r=>r.pts.some((_,j)=>match(r.pts,j,141.5183507,43.080759)));
  if (gate.length===2 && gate.every(r=>r.width===6.5 && r.kind==="service")) {
    for(const r of gate) r.pts=r.pts.map((p,j)=>match(r.pts,j,141.5183507,43.080759)?[141.5183343,43.0807717]:p);
  }
}

// 実習農場の建て替え。大学の工事報告と配置図で、平行に並ぶ北の牛舎と
// 解体した南の区画を区別する。棟名に「ロボット」が含まれるだけでは消さない。
const oldFarm = new Map([
  ["141510508,43075739/3713x1435", ["cowshed","育成舎",null]],
  ["141510789,43076061/4489x3311", ["cowshed","インテリジェント牛舎",3.5]],
  ["141510812,43075718/1229x1030", ["yes","",3.5]],
]);
const worksite = [
  [141.5102123,43.0758441],[141.5107098,43.0761971],[141.5110491,43.075942],
  [141.5105517,43.0755889],[141.5102123,43.0758441],
];
const oldLane = [
  [[141.5111563,43.0761133],[141.5108089,43.0758622]],
  [[141.5101209,43.0758945],[141.510197,43.075854],[141.5105361,43.0758869],[141.5108089,43.0758622]],
];

function oldDriveway(r) {
  const p = r.pts;
  if (r.kind !== "service" || r.name || r.tunnel) return false;
  return oldLane.some(line => p.length === line.length && [line,line.toReversed()].some(order =>
    p.every(([x,y],i) => x === order[i][0] && y === order[i][1])));
}

function farmUpdate(buildings) {
  const removed = new Map();
  for (const b of buildings) {
    if (b.part || b.minHeight || b.pts.length < 4) continue;
    const key = locationKey(b.pts,true);
    const match = oldFarm.get(key);
    if (match && b.kind === match[0] && b.name === match[1] && b.height === match[2]) removed.set(key,b);
  }
  // 更新後の地図に二重に建てない。区画が変わっていたら自動置換しない。
  if (removed.size !== oldFarm.size) return buildings;
  const gone = new Set(removed.values());
  if (buildings.some(b => !gone.has(b) && b.pts.some(([x,y]) =>
    x > 141.51021 && x < 141.51105 && y > 43.07558 && y < 43.0762 && pointInPoly(x,y,worksite)))) return buildings;
  const keep = buildings.filter(b => !gone.has(b));
  keep.push({ pts:worksite.map(p => [...p]),name:"新牛舎（建設中）",kind:"construction",height:8.8,minHeight:0,part:false });
  return keep;
}

function locationKey(pts, withSize = false) {
  let west = Infinity, east = -Infinity, north = -Infinity, south = Infinity;
  for (const [x, y] of pts) {
    west = Math.min(west, x);
    east = Math.max(east, x);
    south = Math.min(south, y);
    north = Math.max(north, y);
  }
  const center = Math.round((west + east) * 5e5) + "," + Math.round((south + north) * 5e5);
  return withSize ? center + "/" + Math.round((east-west)*1e7) + "x" + Math.round((north-south)*1e7) : center;
}

// 小さな車庫や温室まで校舎の標準高（9m）にしない。同じ敷地内の
// 階数付きの温室、平屋の実習施設を目安に軒の高さを推定する。
function lowBuilding(b, boundary) {
  if (!boundary || b.part || b.height || b.minHeight || b.pts.length < 4) return false;
  const [x,y] = b.pts[0];
  if (!boundary.some(([ring,...holes]) => pointInPoly(x,y,ring) &&
      !holes.some(hole => pointInPoly(x,y,hole)))) return false;
  if (/^(garage|garages|greenhouse|farm_auxiliary)$/.test(b.kind)) return true;
  if (b.name || !["yes","school","warehouse"].includes(b.kind)) return false;
  let twiceArea = 0;
  for (let i=1; i<b.pts.length; i++) {
    const [a,c] = b.pts[i-1], [d,e] = b.pts[i];
    twiceArea += (a-x)*(e-y) - (c-y)*(d-x);
  }
  const area = .5*Math.abs(twiceArea)*111320**2*Math.cos(y*Math.PI/180);
  return area > 1 && area <= 70;
}

// 動物医療センターの施設案内にある2016年竣工の三階建て。
// 地理院タイル「全国最新写真（シームレス）」で北側の駐車場との境を確認。
// 写真の屋根と既存の壁のずれを考慮したおおよその外形。臨床講義棟とは別の建物。
const clinicalWing = [
  [141.5156558,43.0750603],[141.5158637,43.0751923],[141.515908,43.075155],
  [141.5158797,43.0751371],[141.5161113,43.0749425],[141.5159317,43.0748284],
  [141.5156558,43.0750603],
];
const clinicalLink = [
  [141.5157528,43.0749172],[141.5157945,43.0749437],[141.5158228,43.07492],
  [141.515781,43.0748934],[141.5157528,43.0749172],
];

function overlaps(a,b) {
  const side = ([x,z],[u,v],[w,h])=>(u-x)*(h-z)-(v-z)*(w-x);
  if (a.some(pt=>pointInPoly(...pt,b)) || b.some(pt=>pointInPoly(...pt,a))) return true;
  for(let i=1;i<a.length;i++) for(let j=1;j<b.length;j++) {
    const p=a[i-1], q=a[i], s=b[j-1], t=b[j];
    if (side(p,q,s)*side(p,q,t)<0 && side(s,t,p)*side(s,t,q)<0) return true;
  }
  return false;
}

// 希望寮は正面が二つの4階棟と2階の玄関、背面に低い棟。外周の位置は変えない。
function dormWings(result) {
  const dorm = result.find(b=>b.name==="希望寮" && !b.part && b.pts.length===12 &&
    locationKey(b.pts,true)==="141506686,43071507/10225x7031" && b.pts[0][0]===141.5063582);
  if (!dorm || result.some(b=>b.part && overlaps(b.pts,dorm.pts))) return;
  const p = dorm.pts;
  const split = (a,b,t)=>a.map((v,i)=>+(v+(b[i]-v)*t).toFixed(7));
  const east=split(p[1],p[2],.258), left=split(p[9],p[4],.194), right=split(p[9],p[4],.817);
  function wing(height,pts) {
    result.push({kind:"part",part:true,name:"",height,minHeight:0,pts:[...pts,pts[0]]});
  }
  wing(14,[p[0],p[1],left,p[9],p[10]]);
  wing(7,[p[1],east,right,left]);
  wing(14,[east,p[2],p[3],p[4],right]);
  wing(4.1,[p[4],p[5],p[6],p[7],p[8],p[9]]);
}

// 高校の外周だけで面を張ると、中庭も屋内になってしまう。
// 2018年の地理院空中写真と2026年の学校紹介（俯瞰写真）から内側の縁を補う。
// 外周が変わった時、部品が追加された時には適用しない。
function schoolWings(result) {
  const index = result.findIndex(b=>!b.part && !b.name && b.kind==="school" &&
    b.pts.length===62 && b.height===10.5 && b.pts[0][0]===141.502706 &&
    locationKey(b.pts,true)==="141502872,43070970/20604x10131");
  const outer=result[index];
  if (!outer) return;
  const p0=outer.pts[25], p1=outer.pts[26];
  // 南棟へ渡る廊下は元から外周と二点を共有している。
  const bridge=result.find(b=>b.kind==="school" && !b.name && !b.height && !b.part &&
    b.pts.length===7 && b.pts[2][0]===p0[0] && b.pts[2][1]===p0[1] &&
    b.pts[3][0]===p1[0] && b.pts[3][1]===p1[1]);
  if (result.some(b=>b!==outer && b!==bridge && b.pts.some(([lon,lat])=>
    lon>141.50 && lon<141.505 && lat>43.069 && lat<43.073) && overlaps(b.pts,outer.pts))) return;
  if (bridge) result[result.indexOf(bridge)]={...bridge,height:7.1,minHeight:3.6};
  const p=outer.pts, blocks=[];
  const part=(height,ring,wing="",name="")=>{
    const pts=ring.map(a=>Number.isInteger(a) ? p[a] : a);
    blocks.push({...outer,pts:[...pts,pts[0]],height,name,...(wing && {wing})});
  };
  const east=[141.5026295,43.0710039], west=[141.5024042,43.0708472];
  const corner=[141.5031016,43.0706121], inner=[141.5030426,43.0708864], gym=[141.5031874,43.0709922];
  part(9,[4,3,2,east,west,6,5],"","高校礼拝堂");
  part(7,[6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,west]);
  part(9,[23,24,25,26,27,28,29,30,31,corner,
    [141.5029782,43.0705729],[141.5028334,43.0705494],[141.5027529,43.0705494],[141.502592,43.070565],[141.502533,43.0705807]],
    "classroom","とわの森三愛高校");
  part(9,[31,32,33,34,35,36,37,38,39,46,47,gym,inner,
    [141.5030479,43.0707923],[141.5031391,43.0707139],[141.5030587,43.0706552],corner],"classroom");
  part(9,[39,40,41,42,43,44,45,46],"classroom");
  part(12.8,[47,48,49,50,gym],"sports");
  const join=[141.5027314,43.0711176];
  part(10.1,[50,gym,inner,join],"sports");
  part(4.8,[0,51,52,53,54,55,56,57,58,59,60]);
  part(6.7,[2,1,0,51,50,join,[141.5026832,43.0710901]]);
  result.splice(index,1,...blocks);
}

export function surveyBuildings(buildings, boundary) {
  const result = [];
  let hospital;
  for (const b of farmUpdate(buildings)) {
    if (!b.part && b.kind === "yes" && b.pts.length >= 4) {
      if (b.name === "D1号館" && !b.height) {
        result.push({...b,height:10.5});
        continue;
      }
      if (!b.name && !b.minHeight && !b.height && retired.has(locationKey(b.pts, true))) continue;
      if (b.name === "学園ホール" && locationKey(b.pts,true) === "141509613,43073431/4003x3040") {
        result.push({ ...b, name: "学生ホール" });
        continue;
      }
      const change = b.name && sports.get(locationKey(b.pts));
      if (change && change[0] === b.name) {
        const pts = change[1]==="健民館1" && locationKey(b.pts,true)==="141512382,43073996/5412x4127"
          ? arena.map(p=>[...p]) : b.pts;
        result.push({ ...b, pts, name: change[1], height: b.height && b.height !== 7 ? b.height : change[2] });
        continue;
      }
    }
    if (!b.part && b.kind === "school" && b.name === "C8号館" && locationKey(b.pts) === "141508445,43071486") {
      result.push({ ...b, name: "C7号館" });
      continue;
    }
    if (!b.part && b.kind === "cowshed" && b.name === "ロボット牛舎 フリーストール牛舎" &&
        locationKey(b.pts,true) === "141510299,43076236/6925x5061") {
      result.push({ ...b, name: "フリーストール牛舎" });
      continue;
    }
    if (!b.part && b.kind === "university" && b.name === "動物病院本館" &&
        locationKey(b.pts) === "141515876,43074644") {
      hospital = { ...b, name: "動物医療センター本館", height:b.height ?? 11.7 };
      result.push(hospital);
      continue;
    }
    result.push(lowBuilding(b,boundary) ? { ...b,height:3.5 } : b);
  }
  // 取得元に棟や通路が追加されたら、重なる補正をやめて再確認する。
  if (hospital && hospital.pts.length === 15 && result.every(b=>b===hospital ||
      b.name!=="臨床獣医学教育研究棟" && !overlaps(b.pts,clinicalWing) && !overlaps(b.pts,clinicalLink))) {
    result.push({ pts:clinicalWing.map(p=>[...p]), name:"臨床獣医学教育研究棟",
      kind:"university", height:11.7, minHeight:0, part:false });
    result.push({ pts:clinicalLink.map(p=>[...p]), name:"",
      kind:"university", height:7.3, minHeight:3.8, part:false });
  }
  dormWings(result);
  schoolWings(result);
  return result;
}

// 交差点の向きは地図に合わせ、構内の横断歩道は空中写真で確認できた箇所に限る。
// 道の順や向きが変わっても効くよう、目印の点と隣り合う道路の種類で照合する。
function campusRoad(road, tags, boundary) {
  if (road.kind !== "service" || tags.lanes !== "2" || road.tunnel || road.pts.length < 2) return;
  if (!road.pts.some(p => boundary?.some(([ring,...holes]) =>
      pointInPoly(...p,ring) && !holes.some(h => pointInPoly(...p,h))))) return;
  // 側溝を含む道幅の目安。狭き門を通る一方通行の道は広げない。
  if (tags.oneway !== "yes") road.width = 6.5;
  for (const [i, [x,y]] of road.pts.entries()) {
    if (x === 141.5105643 && y === 43.0753474) {
      for (const j of [i-1,i+1]) if (road.pts[j]) {
        (road.crosswalks ??= []).push([i,j,6.4]);
      }
    }
    if (x === 141.5114922 && y === 43.0745437 && i > 0 && i+1 < road.pts.length) {
      (road.crosswalks ??= []).push([i,i+1,0]);
    }
  }
}

// 元の地図が手元にあれば、ダウンロードせずに同じ補正を適用できる。
// 空中写真と夏・秋の植生、樹高の断面がそろう林縁だけ、
// 作物を植える範囲を少し狭くする。元地図の別の区画は扱わない。
function fieldEdge(pts, kind) {
  const key=locationKey(pts,true);
  if (kind==="meadow" && key==="141512712,43077487/18041x12350" && pts.length===6 &&
      pts[3][0]===141.5123384 && pts[4][0]===141.51181)
    return [...pts.slice(0,3),[141.5123938,43.0769349],[141.5122644,43.0770654],
      [141.5120489,43.0772262],[141.511879,43.0773802],pts[0]];
  if (kind==="farmland" && key==="141518988,43080078/33161x29063" && pts.length===12 &&
      pts[2][0]===141.5206464 && pts[6][0]===141.518991 && pts[9][0]===141.5184129)
    return [...pts.slice(0,3),
      [141.5204067,43.0805529],[141.5201368,43.0803559],[141.5200162,43.0802923],
      [141.519931,43.0802933],[141.5198215,43.0802078],[141.5197707,43.0801291],
      [141.5195366,43.0799699],[141.5193798,43.0798952],[141.5191786,43.0798026],
      [141.5189132,43.0796037],[141.5189328,43.0795051],[141.5193246,43.0791946],
      [141.5194605,43.0791144],[141.5195267,43.0790308],[141.5193896,43.0789275],
      [141.5192206,43.078795],[141.5190683,43.0787266],[141.5190008,43.0786315],
      ...pts.slice(9)];
  return pts;
}

export function campusFeatures(osm, boundary) {
  const features = { buildings: [], roads: [], water: [], woods: [], fields: [], waterways: [], seats: [] };
  for (const el of osm.elements) {
    const tags = el.tags || {};
    const rings = el.type === "way"
      ? [el.geometry]
      : (el.members || []).filter((m) => m.role === "outer" && m.geometry).map((m) => m.geometry);
    for (const g of rings) {
      if (!g) continue;
      const pts = g.map((p) => [p.lon, p.lat]);
      if (tags.building || tags["building:part"]) {
        // 本館脇のスロープ。地図の高さ1mの輪郭を壁にせず、手すりの間を歩けるようにする。
        if (tags.building === "yes" && tags["ramp:wheelchair"] === "yes" && !tags.name &&
            Number(tags.height) === 1 && locationKey(pts,true) === "141509597,43073993/2009x1992") {
          features.roads.push({ pts:[[141.509442,43.0741494],[141.5095133,43.074076],
              [141.5096829,43.0739006],[141.5097363,43.0738526]],
            kind:"footway", name:"", width:2.84, surface:"paved", railing:true });
          continue;
        }
        const lv = parseFloat(tags["building:levels"]);
        const h = parseFloat(tags.height);
        // 渡り廊下などの「宙に浮いた部分」: building:min_level（何階分あいているか）や min_height (m)
        const minLv = parseFloat(tags["building:min_level"]);
        const minH = parseFloat(tags.min_height) || (minLv ? minLv * 3.5 : 0);
        const b = { pts, name: tags.name || "", height: h || (lv ? lv * 3.5 : null), minHeight: minH || 0, kind: tags.building || "part", part: !!tags["building:part"] && !tags.building };
        if (tags["roof:shape"] === "round" && tags["roof:material"] === "glass" && b.minHeight === 3.5 &&
            b.height === 7 && locationKey(pts,true) === "141509761,43073930/3335x2466") b.gallery = true;
        features.buildings.push(b);
      } else if (tags.highway) {
        const road = { pts, kind: tags.highway, name: tags.name || "" };
        if (road.kind==="pedestrian" && tags.area==="yes" && pts.length>3 &&
          pts[0][0]===pts.at(-1)[0] && pts[0][1]===pts.at(-1)[1]) {
          road.plaza=true;
          // 黒澤記念講堂。広場の奥から入口の階段まで続く舗装。
          const i=pts.findIndex(([x,y])=>x===141.5107936 && y===43.0735788);
          if (i>=0 && pts[i+1]?.[0]===141.5107479 && pts[i+1][1]===43.0735483)
            pts.splice(i+1,0,[141.5107815,43.0735708],[141.5108204,43.0735366],
              [141.5107543,43.0734963],[141.5107122,43.0735333]);
        }
        if (tags.tunnel) road.tunnel = tags.tunnel;
        if (tags.highway==="service" && tags.service==="parking_aisle") road.aisle=true;
        campusRoad(road, tags, boundary);
        if (["asphalt","paved","unpaved","gravel","compacted","ground","cobblestone"].includes(tags.surface)) {
          road.surface = tags.surface;
        }
        if (tags.highway === "trunk" && tags.lanes === "2" && tags.oneway === "yes") road.divider = true;
        if ((tags.footway === "crossing" || tags.cycleway === "crossing") &&
            ["marked", "traffic_signals"].includes(tags.crossing) && tags["crossing:markings"] !== "no") {
          road.crossing = true;
        }
        features.roads.push(road);
      } else if (tags.amenity === "bench" && tags.material === "concrete" && pts.length >= 4 &&
          pts[0][0] === pts.at(-1)[0] && pts[0][1] === pts.at(-1)[1] &&
          boundary?.some(([ring,...holes]) => pointInPoly(...pts[0],ring) &&
            !holes.some(hole => pointInPoly(...pts[0],hole)))) {
        features.seats.push({ pts });
      } else if (tags.waterway) {
        const waterway = { pts, kind:tags.waterway };
        if (tags.tunnel==="culvert" || tags.covered==="yes") waterway.covered=true;
        features.waterways.push(waterway);
      } else if (tags.natural === "water") {
        // 学外の遊水地は落差も水門の位置も未確認。地表に沿う従来の遠景を保つ。
        const basin = (tags.water === "pond" || tags.water === "reservoir") &&
          boundary?.some(([ring,...holes]) => pointInPoly(...pts[0],ring) &&
            !holes.some(hole => pointInPoly(...pts[0],hole)));
        features.water.push(basin ? {pts,basin} : {pts});
      }
      else if (tags.natural === "wood" || tags.landuse === "forest") {
        features.woods.push(tags.name === "礼拝の森" ? { pts, name:tags.name } : { pts });
      }
      else if (tags.landuse && pts.length>=3) features.fields.push({ pts:fieldEdge(pts,tags.landuse), kind:tags.landuse });
    }
  }
  features.buildings = surveyBuildings(features.buildings,boundary);
  classroomLanes(features.roads);
  laneEdges(features.roads);
  if (features.buildings.some(b=>b.name==="健民館1" && locationKey(b.pts,true)===locationKey(arena,true))) {
    arenaWalk(features.roads);
  }
  // 建物の玄関から舗装までの短い取り付け。位置はゲームの階段に合わせた近似。
  for (const b of features.buildings) {
    if (b.name === "中央館" && locationKey(b.pts,true)==="141509379,43073264/5197x3966" &&
        features.roads.some(r=>r.kind==="footway" && r.pts.some(([x,y])=>x===141.5091361 && y===43.073496)))
      features.roads.push({pts:[[141.5092369,43.0733957],[141.5091949,43.0734333],[141.5091361,43.073496]],
        name:"",kind:"footway",width:4.8,surface:"paved"});
    if (b.name === "旧精農寮" && locationKey(b.pts,true)==="141512170,43078039/2625x1815") {
      // 寮と防風林を包む区画は南東の刈り跡まで。ほかの草地はそのまま残す。
      const f = features.fields.find(f=>f.kind==="meadow" && f.pts.length===9 &&
        locationKey(f.pts,true)==="141512285,43077969/13135x12637");
      if (f?.pts[0][0]===141.5116697 && f.pts[2][0]===141.5129419 && f.pts[7][0]===141.5120916) {
        f.pts=[...f.pts.slice(0,3),[141.5128273,43.0781866],[141.5122372,43.0778026],...f.pts.slice(7)];
      }
      if (features.roads.some(r=>r.kind==="service" && r.pts.some(([x,y])=>x===141.5119738 && y===43.07787)))
        features.roads.push({pts:[[141.5120638,43.0779764],[141.512041,43.0779353],[141.5119738,43.07787]],
          name:"",kind:"footway",width:1.86,surface:"gravel"});
    }
    if (b.name === "D1号館" && locationKey(b.pts,true)==="141507847,43072226/4605x3595" &&
        features.roads.some(r=>r.kind==="steps" && r.pts.some(([x,y])=>x===141.5081015 && y===43.0723243))) {
      features.roads.push({pts:[[141.5081015,43.0723243],[141.5081236,43.0723047],[141.5082352,43.0722054]],
        name:"",kind:"footway",width:2.2,surface:"paved"});
    }
    if (b.name === "同窓生会館" && locationKey(b.pts,true) === "141509319,43073854/4816x3065")
      features.roads.push({pts:[[141.5092477,43.0738985],[141.5091741,43.073965]],
        name:"",kind:"footway",width:2.85,surface:"cobblestone"});
    if (b.name === "研修館" && locationKey(b.pts,true) === "141511736,43077809/2426x2116")
      features.roads.push({pts:[[141.5117871,43.0777827],[141.511874,43.077719]],
        name:"",kind:"footway",width:2.54,surface:"paved"});
  }
  if (features.buildings.some(b => b.kind === "construction" && b.name === "新牛舎（建設中）")) {
    features.roads = features.roads.filter(r => !oldDriveway(r));
  }
  if (features.roads.some(r => r.pts.some(([x,y]) => x === 141.508385 && y === 43.0771134))) {
    features.buildings.push(...gatePosts());
  }
  return features;
}
