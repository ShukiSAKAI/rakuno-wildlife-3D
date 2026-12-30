import {createChooser} from './chooser.js'
import {createRuntime} from './runtime.js'
import {readPet,savePet} from './choice.js'

export function createPets(api){
  const runtime=createRuntime(api)
  runtime.choose(readPet())
  const hud=document.getElementById('bottom-hud')
  let alongside=false
  const panel=createChooser({...api,read:runtime.read,choose:kind=>{
    runtime.choose(kind)
    // 保存に失敗したときは本編の未保存欄に残す。失敗の知らせをほかの案内で消さない。
    if(!savePet(kind)||kind==='solo')return
    if(api.firstPerson())api.notify('視点を後ろに切り替えると、隣を歩く姿が見えるよ。')
    else if(api.riding())api.notify('相棒から降りると、隣を歩いてくれるよ。')
    else if(!api.onRoad())api.notify('並んで歩ける場所に出ると、隣に戻ってくるよ。')
  }})
  return {
    get active(){return panel.active},
    open:panel.open,label:runtime.label,forPhoto:runtime.forPhoto,
    update(dt,frame){
      const visible=runtime.update(dt,frame,innerWidth<700&&innerHeight>innerWidth)
      if(visible===alongside)return
      alongside=visible
      hud?.toggleAttribute('data-walk-along',visible)
    }
  }
}
