import {teamCard} from "../../src/community/card-publication.js";

// 他の人が後から入ったときにも見える接続情報には、班の調査員証を残さない。
export function deliverGroupCard(room,ws,a,m){
  const card=teamCard(m,a);
  if(!card)return;
  for(const member of room.members(a.group,ws)){
    if(member.ws!==ws&&member.a.group===a.group&&!member.a.replaced)
      room.sendTo(member.ws,card);
  }
}
