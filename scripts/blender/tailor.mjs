// node scripts/blender/tailor.mjs --source で Blender 用の一つの台本を用意し、
// その書き出し後に引数なしで実行する。各関節が共有する無地の型紙だけを収録。
import fs from "node:fs";
import {fileURLToPath} from "node:url";
import {gzipSync} from "node:zlib";
import {packPattern} from "./pattern-code.mjs";
import {readPattern} from "../../src/characters/pattern-code.js";
const path=name=>fileURLToPath(new URL(name,import.meta.url));
const studio=path("../../model-src/atelier/");
const groups={
  tailor:["cloth_blocks","cloth_details","cloth_motifs"],
  gear:["cloth_gear","cloth_stamps"],
  garden:["cloth_garden","cloth_workbench"],
  people:["campus_tools"],
  keepsakes:["pond_gifts"],
};
if(process.argv.includes("--source")){
  fs.mkdirSync(studio,{recursive:true});
  for (const [id,files] of Object.entries(groups)){
    const file=["field_tailor",...files,"studio_export"].map(n=>fs.readFileSync(path(n+".py"),"utf8").trimEnd()).join("\n\n");
    const output=JSON.stringify((studio+"field-"+id+".glb").replaceAll("\\","/"));
    fs.writeFileSync(studio+"studio-"+id+".py",file.replace(/^OUTPUT = .+$/m,"OUTPUT = "+output)+"\n");
  }
  process.exit();
}
// 登場人物の四季と雨天の装い、初めに選べる六つの服、白いTシャツは先に用意する。
// 本人の着替えかほかの人の装いで初めて使う型紙は、別のファイルにまとめる。
const later=new Set(`barkBorder barkBraid carrotTip chainBorder chainBraid cottonBorder cottonBraid
dressApron dressBib farmer halfKnot haori heroMark holstein loafer longPanel longSilk piedArm rice root
rubber shell shortCollar stars wideBraid agaric alumni bonnet bundle capBand charm crest crystal flask leap
peacock pencil pine ripples scarf scope spring web wreath brush calendar festoon fox gill graduation kingfish
lark squirrel tails tuft winterTit reedBoot reedToe`.split(/\s+/));
const sets={patterns:[],trunk:[]};
let vertices=0,total=0;
const keys=new Set();
for(const id of Object.keys(groups)){
const b=fs.readFileSync(studio+"field-"+id+".glb");
const u32=k=>b.readUInt32LE(k);
if(b.toString("ascii",0,4)!=="glTF"||u32(4)!==2||u32(8)!==b.length)throw Error("GLBの形式が違います");
const end=u32(12)+20;
const {nodes,meshes,accessors,bufferViews}=JSON.parse(b.toString("utf8",20,end));
function values(i){
  const a=accessors[i], view=bufferViews[a.bufferView];
  const read={5126:Float32Array,5123:Uint16Array,5121:Uint8Array,5125:Uint32Array}[a.componentType];
  if(!read||view.byteStride||view.buffer!==0||a.sparse)throw Error("想定外の頂点の形式");
  return new read(b.buffer,b.byteOffset+end+8+(a.byteOffset||0)+(view.byteOffset||0),a.count*(a.type==="VEC3"?3:1));
}
for(const {mesh,name} of nodes) {
  if(keys.has(name))throw Error("型紙の重複 "+name);
  keys.add(name);
  if(!/^field_[a-zA-Z]\w*$/.test(name))throw Error("仕立て用に用意した部品以外が含まれています。"+name);
  const points=[],indices=[],known=new Map();
  for(const prim of meshes[mesh].primitives) {
    const p=values(prim.attributes.POSITION),c=values(prim.attributes._WEAVE),idx=values(prim.indices);
    if(idx.length%3!==0||p.length!==3*c.length)throw Error(name);
    const ref=[];
    for(let j=0;j<c.length;j++){
      const v=[...p.subarray(3*j,3*j+3)].map(x=>Math.round(x*10000));
      if(!v.every(x=>Number.isInteger(x)&&Math.abs(x)<32000)||!Number.isInteger(c[j])||c[j]<0||c[j]>4095)throw Error(name);
      v.push(c[j]>>8,c[j]&255);
      const key=v.join();
      if(!known.has(key)){known.set(key,points.length);points.push(v);}
      ref.push(known.get(key));
    }
    for(let j=0;j<idx.length;j+=3){
      const x=ref[idx[j]],y=ref[idx[j+1]],z=ref[idx[j+2]];
      if(x==null||y==null||z==null)throw Error(name);
      if(x!==y&&y!==z&&x!==z)indices.push(x,y,z);
    }
  }
  if(!indices.length||points.length>65535)throw Error(name);
  const packed=packPattern(points,indices);
  const {coords,faces,color,shade}=readPattern(packed);
  if(points.some(([x,y,z,i,t],k)=>coords[3*k]!==x||coords[3*k+1]!==y||coords[3*k+2]!==z||color[k]!==i||shade[k]!==t)||
    indices.length!==faces.length||indices.some((v,k)=>v!==faces[k]))throw Error("復元失敗 "+name);
  vertices+=points.length;total+=indices.length/3;
  const lib=later.has(name.slice(6))?sets.trunk:sets.patterns;
  lib.push("  "+name.slice(6)+':"'+packed+'"');
}
}
if(sets.trunk.length!==later.size)throw Error("別にまとめる型紙の名前と合いません");
console.log("型紙",keys.size,"頂点",vertices,"三角形",total);
for(const [id,lib] of Object.entries(sets)){
  const target=path("../../src/characters/studio-"+id+".js");
  const index=id==="patterns"?"export const later="+JSON.stringify([...later])+";\n":"";
  const body="// scripts/blender/tailor.mjs で書き出した衣装の型紙。使う部品だけを展開する。\n"+index+"export const patterns={\n"+lib.join(",\n")+"\n};\n";
  console.log(id,lib.length,"転送時の目安",gzipSync(body).length,"バイト");
  if(process.argv.includes("--check")){
    if(fs.readFileSync(target,"utf8").replaceAll("\r\n","\n")!==body)throw Error("書き出しとゲーム内の形が異なります");
  }else fs.writeFileSync(target,body);
}
