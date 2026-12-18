import {readProgress,writeProgress} from "../../progress/write.js";
import {speciesOf} from "./tag-rules.js";

// 練習の記録は同じ会場・同じ種目で比較する。対戦の得点や野帳には渡さない。
export const COURSES=[
  ["dash","ダッシュ","run","ダッシュで60m走る","Shift 長押し","ダッシュ長押し",60],
  ["jump","ジャンプ","jump","着地せずに四段跳び","Spaceを空中でも押す","跳ぶを空中でもタップ",4],
  ["web","糸","spider","木や建物に糸を掛けて15m進む","F または左クリック","木や建物をタップ",15],
  ["glide","滑空","bird","滑空で20m進む","Space 長押し","跳ぶを長押し",20],
  ["dive","急降下","land","5m以上急降下して着地","多段跳びの後にC","多段跳びの後に急降下",5],
  ["parkour","パルクール","jump","ダッシュ、空中ジャンプ、滑空、着地の順に決める","Shift → Space 2回 → 長押し","ダッシュ → 跳ぶ2回 → 長押し",4],
  ["flight","ワシ","eagle","ワシで150m飛んで降りる","Eで乗る・降りる","ワシをタップして乗り降り",150],
  ["swoop","急襲","bird","鬼の急襲で12m進む","開けた場所でV","開けた場所で急襲",12],
  ["hide","隠密","leaf","姿を隠して20m進む","Q → Shift","隠密 → ダッシュ",20],
  ["cards","札集め","leaf","異なる5種類の札を取る","札の近くを走る","札の近くを走る",5],
  ["chase","追跡","search","逃げる相手を追ってタッチ","Rで察知・Vで急襲","察知 → 急襲",1],
  ["escape","逃走","run","鬼から15秒逃げながら札を3枚取る","Qで隠密・Shiftで走る","隠密 → ダッシュ",3],
  ["hunt","争奪戦","book","鳥・昆虫・植物を1組そろえる","札の近くを走る","札の近くを走る",1]
].map(([id,title,icon,goal,pc,mobile,target])=>({id,title,icon,goal,pc,mobile,target}));

const challenges={
  dash:["32m先までダッシュし、出発の輪へ走って戻る","往復とも18m以上ダッシュ",8],
  jump:["四段跳びで12m先まで進んで着地","糸を使わず、間をあけて跳ぶ",4],
  web:["糸で10mずつ2回進み、糸を離して着地","1本目を離してから次の糸を掛ける",9],
  glide:["25m続けて滑空し、急降下で着地","高く跳び、滑空から急降下へ",7],
  dive:["多段跳びから7m以上続けて急降下して着地","高く跳んで、着地まで押し続ける",4],
  parkour:["12m助走 → 二段以上 → 12m滑空 → 急降下で着地","糸を使わず、一度のジャンプでつなぐ",6],
  flight:["120m先まで飛び、出発の輪に戻って着地","輪の上で降りて、輪の中に着地",10],
  swoop:["12mダッシュ → 12m急襲 → 12mダッシュ","助走から2秒以内に急襲する",4],
  hide:["一度の隠密で20m進み、札を2枚取る","矢印の札に近づいてから隠密を使う",8],
  cards:["違う生き物の札を12種集める","同じ種類は一度だけ数える",30],
  chase:["気配察知を使ってから逃走者にタッチ","察知中の矢印で狙い、急襲で距離を詰める",10],
  escape:["隠密を使い、札を7枚集めて30秒逃げる","捕まる前に鬼と距離を取る",35],
  hunt:["鳥・昆虫・植物の組を2組完成させる","足りない分類の札を狙う",45]
};
export const CHALLENGES=COURSES.map(c=>{
  const [goal,tip,gold]=challenges[c.id];
  return {...c,practical:true,goal,tip,gold};
});
export function medal(c,ms){
  return !c.practical?"":ms<=c.gold*1000?"金":ms<=c.gold*1600?"銀":"銅";
}

// 往復や助走の途中で校舎に突き当たらないよう、出発時だけ進路を調べる。
export function clearStartYaw(p,area,{groundAt,blockedAt}){
  let best=p.yaw,longest=0;
  for(let i=0;i<16;i++){
    const yaw=p.yaw+(i%2?1:-1)*Math.ceil(i/2)*Math.PI/8;
    const dx=-Math.sin(yaw),dz=-Math.cos(yaw);
    let d=1;
    for(;d<=64;d++){
      const x=p.x+dx*d,z=p.z+dz*d;
      if(Math.hypot(x-area.x,z-area.z)>=area.radius-1||blockedAt(x,z,groundAt(x,z)))break;
    }
    if(d>longest){longest=d;best=yaw;}
    if(d>64)break;
  }
  return best;
}

// 実戦の進路案内。実際の札の位置を変えず、直接向かえる地上の札を優先する。
export function courseGuide(id,cards,{groundAt,blockedAt}){
  if(!["cards","hunt","hide"].includes(id))return;
  const field=cards.filter(c=>!c.special&&!c.prize&&!c.unavailable&&c.record&&c.y<=groundAt(c.x,c.z)+2);
  const distance=(p,c)=>Math.hypot(p.x-c.x,p.z-c.z);
  function clear(a,b){
    const steps=Math.ceil(distance(a,b)/1.5);
    for(let i=1;i<steps&&i<=100;i++){
      const x=a.x+(b.x-a.x)*i/steps,z=a.z+(b.z-a.z)*i/steps;
      if(blockedAt(x,z,groundAt(x,z)))return false;
    }
    return true;
  }
  let target,second,until=0;
  return (p,now)=>{
    const valid=c=>id==="hunt"?c.active&&!c.unavailable&&c.index>=0&&!p.score.slots[c.index]:
      !p.run.taken.has(c.record.id)&&(id!=="cards"||!p.run.species.has(speciesOf(c.record)));
    if(target&&valid(target)&&now<until)return target;
    if(second&&p.h&&valid(second)){
      target=second;second=null;until=now+3;return target;
    }
    if(!target&&now<until)return;
    until=now+1;
    const near=field.filter(valid).map(c=>({c,d:distance(p,c)})).sort((a,b)=>a.d-b.d).slice(0,16);
    const open=near.filter(({c})=>clear(p,c));
    target=(open[0]||near[0])?.c;
    second=null;
    if(id==="hide"&&!p.h){
      for(const {c} of open){
        const pair=near.find(({c:b})=>b!==c&&distance(c,b)<=28&&clear(c,b));
        if(pair){target=c;second=pair.c;break;}
      }
    }
    return target;
  };
}

function challenge({id}){
  let prev,origin,usedWeb=false,stage=0,distance=0,jumps=0,hookCount=0,deadline=0,hidden=false,baseline=0;
  const pos=p=>({x:p.x,y:p.y,z:p.z});
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  const meter=(n,target)=>Math.min(Math.floor(n),target)+"/"+target+"m";
  return (p,s,dt,ms)=>{
    origin??=pos(p);
    const d=prev?Math.min(dist(prev,p),dt*85):0;
    const landed=s.grounded&&prev&&!prev.grounded;
    const dash=s.grounded&&s.boosting&&!s.hooked&&!s.swooping;
    const taken=p.run?.taken.size;
    let done=false,failed=false,hint,tip,zone;
    switch(id){
      case "dash":
      case "flight":{
        const fly=id==="flight",target=fly?120:32,radius=fly?24:8;
        if(fly&&!stage&&!s.flying)origin=pos(p);
        const away=dist(origin,p);
        if(fly?s.flying:dash){
          const progress=prev?(dist(origin,prev)-away)*(stage?1:-1):0;
          distance+=fly?d:Math.max(0,Math.min(progress,d));
        }
        if(!stage&&away>=target&&distance>=(fly?115:18)){
          stage=1;distance=0;
        }
        if(!stage)hint=fly&&!s.flying?"ワシに乗る":distance<18&&away>=target?"ダッシュ "+meter(distance,18):meter(away,target);
        else{
          zone={...origin,radius};
          hint="戻る "+Math.ceil(away)+"m";
          tip=fly?"輪の上で降りよう":"輪の中へ戻ろう";
          if(fly){
            done=stage===2&&landed&&away<=radius;
            if(s.flying)stage=away<=radius?2:1;
            if(!done&&!s.flying&&s.grounded){stage=distance=0;hint="もう一度飛ぼう";zone=null;tip=null;}
          }else{
            done=away<=radius&&s.grounded&&!s.hooked&&distance>=18;
            if(distance<18)tip="輪へダッシュ "+meter(distance,18);
          }
        }
        break;
      }
      case "web":
        if(s.hooked){
          distance+=d;
          if(distance>=10&&hookCount<2&&!prev?.qualified){hookCount++;stage=hookCount;}
        }else distance=0;
        done=hookCount>=2&&!s.hooked&&s.grounded;
        hint=distance>=10?"糸を離す":hookCount>=2?"着地する":(hookCount+1)+"本目 "+meter(distance,10);
        break;
      case "swoop":
        if(stage===1&&ms>deadline)stage=distance=0;
        if(stage===1&&s.swooping){stage=2;distance=0;}
        if(stage===2&&!s.swooping){stage=distance>=12?3:0;distance=0;}
        if(stage===2?s.swooping:dash)distance+=d;
        else if(!stage)distance=0;
        if(!stage&&distance>=12)stage=1;
        if(stage===1&&dash)deadline=ms+2000;
        done=stage===3&&distance>=12;
        hint=stage===1?"今、急襲！":(stage===2?"急襲 ":stage===3?"再加速 ":"助走 ")+meter(distance,12);
        break;
      case "jump":
      case "glide":
      case "parkour":
      case "dive":{
        const park=id==="parkour",dive=id==="dive",jump=id==="jump",target=park?12:25;
        if(landed){
          done=jump?jumps===4&&dist(p,origin)>=12:
            dive?jumps>=2&&prev.diving&&distance+Math.max(0,prev.y-p.y)>=7:stage===3&&prev.diving;
        }
        if(s.hooked)usedWeb=true;
        if(landed&&usedWeb)done=false;
        if(s.grounded)usedWeb=false;
        if(s.grounded||usedWeb){
          origin=pos(p);jumps=0;
          if(landed||s.hooked||!dash)distance=stage=0;
          if(park&&dash){distance+=d;if(distance>=12)stage=1;}
        }else{
          if(prev?.grounded)distance=0;
          if(s.airJump)jumps=s.airJump;
          if(dive)distance=s.diving?distance+Math.max(0,(prev?.y??p.y)-p.y):0;
          if(!dive&&!jump){
            if((!park&&s.gliding)||(park&&stage===1&&jumps>=2))stage=Math.max(stage,2);
            if(stage===2){
              distance=s.gliding?distance+d:0;
              if(distance>=target)stage=3;
            }
          }
        }
        if(jump)hint=(jumps||(!s.grounded?1:0))+"/4段 "+meter(dist(p,origin),12);
        else if(dive)hint=jumps<2?"多段跳び":meter(distance,7);
        else if(park&&stage===0)hint="助走 "+meter(distance,12);
        else if(stage===1)hint="空中で跳ぶ";
        else if(stage===3)hint="急降下で着地";
        else hint="滑空 "+meter(distance,target);
        if(usedWeb)hint="着地して再挑戦";
        if(landed&&!done)hint="もう一度！";
        break;
      }
      case "hide":
        if(!p.h){baseline=taken;distance=0;}
        else distance+=d;
        hint=p.h?meter(distance,20)+" "+Math.min(2,taken-baseline)+"/2枚":"札の近くで隠密";
        done=!!p.h&&distance>=20&&taken-baseline>=2;
        if(p.h)tip=taken-baseline>=2?"そのまま走ろう":"矢印の札へダッシュ";
        else if(s.hideWait>0)tip="再使用まで "+Math.ceil(s.hideWait)+"秒";
        break;
      case "cards":
        hint=p.run.species.size+"/12種";done=p.run.species.size>=12;break;
      case "chase":
        hint=s.sensed?"逃走者にタッチ":"まず気配察知";done=!!s.sensed&&p.catches>0;break;
      case "escape":
        hidden||=!!p.h;
        hint=Math.min(30,Math.floor(ms/1000))+"/30秒 "+Math.min(7,taken)+"/7枚";
        tip=hidden?"隠密済み・鬼から逃げよう":"一度は隠密を使おう";
        failed=!!p.it;done=!failed&&hidden&&taken>=7&&ms>=30000;break;
      case "hunt":
        hint=p.score.sets+"/2組 "+p.score.slots.filter(Boolean).length+"/3枠";done=p.score.sets>=2;break;
    }
    prev={...pos(p),grounded:s.grounded,diving:s.diving,qualified:distance>=10};
    const progress=id==="jump"?jumps||Number(!s.grounded):id==="hunt"?p.score.sets:
      id==="cards"?p.run.species.size:id==="hide"?Math.min(2,taken-baseline):id==="escape"?taken:
      id==="chase"?Number(!!s.sensed):id==="dive"?Math.floor(distance):stage;
    return {done:!!done,failed,hint,tip,zone,stage,progress};
  };
}

export const courseTime=ms=>(Math.ceil(ms/10)/100).toFixed(2)+"秒";
export const courseKey=(area,id,practical=false)=>(practical?"tagCourse2.":"tagCourse1.")+area+"."+id;
export function bestRun(area,id,practical=false){
  try{
    const b=JSON.parse(readProgress(courseKey(area,id,practical)));
    if(Number.isInteger(b?.ms) && b.ms>0 && b.ms<=120000 && Array.isArray(b.path)
      && b.path.length<=601 && b.path.every((pos,i)=>Array.isArray(pos)&&pos.length===5
        && pos.every(Number.isFinite)&&pos[0]>=0&&pos[0]<=b.ms&&(!i||pos[0]>b.path[i-1][0])))return b;
  }catch{}
}
export function optionsFor(course,areaId,bird,training){
  const {id}=course;
  return {course,areaId,bird,training,rule:id==="hunt"?"hunt":"normal",count:0,
    want:id==="swoop"||id==="chase",fill:["chase","escape"].includes(id)?2:1,level:course.practical&&id==="chase"?4:1,duration:120};
}
export function trial(course){
  let value=0,peak=0,prev,wasGrounded=true;
  return (p,s,dt,ms)=>{
    const dx=prev?Math.hypot(p.x-prev.x,p.z-prev.z):0;
    const d=Math.min(dx,dt*85),fall=prev?Math.max(0,prev.y-p.y):0;
    const landed=!wasGrounded && s.grounded;
    wasGrounded=s.grounded;
    prev={x:p.x,y:p.y,z:p.z};
    const {id,target}=course;
    let done=false,failed=false;
    let hint;
    switch(id){
      case "dash":if(s.boosting&&s.grounded&&!s.hooked&&!s.flying)value+=d;break;
      case "web":if(s.hooked)value+=d;break;
      case "glide":if(s.gliding)value+=d;break;
      case "swoop":if(s.swooping)value+=d;break;
      case "hide":if(p.h&&!s.flying)value+=d;break;
      case "flight":
        if(s.flying)value+=d;
        done=value>=target&&!s.flying;
        if(value>=target)hint="ワシから降りる";
        break;
      case "dive":
        if(s.diving||landed&&peak)value+=fall;
        if(s.diving)peak=1;
        done=landed&&value>=target;
        if(s.grounded&&!done)value=peak=0;
        break;
      case "jump":
        if(s.grounded)value=0;
        if(s.vy>0&&!s.hooked&&!s.flying)value=Math.max(value,1);
        if(s.airJump)value=s.airJump;
        hint=value+" / 4段";
        break;
      case "parkour":
        if(s.boosting&&s.grounded&&!value)value=1;
        if(value===1&&s.airJump)value=2;
        if(value===2&&s.gliding)value=3;
        if(landed)value=value===3?4:0;
        hint=["ダッシュ","空中でジャンプ","滑空","着地","成功"][value];
        break;
      case "cards":value=p.run.species.size;hint=value+" / 5種";break;
      case "chase":value=p.catches;hint="相手にタッチ";break;
      case "escape":
        value=p.run.taken.size;failed=p.it;
        hint=Math.min(15,Math.floor(ms/1000))+"秒・"+Math.min(value,3)+"/3枚";
        done=!failed&&ms>=15000&&value>=target;
        break;
      case "hunt":value=p.score.sets;hint=p.score.slots.filter(Boolean).length+" / 3枠";break;
    }
    if(!["escape","flight","dive"].includes(id))done=value>=target;
    return {done,failed,progress:Math.floor(value||0),hint:hint||Math.min(target,Math.floor(value))+" / "+target+"m"};
  };
}

// 座標と向きだけを毎秒5回残す。名前や部屋の情報は不要。
export function courseRun(course,area){
  const step=course.practical?challenge(course):trial(course),best=bestRun(area,course.id,course.practical),path=[];
  let cursor=0;
  const ghost={id:"ghost",name:"前の自分",ghost:true};
  function update(p,s,dt,ms,world){
    if(!path.length || ms-path.at(-1)[0]>=200)
      path.push([Math.round(ms),...[p.x,p.y,p.z,p.yaw].map(v=>Math.round(v*100)/100)]);
    if(best?.path.length){
      const route=best.path;
      while(cursor+1<route.length && route[cursor+1][0]<=ms)cursor++;
      const a=route[cursor],b=route[cursor+1];
      if(b && b[0]>a[0]){
        const f=Math.max(0,(ms-a[0])/(b[0]-a[0]));
        ghost.x=a[1]+(b[1]-a[1])*f;ghost.y=a[2]+(b[2]-a[2])*f;ghost.z=a[3]+(b[3]-a[3])*f;
        ghost.yaw=a[4];ghost.speed=Math.hypot(b[1]-a[1],b[3]-a[3])*1000/(b[0]-a[0]);
        ghost.dist=Math.hypot(p.x-ghost.x,p.z-ghost.z,p.y-ghost.y);
        world?.place?.(ghost,false,ghost.dist<1.5,dt);
      }else world?.remove?.(ghost.id);
    }
    const result=step(p,s,dt,ms);
    const elapsed=Math.max(1,Math.round(ms));
    if(result.done && elapsed<=120000 && (!best || best.ms>elapsed)){
      const key=courseKey(area,course.id,course.practical);
      if(writeProgress({[key]:JSON.stringify({ms:elapsed,path})}))result.record=true;
      else result.unsaved=true;
    }
    return result;
  }
  return {course,update};
}
