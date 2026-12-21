import { illustration } from "../ui/field-art.js";

// 人数や会話が更新されても、時間制限のある返事は先頭、退出と通常操作は下端に置く。
export function waitingControls({room,mine,host,button}) {
  const {phase,config}=room;
  const answer=mine[2], playing=mine[6], reserved=answer===-2;
  const check=phase==="check", open=phase==="open";
  const main=(op,label,icon,pressed)=>button(op,label,icon,"ol-main",pressed);
  const choices=()=>{
    const yes=answer===1?"準備完了済み":check?"参加する":"準備完了";
    const no=answer===-1?"見送り済み":"見送る";
    return `<div class="hr-row hr-answers">${main("yes",yes,"check",answer===1)}${button("no",no,"","",answer===-1)}</div>`;
  };
  let top="";
  if(check){
    const prompt=reserved?"観戦予定":answer===1?"参加します":answer===-1?"今回は見送り":"参加確認";
    const note=reserved?"開始したら自動で観戦します。":!answer?"答えない場合は、次の試合まで待てます。":"";
    top=`<section class="hr-decision">
      <h3>${illustration("stopwatch")}${prompt}<span>残り <b data-hall-time></b> 秒</span></h3>
      ${choices()}${note?`<small>${note}</small>`:""}</section>`;
  }
  let action;
  if(phase==="play" && config.watch && !playing)action=main("watch","観戦する","telescope");
  else if(open && host)action=main("check",reserved?"観戦で開始":"参加を確認して開始","play");
  else if(open){
    const label=reserved?"選手に変更して準備完了":answer===1?"準備を取り消す":"準備完了";
    action=main(answer===1?"no":"yes",label,"check");
  }else action=main("walk","散歩しながら待つ");
  return {top,ready:open && host?choices():"",foot:button("exit","退出する")+action};
}
