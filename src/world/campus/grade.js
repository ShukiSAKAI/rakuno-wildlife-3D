// 除雪面の続き方と階段から復元した二つの玄関前。グリッドの外には補間を加えない。
// 道と建物の基準高を別に保つ。棟内や離れた区間の標高は変えない。
import {sampleTerrain} from '../terrain-sample.js'
import {campusHalls,hallModelNames} from '../campus-halls.js'
// 数字は地図上の建物や道の順番と頂点数の組。棟や道の区分が変わった場合は簡易表示を保つ。
const buildingShapes = [[2,17],[3,16],[4,8],[13,25],[16,17],[582,17],[688,6],[689,6],[690,5],[691,5],[692,5],[704,13],[710,5],[715,9],[730,5],[734,5],[737,8],[741,11],[1335,5],[1342,8],[1344,19],[1346,8],[1347,6],[1348,7],[1349,6],[1350,13],[1351,23],[1356,5],[1359,7],[1360,5],[1361,5],[1362,8],[1363,5],[1365,19],[1372,5],[1373,5],[1374,5],[1375,5],[1376,7],[1379,5],[1380,7],[1383,6],[1386,5],[1387,5],[1388,5],[1391,17],[1393,17],[1397,5],[1398,8],[1401,9],[1402,9],[1404,5],[1408,5],[1410,5],[1650,7],[1666,5],[1671,13],[1672,5],[1673,17],[1674,6],[8253,5]];
const roadShapes = [[79,13],[88,2],[94,8],[100,7],[102,8],[103,16],[122,10],[124,13],[142,11],[143,27],[148,4],[157,4],[163,2],[168,24],[347,3],[348,6],[620,2],[665,4],[667,2],[668,2],[806,4]];
export function fitsCampus(osm){
 return !!osm?.buildings && !!osm.roads
   && osm.water?.[6]?.pts?.length===32 && osm.buildings[704]?.name==="中央館"
   && osm.buildings[737]?.minHeight===3.5 && osm.buildings[1666]?.kind==="roof"
   && buildingShapes.every(([i,n])=>osm.buildings[i]?.pts?.length===n)
   && roadShapes.every(([i,n])=>osm.roads[i]?.pts?.length===n);
}
export function grade(terrain,osm,toXZ) {
 if(!fitsCampus(osm))return null
 const {heights,x0,z0,nx,nz,dx,dz}=terrain
 const original=heights.slice(),oldHeight=(x,z)=>sampleTerrain(terrain,x,z,original)
 const {sites}=campusHalls(osm.buildings,toXZ,oldHeight,Object.fromEntries(hallModelNames.map(n=>[n,true])))
 if(sites.length!==10)return null
 const service=sites.find(s=>s.model==='studentCenter')
 const points=osm.buildings[704].pts.map(p=>toXZ(...p))
 const [[x,z],[xx,zz]]=[points[4],points[6]],a=Math.atan2(z-zz,xx-x)
 const central={x:(xx+x)*.5,z:(zz+z)*.5,c:Math.cos(a),s:Math.sin(a)}
 const knot=(o,u,v)=>oldHeight(o.x+u*o.c+v*o.s,o.z+v*o.c-u*o.s)
 const mix=v=>v<=0?0:v>=1?1:v*v*(3-2*v)
 const edge=(a,b,t)=>mix((t-a)/(b-a))
 function pad(site,fn){
   const {x,z,c,s}=site,i=Math.round((x-x0)/dx),j=Math.round((z-z0)/dz)
   for(let p=Math.max(j-11,0);p<=Math.min(j+11,nz);p++)for(let q=Math.max(i-11,0);q<=Math.min(i+11,nx);q++){
     const X=x0+q*dx-x,Z=z0+p*dz-z,u=c*X-s*Z,v=s*X+c*Z,n=p*(nx+1)+q
     const [target,strength]=fn(u,v)
     if(strength>0)heights[n]+=strength*(target-heights[n])
   }
 }
 // 玄関から除雪された道へ段差が見えない。路面のわずかな傾きと雪の逃げを残す。
 const atTower=knot(central,0,13.35)
 pad(central,(u,v)=>[atTower+.04-.004*v+.005*u,edge(15,6.8,Math.abs(u))*edge(-12,-3.8,v)*edge(7.5,3.6,v)])
 // 学生サービスセンターの下の扉は、通りと同じ高さの扉より一段下の斜面にある。
 const atService=knot(service,0,33.8)
 pad(service,(u,v)=>[atService-2.45+.003*u,edge(-17.8,-10.8,u)*edge(21.8,14.8,u)*edge(6.2,13.2,v)*edge(28.3,22.5,v)])
 return {heightAt:oldHeight,sites}
}
