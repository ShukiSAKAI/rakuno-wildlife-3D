import test from "node:test";
import assert from "node:assert/strict";
import {applyMapKey} from "../src/map/map-key.js";
import {readFileSync} from "node:fs";

test("地図の四つの項目は対応する印と名前だけをまとめて隠して、元に戻せる",()=>{
  const source=readFileSync(new URL("../src/map/bigmap-gl.js", import.meta.url),"utf8");
  const ids=[...source.matchAll(/id: "([\w-]+)", type: "\w+", source: "(obs|npcs|signs|peers)"/g)];
  const hidden=new Set();
  const map={
    getLayer:id=>ids.some(([,key])=>id===key),
    setLayoutProperty(id,property,value){
      assert.equal(property,"visibility");
      if(value==="none") hidden.add(id);
      else {assert.equal(value,"visible");hidden.delete(id);}
    }
  };
  for(const [name,src] of Object.entries({obs:"obs",npc:"npcs",peer:"peers",sign:"signs"})){
    applyMapKey(map,name,false);
    const wanted=ids.filter(([,key,kind])=>kind===src).map(([,key])=>key);
    assert(wanted.length);
    assert.deepEqual(hidden,new Set(wanted));
    applyMapKey(map,name,true);
    assert.equal(hidden.size,0);
  }
  for(const key of ["pins","me","targets","species","gps","trail"]){
    applyMapKey({getLayer:()=>true,setLayoutProperty(){assert.fail(key);}},key,false);
  }
});
