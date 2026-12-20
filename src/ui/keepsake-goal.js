// 商品選択は試着画面に寄せ、野帳とカタログには一品だけを表示する。
import {product,chooseGoal,goalInfo,owns,giftFor} from "../progress/keepsakes.js";
import {esc} from "../exploration/elements.js";
import {icon} from "./icons.js";

export function giftRow(a,condition){
  const item=giftFor(condition);
  if(!item)return "";
  const cover=item.key.startsWith("paper.");
  const label=owns(a,item)?"受け取り済み":"報告のお礼";
  return `<button type="button" class="wx-row" data-goal-open="${esc(item.key)}">
    ${icon(cover?"book":"hanger")}<span><b>${esc(item.name)}</b>
    <small>${label}　${cover?"表紙を見る":"試着する"}</small></span><i aria-hidden="true"></i></button>`;
}

export function goalRow(a,optional=false){
  const goal=goalInfo(a);
  if(!goal)return optional?"":`<button type="button" class="fl-link" data-goal-open="">${icon("gift")} ごほうびを選ぶ<small>試着・目標・交換</small></button>`;
  const {item,hint}=goal;
  return `<div class="wish-row">
    <button type="button" data-goal-open="${esc(item.key)}">${icon("gift")}<span><small>目標の一品</small>
      <b>${esc(item.name)}</b><small>${esc(hint)}</small></span></button>
    <button type="button" data-goal-clear aria-label="目標を解除する">解除</button>
  </div>`;
}

export function goalButton(a,item,allowed,refresh){
  if(!allowed()||!item||!product(item.key)||owns(a,item))return null;
  const selected=a.data.goal===item.key;
  const button=document.createElement("button");
  button.type="button";button.className="wish-pick";
  button.textContent=selected?"目標を解除":a.data.goal?"目標を変更":"目標にする";
  button.setAttribute("aria-pressed",String(selected));
  button.setAttribute("aria-label",item.name+"　"+button.textContent);
  button.onclick=()=>{
    if(!button.isConnected||!allowed())return;
    if(chooseGoal(a,selected?"":item.key))refresh();
  };
  return button;
}
