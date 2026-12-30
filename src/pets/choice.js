import {readProgress,writeProgress} from '../progress/write.js'

// 保存するのは散歩相手だけ。野帳の記録、乗り物やオンラインでの表示とは別に扱う。
export const petKey='walk-pet-v1'
export const validPet=kind=>kind==='solo'||kind==='dog'||kind==='cat'
export function readPet(){
  const kind=readProgress(petKey)
  return validPet(kind)?kind:'solo'
}
export function savePet(kind){
  return validPet(kind)&&writeProgress({[petKey]:kind})
}
