import test from "node:test";
import assert from "node:assert/strict";
import {readingPlace} from "../src/ui/sheet.js";

function section(className,open,parent=null) {
  return {className,open,parentElement:{closest:()=>parent}};
}
const panel=(...items)=>({scrollTop:0,querySelectorAll:()=>items});

test("特別な依頼の中の見出しが消えても、下の受付や週の記録は勝手に開かない",()=>{
  const special=section("j-directory",false);
  const source=panel(special,section("",true,special),section("j-directory",false),section("rq-days",false));
  source.scrollTop=120;
  const restore=readingPlace(source);
  const desk=section("j-directory",false),week=section("rq-days",false);
  const target=panel(section("j-directory",true),desk,week);
  restore(target);
  assert.equal(desk.open,false);
  assert.equal(week.open,false);
  assert.equal(target.scrollTop,120);
});

test("同じ階層で同じ種類の見出しだけが元の開閉状態を受け継ぐ",()=>{
  const outer=section("j-directory",true);
  const restore=readingPlace(panel(outer,section("",false,outer),section("j-directory",true)));
  const newRow=section("j-recap",false),first=section("j-directory",false),last=section("j-directory",false);
  const inner=section("",true,first);
  restore(panel(newRow,first,inner,last));
  assert.deepEqual([newRow.open,first.open,inner.open,last.open],[false,true,false,true]);
});
