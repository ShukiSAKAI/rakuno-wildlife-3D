import test from "node:test";
import assert from "node:assert/strict";
import {honours,validHonours} from "../src/progress/honours.js";
import {chooseGoal,goalInfo,finishGoal,exchange,product,products,owns,clothing} from "../src/progress/keepsakes.js";
import {goalRow} from "../src/ui/keepsake-goal.js";

test("a single goal survives reload, with no implicit exchange, auto-spend or charge on changing goals",()=>{
  const have=new Set(),a=honours({priorGift:k=>have.has(k)});
  a.data.totals.names=60;a.data.totals.extra=4;
  const plain=structuredClone(a.data);
  assert.equal(a.points,64);
  assert(!chooseGoal(a,"unknown"));
  assert(!chooseGoal(a,"__proto__"));
  assert(chooseGoal(a,"outfit.traverse"));
  assert.equal(goalInfo(a).left,36);
  assert(goalRow(a).includes("あと36点"));
  assert(!exchange(a,"outfit.traverse"));
  assert(chooseGoal(a,"paper.fabric-pond"));
  assert.match(goalInfo(a).hint,/水面と足もと/);
  assert(!exchange(a,"paper.fabric-pond"));
  assert(!finishGoal(a));
  assert(chooseGoal(a,""));
  assert.deepEqual(a.data,plain);
  assert(chooseGoal(a,"paper.fabric-pond"));
  have.add("shiori.pond");
  assert(finishGoal(a));
  assert.deepEqual(a.data,plain);
  chooseGoal(a,"outfit.traverse");
  a.data.totals.names=100;
  const restored=honours({raw:structuredClone(a.data)});
  assert.equal(goalInfo(restored).hint,"交換できます");
  assert.equal(restored.points,104);
  assert(exchange(restored,"outfit.traverse"));
  assert.equal(goalInfo(restored),null);
  assert.equal(restored.points,4);
  assert(!chooseGoal(restored,"outfit.traverse"));
  assert(!exchange(restored,"outfit.traverse"));
  assert(validHonours(restored.data));
  assert(!validHonours({...restored.data,goal:"<input>"}));
});
test("the seasonal letters and research covers have no price and check their own requirements",()=>{
  const have=new Set(),a=honours({priorGift:k=>have.has(k)});
  a.data.totals.names=350;
  const season=clothing.filter(o=>o.gift?.startsWith("season."));
  assert.equal(season.length,4);
  for(const item of [...season,product("paper.fabric-thesis"),product("paper.fabric-campus")]){
    assert(!products.includes(item));
    assert(!exchange(a,item.key));
    assert.equal(owns(a,item),false);
    assert(chooseGoal(a,item.key));
    assert.equal(goalInfo(a).left,null);
    have.add(item.gift);
    assert(owns(a,item));
    assert(finishGoal(a));
  }
  assert.equal(a.points,350);
});
