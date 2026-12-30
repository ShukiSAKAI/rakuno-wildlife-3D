import {icon} from '../ui/icons.js'
import {resetSheet,closeSheet,swipeToClose} from '../ui/sheet.js'

const choices={
  dog:{name:'柴犬のむぎ',habit:'並木道を小走りに。',go:'むぎと歩く',
    first:'むぎが手に鼻を寄せました。ハーネスにリードをつないで、出発しよう。',
    repeat:'立ち止まると、むぎも足を止めます。ふと見上げる顔にご注目。'},
  cat:{name:'猫のすず',habit:'立ち止まって、耳をぴくり。',go:'すずと歩く',
    first:'すずはハーネスに慣れた猫。そばに来るのを待って、リードをつなごう。',
    repeat:'すずの歩幅は小さめ。少し立ち止まって、耳としっぽを見てみよう。'},
  solo:{name:'ひとりで歩く',habit:'自分のペースで。',go:'ひとりで歩く',
    first:'いっしょに歩く相手は散歩メニューの「身じたく」でいつでも選べます。'}
}
function asset(name){
  const url=new URL(name,import.meta.url)
  url.search=new URL(import.meta.url).search
  return url.href
}
function row(kind){
  const c=choices[kind]
  const picture=kind==='solo'?icon('walk'):'<img alt="" draggable="false" src="'+asset('./'+kind+'.png')+'">'
  return '<button type="button" class="pet-row" role="radio" data-pet="'+kind+'" aria-checked="false">'+
    '<span class="pet-portrait" aria-hidden="true">'+picture+'</span>'+
    '<span class="pet-description"><b>'+c.name+'</b><span>'+c.habit+'</span></span>'+
    '<span class="pet-check" aria-hidden="true">'+icon('check')+'</span></button>'
}

// 選択は「歩く」を押したときだけ反映する。戻った先のメニューの位置は呼び出し元が管理する。
export function createChooser({pause,resume,allow,notify,read,choose}){
  const css=document.createElement('link')
  css.rel='stylesheet'
  css.href=asset('./pets.css')
  document.head.append(css)
  const panel=document.createElement('dialog')
  panel.id='walk-pets'
  panel.className='sheet'
  panel.setAttribute('aria-labelledby','pet-title')
  panel.hidden=true
  panel.innerHTML='<header><button data-pet-action="back" type="button">'+icon('back')+'戻る</button>'+
    '<h2 id="pet-title">犬猫と歩く</h2><button type="button" data-pet-action="close" aria-label="閉じて散歩に戻る">'+icon('close')+'</button></header>'+
    '<section class="pet-body"><div class="pet-list" role="radiogroup" aria-label="だれと歩く？"></div>'+
    '<div class="pet-note" aria-live="polite"><p></p><small>走るときや乗り物に乗るときは、犬も猫もひと休み。また歩き始めると、隣に戻ります。</small></div></section>'+
    '<footer><button type="button" data-pet-action="go"></button></footer>'
  document.body.append(panel)
  const group=panel.querySelector('.pet-list')
  const body=panel.querySelector('.pet-body')
  const note=panel.querySelector('.pet-note p')
  const go=panel.querySelector('[data-pet-action="go"]')
  const met=new Set([read()])
  let back=null,picked='solo'
  function select(value,focus=false){
    picked=value
    const q=choices[value]
    note.textContent=(met.has(value)&&q.repeat)||q.first
    go.textContent=q.go
    for(const button of group.children){
      const selected=button.dataset.pet===value
      button.setAttribute('aria-checked',String(selected))
      button.tabIndex=selected?0:-1
      if(selected&&focus)button.focus({preventScroll:true})
    }
  }
  function open(previous){
    if(panel.open)return false
    if(!allow()){
      notify('散歩に戻ってから選んでね。')
      previous?.()
      return false
    }
    if(!group.children.length)group.innerHTML=Object.keys(choices).map(row).join('')
    resetSheet(panel)
    back=typeof previous==='function'?previous:null
    panel.hidden=false
    select(read())
    panel.showModal()
    pause()
    select(picked,true)
    body.scrollTop=0
    group.querySelector('[aria-checked="true"]').scrollIntoView({block:'nearest'})
    return true
  }
  function leave(toMenu=false,commit=false){
    if(!panel.open||panel.classList.contains('closing'))return
    const previous=toMenu?back:null,value=picked
    back=null
    closeSheet(panel,()=>{
      panel.close()
      if(commit){choose(value);met.add(value)}
      resume()
      previous?.()
    })
  }
  group.addEventListener('click',e=>{
    const button=e.target.closest('[data-pet]')
    if(button&&!panel.classList.contains('closing'))select(button.dataset.pet,true)
  })
  group.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey)return
    const step={ArrowUp:-1,ArrowLeft:-1,ArrowRight:1,ArrowDown:1}[e.key]
    const keys=Object.keys(choices)
    if(step||e.key==='Home'||e.key==='End'){
      e.preventDefault()
      const i=step?(keys.indexOf(picked)+step+keys.length)%keys.length:e.key==='End'?keys.length-1:0
      select(keys[i],true)
      group.children[i].scrollIntoView({block:'nearest'})
    }
  })
  panel.addEventListener('click',e=>{
    e.stopPropagation()
    const act=e.target.closest('[data-pet-action]')?.dataset.petAction
    if(act)leave(act==='back',act==='go')
  })
  panel.addEventListener('cancel',e=>{e.preventDefault();leave(true)})
  panel.addEventListener('keydown',e=>{
    if(e.key==='Escape'||e.key==='Backspace'){e.preventDefault();leave(true)}
  })
  for(const type of ['keydown','keyup','wheel','mousedown','pointerdown','touchstart','touchmove'])
    panel.addEventListener(type,e=>e.stopPropagation(),{passive:type==='wheel'||type.startsWith('touch')})
  swipeToClose(panel,'header',()=>leave(true))
  return {open,get active(){return panel.open}}
}
