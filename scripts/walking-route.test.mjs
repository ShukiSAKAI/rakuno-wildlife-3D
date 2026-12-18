import assert from "node:assert/strict";
import test from "node:test";
import {roadGraph,metres,walkingSurface,segmentFree,followRoad,nextBend} from "../src/map/walking-route.js";

const wall=(x,z)=>x>12&&x<20&&z>-6&&z<13;
const pond=[[[31,-1],[38,-1],[38,9],[31,9]]];
const blocked=walkingSurface(wall,pond);
const make=()=>roadGraph({
  roads:[
    {pts:[[0,0],[10,0],[23,0],[40,0]],kind:"footway"},
    {pts:[[10,0],[10,-14],[40,-14],[40,0]],kind:"pedestrian"},
    {pts:[[0,0],[0,16],[40,16],[40,0]],kind:"service",access:"private"},
  ],toXZ:(x,z)=>[x,z],inside:wall,water:pond,
});
const a={x:0,z:0}, b={x:40,z:0};

test("壁や池、立ち入り不可の道を通さず、案内を何度切り替えても結果は同じ",()=>{
  const {route,free}=make();
  const p=route(a,b);
  assert(p.length>3);
  assert(p.some(o=>o.z===-14));
  assert(!p.some(o=>o.z>0));
  assert(p.every((v,i)=>!i||free(v,p[i-1])));
  assert.deepEqual(route(a,b),p);
  assert.equal(route(a,{x:18,z:3}),null);
  assert.equal(route({x:16,z:6},b),null);
  assert(!free(a,b));
  assert(!segmentFree(a,{x:NaN,z:0},blocked));
});

test("水際の写真と建物の内側が中心のエリアは、歩ける所に案内する",()=>{
  const graph=make(),water={x:35,z:5};
  assert.equal(graph.route(a,water),null);
  const p=graph.approach(a,water,10);
  assert(metres(water,p.at(-1))<=10);
  assert(p.every((v,i)=>!i||graph.free(v,p[i-1])));
  const venue=graph.route(a,{x:15,z:2},{vicinity:true,include:n=>n.x>=10&&n.x<=20});
  assert(!blocked(venue.at(-1).x,venue.at(-1).z));
  assert.equal(graph.route(a,water,{vicinity:true,include:()=>false}),null);
});

test("分岐の右左・残り距離・コース外への退避・到着",()=>{
  const plan=[a,{x:10,z:0},{x:10,z:-14},{x:40,z:-14},b];
  assert.deepEqual(nextBend(plan),{side:"左",metres:10});
  assert.equal(nextBend(plan,2).side,"右");
  const graph=make();
  const next=p=>followRoad(plan,p,graph.free);
  assert.equal(next(a).distance,68);
  assert.equal(next({x:4,z:0}).distance,64);
  assert.equal(next({x:1,z:17}),null);
  assert(next({x:40,z:-2}).arrived);
  assert.equal(next({x:40,z:-4}).arrived,undefined);
  const across=[a,{x:32,z:12},{x:40,z:12}];
  assert.equal(followRoad(across,{x:36,z:13},graph.free,1,2).focus.x,40);
});
