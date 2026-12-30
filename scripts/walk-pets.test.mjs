import test from 'node:test'
import assert from 'node:assert/strict'
import {petKey,readPet,savePet} from '../src/pets/choice.js'
import {applySave,checkSection,collectSave,makeFile,readFileSave} from '../src/progress/save-data.js'
import {unsaved} from '../src/progress/write.js'
import {petText} from '../src/pets/text.js'
import {messages} from '../src/locale/translations.js'

function walk(t,seed){
  const before=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  const values=new Map(Object.entries(seed))
  const store={
    get length(){return values.size},
    key:i=>[...values.keys()][i],
    getItem:k=>values.get(k)??null,
    setItem:(k,v)=>values.set(k,v),
    removeItem:k=>values.delete(k),
  }
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:store})
  t.after(()=>before?Object.defineProperty(globalThis,'localStorage',before):Reflect.deleteProperty(globalThis,'localStorage'))
  return store
}

test('以前の野帳からはひとりで開始し、選択だけを持ち出して復元できる',t=>{
  const book={fieldbook1:'{"42":{"n":1}}',avatarStyle:'junkan',quests3:'{}'}
  const store=walk(t,{...book,online:'private'})
  const legacy=makeFile(collectSave(store).values)
  assert.equal(readPet(),'solo')
  assert.deepEqual(collectSave(store).values,book)
  for(const kind of ['dog','cat','solo']){
    assert.equal(savePet(kind),true)
    const file=makeFile(collectSave(store).values)
    assert.deepEqual(readFileSave(file).values,{...book,[petKey]:kind})
    assert.equal(savePet(kind==='dog'?'cat':'dog'),true)
    applySave(store,readFileSave(file).values)
    assert.equal(readPet(),kind)
    assert.equal(store.getItem('online'),'private')
  }
  applySave(store,readFileSave(legacy).values)
  assert.equal(readPet(),'solo')
  assert.equal(store.getItem(petKey),null)
  assert.deepEqual(collectSave(store).values,book)
})

test('犬猫とひとり以外の値を拒み、破損時もほかの記録を残す',t=>{
  const store=walk(t,{[petKey]:'unknown',fieldbook1:'{}'})
  assert.equal(readPet(),'solo')
  assert.deepEqual(collectSave(store),{values:{fieldbook1:'{}'},broken:[petKey]})
  for(const v of [null,undefined,'','Cat',' dog','cat\n','__proto__','constructor',1,true,{},['dog']]){
    assert.equal(checkSection(petKey,v),false)
    assert.equal(savePet(v),false)
    assert.throws(()=>makeFile({[petKey]:v}))
  }
  assert.equal(store.getItem(petKey),'unknown')
  assert.equal(savePet('solo'),true)
  assert.deepEqual(collectSave(store).broken,[])
})

test('容量不足でも今回の選択を書き出し、再保存できる',t=>{
  const store=walk(t,{[petKey]:'dog'})
  const write=store.setItem
  store.setItem=()=>{throw new Error('full')}
  assert.equal(savePet('cat'),false)
  assert.equal(store.getItem(petKey),'dog')
  assert.equal(readPet(),'cat')
  const file=makeFile(collectSave(store,unsaved()).values)
  assert.equal(readFileSave(file).values[petKey],'cat')
  store.setItem=write
  assert.equal(savePet('cat'),true)
  assert.equal(store.getItem(petKey),'cat')
  assert.deepEqual(unsaved(),{})
})

test('選択画面の犬猫の名前と案内が本編の六言語の辞書に入る',()=>{
  for(const key of ['犬猫と歩く','柴犬のむぎ','猫のすず','ひとりで歩く','むぎと歩く','すずと歩く','今はひとり','むぎと一緒','すずと一緒']){
    assert.ok(Object.hasOwn(petText,key))
  }
  for(const [key,line] of Object.entries(petText)){
    assert.equal(line.length,6,key)
    assert.ok(line.every(value=>typeof value==='string'&&value.trim().length>0),key)
    assert.deepEqual(messages[key],line,key)
  }
})
