// 専用の画面を開いたときだけ、その日の服の台紙を1枚読む。並びを変えても写真が入れ替わらないようにする。
export const portraitIds=`minori sora koharu kenta rin yui aki kou kaede shii
tsubasa hibari ageha hotaru haruto yuki sakura morio midori seseri
nagi tsumugi kai hatano takumi nana shizuku yuto akane ren
maron kuro ryo nishimura mitsuki hayate saki kanata jiro daichi
haru aoi fukuro hinata taiga minoru ayane souta higashino goro
shion yuzu sagisawa mori mizuki oki taikai quiz_guide shiori tag_guide
reika isao lina wakaba komaki`.trim().split(/\s+/);
export const columns=10,rows=Math.ceil(portraitIds.length/columns);
const seasons=["spring","summer","autumn","winter","rain"];
export function portraitSheet(season,weather){
  const kind=weather==="rain"?"rain":weather==="snow"?"winter":season;
  return seasons.includes(kind)?kind:"spring";
}

export function portrait(n) {
  const i=portraitIds.indexOf(n.def.id);
  if(i<0)return "";
  const x=100*(i%columns)/(columns-1),y=100*Math.floor(i/columns)/(rows-1);
  return `<span class="pp-portrait pp-${portraitSheet(n.outfitKind)}" style="background-size:${columns*100}% ${rows*100}%;background-position:${x}% ${y}%" aria-hidden="true"></span>`;
}
