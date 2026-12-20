import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { surveyBuildings, campusFeatures } from "./campus-survey.mjs";
import { pointInPoly } from "../src/world/building-space.js";
import { parkingLots } from "../src/world/parking-lots.js";

const buildings = JSON.parse(readFileSync(new URL("../data/osm.json", import.meta.url))).buildings;
const former = { kind: "yes", name: "", height: null, part: false, minHeight: 0, pts: [
  [141.5077289, 43.0696031], [141.507752, 43.069447], [141.5080421, 43.0694699],
  [141.508019, 43.069626], [141.5077289, 43.0696031],
] };

test("旧施設の輪郭だけを除外し、同じ場所でも寸法や用途が変わった施設は残す", () => {
  const other = [{...former, name:"新棟"}, {...former, height:4}, {...former, part:true},
    {...former, kind:"greenhouse"}, {...former, pts:former.pts.map(([x,z])=>[x,43.0695365+(z-43.0695365)/2])}];
  assert.deepEqual(surveyBuildings([former, ...other, {...former, pts:former.pts.slice().reverse()}]), other);
});

test("構内図の棟番号と一致し、再適用でも地図を壊さない", () => {
  for (const name of ["健民館1","健民館2","健民館3","C7号館","C8号館","学生ホール","酪農学園ホール"]) {
    assert.equal(buildings.filter(b => b.name === name).length, 1, name);
  }
  const gym = buildings.find(b => b.name === "健民館1");
  const old = Object.freeze({...gym, name:"体育館", height:7, pts:[
    [141.5121117,43.0740562],[141.5123735,43.0737901],[141.5124048,43.0738065],
    [141.5126529,43.0739367],[141.5123911,43.0742028],[141.5121117,43.0740562],
  ]});
  assert.deepEqual(surveyBuildings([old]), [gym]);
  assert.ok(pointInPoly(141.512616,43.074093,gym.pts));
  assert.ok(!pointInPoly(141.512616,43.074093,old.pts));
  const {roads} = JSON.parse(readFileSync(new URL("../data/osm.json",import.meta.url)));
  const walk = roads.find(r=>r.kind==="footway" && r.pts.at(-1)[0]===141.5127824);
  const porch = roads.find(r=>r.kind==="footway" && r.pts.at(-1)[0]===141.5091741);
  // 曲がり角の両端が建物の外でも、その間で外壁を横切ることがある。
  for (const [path,b] of [[walk,gym],[porch,buildings.find(f=>f.name==="同窓生会館")]]) {
    assert.ok(path && b);
    for (let i=1;i<path.pts.length;i++) {
      const [x,y]=path.pts[i-1], [u,v]=path.pts[i];
      const n=Math.ceil(Math.hypot((u-x)*81400,(v-y)*111320)/.2);
      for (let j=0;j<=n;j++) {
        assert.ok(!pointInPoly(x+(u-x)*j/n,y+(v-y)*j/n,b.pts),b.name);
      }
    }
  }
  assert.deepEqual(surveyBuildings(buildings), buildings);
});

test("旧精農寮の玄関と屋根の下は牧草地から外れ、南東の草地は残る", () => {
  const {roads,fields} = JSON.parse(readFileSync(new URL("../data/osm.json",import.meta.url)));
  const meadow = (x,y)=>fields.some(f=>f.kind==="meadow" && pointInPoly(x,y,f.pts));
  assert.ok(!meadow(141.51217,43.078039));
  const access = roads.find(r=>r.kind==="footway" && r.pts[0][0]===141.5120638);
  assert.ok(access && access.pts.every(([x,y])=>!meadow(x,y)));
  assert.ok(meadow(141.512305,43.077786));
});

test("同じ呼称の体育館や別の敷地のC8号館は取り違えない", () => {
  const other = [{...former, name:"体育館"}, {...former, name:"C8号館", kind:"school"}];
  assert.deepEqual(surveyBuildings(other), other);
});

test("D1号館は3階建て。高校の校舎は中庭を塞がず南棟への渡り廊下をくぐれる",()=>{
  assert.equal(buildings.find(b=>b.name==="D1号館").height,10.5);
  const school=buildings.filter(b=>b.kind==="school" && b.pts[0][0]<141.505 && b.pts[0][0]>141.501);
  const over=(x,y)=>school.filter(b=>pointInPoly(x,y,b.pts));
  assert.equal(over(141.50281,43.07078).length,0);
  assert.equal(over(141.50238,43.07104)[0]?.name,"高校礼拝堂");
  assert.equal(over(141.50279,43.07051)[0]?.name,"とわの森三愛高校");
  assert.equal(school.filter(b=>b.wing==="sports").length,2);
  assert.ok(school.some(b=>b.minHeight>3 && b.height>6));
});

test("歩行者広場は閉じた面だけを採用し、同じ線を歩道として使うときは広げない",()=>{
  const geometry=[[141.5,43.07],[141.501,43.07],[141.5,43.071],[141.5,43.07]].map(([lon,lat])=>({lon,lat}));
  const way={type:"way",geometry,tags:{highway:"pedestrian",area:"yes"}};
  const {roads}=campusFeatures({elements:[way,{...way,geometry:geometry.slice(0,-1)},
    {...way,tags:{highway:"pedestrian"}}]},[]);
  assert.deepEqual(roads.map(r=>!!r.plaza),[true,false,false]);
});

test("実習農場の旧区画が揃ったときだけ置き換え、北の牛舎や将来の建物は消さない", () => {
  function box(kind,name,height,x,y,u,v) {
    const pts = [[x,y],[x,v],[u,v],[u,y],[x,y]];
    return {kind,name,height,pts,part:false,minHeight:0};
  }
  const old = [
    box("cowshed","育成舎",null,141.5103219,43.0756676,141.5106932,43.0758111),
    box("cowshed","インテリジェント牛舎",3.5,141.5105643,43.0758953,141.5110132,43.0762264),
    box("yes","",3.5,141.5107501,43.0756662,141.510873,43.0757692),
  ];
  const permanent = buildings.find(b => b.name === "フリーストール牛舎");
  const north = {...permanent,name:"ロボット牛舎 フリーストール牛舎"};
  const site = buildings.find(b => b.name === "新牛舎（建設中）");
  assert.ok(site && permanent);
  assert.deepEqual(surveyBuildings([north,...old]),[permanent,site]);
  assert.deepEqual(surveyBuildings([site,...old]),[site,...old]);
  for (const change of [{kind:"barn"},{part:true},{height:8},{name:"新棟"}]) {
    const edited = [{...old[0],...change}, ...old.slice(1)];
    assert.deepEqual(surveyBuildings(edited),edited);
  }
  assert.deepEqual(surveyBuildings(old.slice(0,2)),old.slice(0,2));
});

test("北の教育研究棟は臨床講義棟や駐車場と別。地図に既にあれば増やさない", () => {
  const main = buildings.find(b=>b.name==="動物医療センター本館");
  const original = {...main, name:"動物病院本館", height:null};
  const annex = buildings.find(b=>b.name==="臨床獣医学教育研究棟");
  const teach = buildings.find(b=>b.name==="臨床講義棟");
  const added = surveyBuildings([original,teach]);
  assert.equal(added.length,4);
  assert.deepEqual(added.slice(0,3),[main,teach,annex]);
  assert.ok(added[3].minHeight>=3 && added[3].height<main.height);
  for (const q of annex.pts) {
    assert.ok(!pointInPoly(...q,teach.pts) && !pointInPoly(...q,main.pts));
    assert.ok(!parkingLots.some(lot=>pointInPoly(...q,lot.pts)));
  }
  const future = {...annex, name:"",pts:annex.pts.map(([x,y])=>[x+.00002,y])};
  assert.deepEqual(surveyBuildings([original,future]),[main,future]);
});

test("クエストの待ち合わせ先がすべて現在の校舎名と一致する", () => {
  const {npcs} = JSON.parse(readFileSync(new URL("../data/quests.json",import.meta.url)));
  const boundary = JSON.parse(readFileSync(new URL("../data/boundary.json",import.meta.url))).coordinates;
  const places = new Set(buildings.filter(b => b.name && b.kind !== "construction" &&
    boundary.some(([r]) => pointInPoly(...b.pts[0],r))).map(b => b.name));
  for (const npc of npcs) for (const name of npc.near || []) assert.ok(places.has(name),npc.id+" / "+name);
});

test("高さが未記入の学内の小屋や温室にのみ、平屋相当の高さを補う", () => {
  const boundary = [[[[141,43],[142,43],[142,44],[141,44],[141,43]]]];
  const house = { ...former, pts:[[141.1,43.1],[141.10005,43.1],[141.10005,43.10005],[141.1,43.10005],[141.1,43.1]] };
  const greenhouse = { ...former,kind:"greenhouse" };
  const preserve = [{...house,part:true},{...house,kind:"roof"},{...house,name:"塔"},
    {...greenhouse,height:5},{...house,minHeight:3},{...greenhouse,pts:house.pts.map(([x,y])=>[x-1,y])}];
  assert.deepEqual(surveyBuildings([house,greenhouse,...preserve],boundary),
    [{...house,height:3.5},{...greenhouse,height:3.5},...preserve]);
  const rings = JSON.parse(readFileSync(new URL("../data/boundary.json", import.meta.url))).coordinates;
  const local = buildings.filter(b => b.kind==="greenhouse" && rings.some(([p]) => pointInPoly(...b.pts[0],p)));
  assert.ok(local.length >= 8 && local.every(b => b.height > 0));
});

test("二車線の構内道路だけを広くし、正門側と学外の道幅は保つ", () => {
  const boundary = [[[[141,43],[142,43],[142,44],[141,44],[141,43]]]];
  const geometry = [{lon:141.5105643,lat:43.0753474},{lon:141.51,lat:43.0758}];
  const make = (attrs={},pts=geometry) => ({type:"way",geometry:pts,tags:{highway:"service",lanes:"2",...attrs}});
  const elements = [make(),make({oneway:"yes"}), make({lanes:"1"}),make({tunnel:"yes"}),
    make({},geometry.map(p=>({...p,lon:p.lon+1}))), make({},geometry.toReversed())];
  const {roads} = campusFeatures({elements},boundary);
  assert.deepEqual(roads.map(r=>r.width),[6.5,undefined,undefined,undefined,undefined,6.5]);
  assert.deepEqual(roads.map(r=>r.crosswalks?.[0]?.[1]),[1,1,undefined,undefined,undefined,0]);
});

test("本館のスロープを歩けるようにし、別の場所の壁や改築された棟は置き換えない", () => {
  const tags={building:"yes",height:"1","ramp:wheelchair":"yes"};
  const geometry=[[141.509543,43.0740922],[141.5094964,43.0740677],[141.5096684,43.073893],
    [141.5096973,43.0739082],[141.509577,43.0740305],[141.5095946,43.0740397],
    [141.509543,43.0740922]].map(([lon,lat])=>({lon,lat}));
  const ramp={type:"way",geometry,tags};
  const m=campusFeatures({elements:[ramp,{...ramp,tags:{...tags,name:"新しい棟"}},
    {...ramp,tags:{...tags,height:"2"}},{...ramp,geometry:geometry.map(p=>({...p,lon:p.lon+.001}))}]});
  assert.equal(m.roads.length,1);
  assert.ok(m.roads[0].railing && m.roads[0].width>2);
  assert.equal(m.buildings.length,3);
  assert.equal(buildings.filter(b=>b.gallery).length,1);
  const route=m.roads[0].pts;
  assert.equal(route.length,4);
  for (const [j,p] of route.slice(0,-1).entries()) for (let i=0;i<=20;i++) {
    const q=route[j+1];
    const x=p[0]+(q[0]-p[0])*i/20,y=p[1]+(q[1]-p[1])*i/20;
    assert.ok(!buildings.some(b=>!b.minHeight && pointInPoly(x,y,b.pts)));
  }
});

test("地図の歩道には明示がある横断箇所だけ白線を描く", () => {
  const tags = { highway:"footway", footway:"crossing", crossing:"traffic_signals" };
  const elements = [tags, {...tags, crossing:"marked"}, {...tags,crossing:"unmarked"},
    {...tags, "crossing:markings":"no"}, {...tags,footway:"sidewalk"}].map(tags => ({
      type:"way", tags, geometry:[{lon:140,lat:43},{lon:141,lat:44}],
    }));
  assert.deepEqual(campusFeatures({elements}).roads.map(r => !!r.crossing), [true,true,false,false,false]);
});
