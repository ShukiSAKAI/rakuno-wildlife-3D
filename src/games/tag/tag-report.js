// 走行と空中移動は水平距離。順位・経路は各試合で最大37点に抑える。
export function reportFor(members,duration){
  const records=new Map(members.map((p,i)=>{
    const {x,z}=p.spawn||p;
    return [p.id,{x,z,ground:0,air:0,route:[],style:p.style||["kankyo","joho","jui","junkan"][i%4]}];
  }));
  let next=0;
  function move(id,pos,air){
    const r=records.get(id);
    if(!r)return;
    r[air?"air":"ground"]+=Math.hypot(pos.x-r.x,pos.z-r.z);
    r.x=pos.x;r.z=pos.z;
  }
  function sample(ms,rows,final=false){
    if(ms<0||!final&&ms<next)return;
    next=ms+duration*1000/36;
    const order=final?rows:[...rows].sort((a,b)=>b.points-a.points||(b.sets??b.n)-(a.sets??a.n));
    let rank=1;
    order.forEach((row,i)=>{
      const r=records.get(row.id);
      if(!r)return;
      const prev=order[i-1];
      if(i&&(row.points!==prev.points||(row.sets??row.n)!==(prev.sets??prev.n)))rank=i+1;
      if(r.route.length>=37)r.route.pop();
      r.route.push([Math.round(r.x),Math.round(r.z),final?row.rank:rank]);
    });
  }
  function finish(rows){
    sample(0,rows,true);
    return rows.map(row=>{
      const p=members.find(p=>p.id===row.id),r=records.get(row.id);
      return {...row,name:p.name,style:r.style,ground:Math.round(r.ground),air:Math.round(r.air),
        gold:p.gold||0,unique:row.unique??p.species?.size??p.run?.species.size??0};
    });
  }
  return {move,sample,finish,due:ms=>ms>=next,route:id=>records.get(id)?.route||[]};
}
export function awards(rows){
  // 名ハンター：第10版の行はタッチの点（長く逃げた人を捕まえるほど高い）、古い行はタッチの回数で選ぶ。
  const hunter=rows.some(r=>r.catchPoints!=null) ? ["catchPoints","名ハンター","点"] : ["catches","名ハンター","回"];
  const fields=[hunter,["unique","多くの種類に出会った","種"],["n","札を集めた","枚"],["ground","大地を駆けた","m"],["ms","長く逃げた","秒"],["air","空を駆けた","m"],["gold","金札を手にした","枚"],["sets","組をそろえた","組"]];
  return fields.flatMap(([key,title,unit])=>{
    const top=Math.max(0,...rows.map(r=>r[key]||0));
    if(!top)return [];
    return [{key,title,value:(key==="ms"?(top/1000).toFixed(1):top)+unit,names:rows.filter(r=>r[key]===top).map(r=>r.name)}];
  });
}
