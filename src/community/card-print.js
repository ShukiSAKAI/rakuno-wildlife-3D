// 台紙に入れるのはゲーム内の風景と立ち絵、本人が見本で確認した文字だけ。
// 観察記録の写真や他の人のプロフィールは、書き出し先の画像に読み込まない。
const paths=["observer-birch","guide-campus","observer-meadow","guide-forest"];
const stock=[
  ["#305740","#dfebd6","#6b8262"],["#244e5d","#dcecef","#618997"],
  ["#743f32","#f6e6db","#b5755d"],["#775426","#faf0cd","#a57e45"]
];
const ink="#212f28",paper="#fffdf2";
const family='"BIZ UDPGothic","Hiragino Kaku Gothic ProN","Yu Gothic",sans-serif';
function image(name){
  return new Promise(resolve=>{
    const img=new Image();
    img.onload=()=>resolve(img);
    img.onerror=()=>resolve(null);
    img.src="assets/ui/"+name;
  });
}

function typeset(ctx){
  function text(str,x,y,w,size,weight,tone=ink,align="left"){
    ctx.fillStyle=tone;
    ctx.textAlign=align;
    ctx.textBaseline="middle";
    ctx.font=weight+" "+size+"px "+family;
    ctx.fillText(str,x,y,w);
  }
  function rule(x,y,x1,y1,color,width=2,dash=[]){
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x1,y1);
    ctx.setLineDash(dash);ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();
    ctx.setLineDash([]);
  }
  function tile(x,y,w,h,r,color){
    ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fillStyle=color;ctx.fill();
  }
  function circle(x,y,r,color){
    ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.fillStyle=color;ctx.fill();
  }
  return {text,rule,tile,circle};
}
function printPaper(ctx,{named,pattern},[tone,tint,soft]){
  const {text,rule,tile,circle}=typeset(ctx);
  ctx.fillStyle=tone;ctx.fillRect(0,0,1200,884);
  tile(19,19,1162,846,22,paper);
  ctx.save();
  ctx.clip();
  if(pattern===1){
    for(let i=0;i<1200;i+=36)rule(i,0,i,884,soft+"1f");
    for(let j=0;j<884;j+=36)rule(0,j,1200,j,soft+"1f");
  }
  if(pattern===2)for(let x=36;x<1200;x+=30)for(let y=130;y<884;y+=30)circle(x,y,2.5,soft+"34");
  ctx.restore();
  if(named){
    const foil=ctx.createLinearGradient(0,0,1200,200);
    ["#bd9142","#f8e8a8","#b4843c","#fff1b0","#d8a563"].forEach((v,i)=>foil.addColorStop(i/4,v));
    ctx.beginPath();ctx.roundRect(19,19,1162,846,22);
    ctx.strokeStyle=foil;ctx.lineWidth=7;ctx.stroke();
  }
  rule(52,122,1148,122,soft,3);
  text(named?"調 査 員 証":"仮 調 査 員 証",58,75,468,54,700,tone);
  text("酪農学園大学　いきもの散歩",1142,77,640,39,700,tone,"right");
  rule(52,539,1148,539,soft,3,[7,10]);
  tile(40,782,1120,64,14,tone);
  for(const x of [75,1125])circle(x,814,9,named?"#f9d681":tint);
}
function medallion(ctx,x,y,n,tone,tint){
  const {tile,circle}=typeset(ctx);
  ctx.save();ctx.translate(x,y);
  for(const s of [-1,1]){
    ctx.save();ctx.rotate(-s*.30);
    tile(-9,4,18,40,2,tone);ctx.restore();
  }
  const metal=["",tint,"#dba982","#c7d4da","#eeca6f","#f7d578"][n]||tint;
  circle(0,0,29,tone);circle(0,0,25,metal);
  for(let i=0;i<n;i++){
    const angle=2*Math.PI*i/n;
    circle(Math.sin(angle)*(n>1?12:0),Math.cos(angle)*(n>1?12:0),n>1?5:9,tone);
  }
  ctx.restore();
}
function portraitPlate(ctx,scene,face,tone,tint,{named,pose}){
  const {rule,tile}=typeset(ctx);
  ctx.save();
  ctx.translate(54,152);
  tile(0,0,340,358,13,tint);
  ctx.clip();
  if(scene){
    const k=Math.max(340/scene.width,358/scene.height);
    ctx.drawImage(scene,(340-k*scene.width)/2,(358-k*scene.height)/2,k*scene.width,k*scene.height);
  }
  const shade=ctx.createLinearGradient(0,0,0,358);
  shade.addColorStop(0,tone+"18");shade.addColorStop(1,"#1022208c");
  ctx.fillStyle=shade;ctx.fillRect(0,0,340,358);
  // 立ち絵の元画像は下の行から並ぶ。画面上での上下反転を紙面にも反映する。
  ctx.save();ctx.translate(pose===1?203:170,359);ctx.scale(1,-1);
  ctx.drawImage(face,-182,0,364,364);
  ctx.restore();
  for(const [x,d] of [[0,1],[340,-1]])for(const [y,v] of [[0,1],[358,-1]])
    rule(x,y+v*45,x+d*45,y,named?"#f5d286":paper,24);
  ctx.restore();
}
function contents(ctx,info,options,[tone,tint,soft]){
  const {name,named,title,rank,count,records,field,favourites,pins}=info;
  const {text,rule,tile}=typeset(ctx);
  const label=options.has("name")&&named?name:"";
  const titleLine=options.has("title")&&title;
  const haveRank=options.has("rank")&&rank;
  const legend=haveRank&&(label||titleLine)?haveRank:"いきもの散歩";
  const size=Math.min(354,Math.max(205,Array.from(legend).length*38+50));
  tile(440,156,size,59,30,tint);
  text(legend,440+size/2,188,size-38,37,700,tone,"center");
  if(options.has("field")&&field)text("得意分野　"+field,1146,188,1120-440-size,36,700,tone,"right");
  const main=label||titleLine||haveRank||"キャンパスの散歩";
  const twice=Array.from(main).length>=12;
  const sub=label&&titleLine;
  text(main,440,sub?282:309,697,twice?56:75,700);
  if(sub)text(sub,442,365,694,44,700,tone);
  rule(440,412,1147,412,soft+"b3");
  if(options.has("counts")&&count!=null&&records!=null){
    text("野帳",441,469,104,35,700,tone);text(count+" 種",736,469,198,50,700,ink,"right");
    rule(779,438,779,496,soft+"ae");
    text("記録",825,469,104,35,700,tone);text(records+" 件",1144,469,219,50,700,ink,"right");
  }else text("北海道　江別市",442,469,665,38,700,tone);
  const wantPhoto=options.has("favourites")&&favourites.length;
  const wantPins=options.has("badges")&&pins.length;
  if(wantPhoto){
    const y=wantPins?597:643;
    text("好きな生き物",58,y,224,36,700,tone);
    const col=818/favourites.length;
    for(const [i,word] of favourites.entries()){
      const x=321+col*(i+.5),l=Array.from(word);
      if(i)rule(x-col/2,y-23,x-col/2,y+23,soft+"96");
      if(l.length>col/37){
        const half=Math.ceil(l.length/2);
        text(l.slice(0,half).join(""),x,y-20,col-16,36,700,ink,"center");
        text(l.slice(half).join(""),x,y+20,col-16,36,700,ink,"center");
      }else text(word,x,y,col-16,41,700,ink,"center");
    }
  }
  if(wantPins){
    const y=wantPhoto?705:643;
    if(wantPhoto)rule(60,651,1144,651,soft+"54");
    const col=1090/pins.length;
    for(const [i,pin] of pins.entries()){
      const x=55+col*i;
      medallion(ctx,x+37,y-8,pin.level,tone,tint);
      text(pin.label,x+85,y,col-107,38,700,tone);
    }
  }
  if(!wantPhoto&&!wantPins){
    // 沢山集める前でもまとまるように、下はキャンパスの案内に使う。
    text("白樺並木から、今日の一枚を探しに。",600,649,1024,44,700,tone,"center");
  }
}
export async function cardImage(info,options,portrait){
  const canvas=document.createElement("canvas");
  canvas.width=1200;canvas.height=884;
  const ctx=canvas.getContext("2d");
  const [scene,sprig]=await Promise.all([image(paths[info.scene||0]+".webp"),image("margin-sprig.svg")]);
  if(!scene)throw Error("scene");
  const swatch=stock[info.color]||stock[0];
  printPaper(ctx,info,swatch);
  if(sprig)ctx.drawImage(sprig,426,35,150,81);
  portraitPlate(ctx,scene,portrait,swatch[0],swatch[1],info);
  contents(ctx,info,options,swatch);
  const message=info.hello||"キャンパスで出会った生き物を野帳に。";
  typeset(ctx).text(message,600,816,989,35,700,paper,"center");
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error("canvas")),"image/png"));
}
