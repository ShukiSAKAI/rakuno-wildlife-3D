import {test} from 'node:test';
import assert from 'node:assert/strict';
import {baseWeather,winterSky,walkWeather,dayOfYear,minuteLabel,minutesFromClock} from '../src/world/walk-weather.js';
import {createWalkAmbience,soundLevels} from '../src/audio/ambience.js';
import {weatherText} from '../src/locale/weather-text.js';

const prefs={ambientVolume:45,sfx:100,weatherPower:70,windPower:40,windTo:'E',animalTaps:true};
const scene=sky=>walkWeather('winter',1,sky,prefs);
test('指定した時刻は1分刻みで保存でき、不正な値なら昼に戻る',()=>{
  for (let i=0;i<1440;i++) assert.equal(minutesFromClock(minuteLabel(i)),i);
  for (const s of ['',undefined,{},'24:00','12:60','5:00','1:24:10']) assert.equal(minutesFromClock(s),780);
});

test('冬の天気を従来の曲や服に対応付け、季節の設定は変えない',()=>{
  assert.equal(baseWeather('blizzard'),'snow');
  assert.equal(baseWeather('sleet'),'rain');
  for (const name of ['snow','blizzard','sleet']) assert.ok(winterSky(name));
  for (const name of ['clear','cloudy','rain','fog']) {
    assert.equal(winterSky(name),false);
    assert.equal(baseWeather(name),name);
  }
  assert.ok(scene('blizzard').wind>scene('snow').wind);
  assert.equal(scene('snow').heading,90);
  for (let m=1;m<=12;m++) {
    const winter=m===12||m<=2;
    assert.ok(dayOfYear(m)>=0 && dayOfYear(m)<365);
    assert.equal(walkWeather(winter?'winter':'spring',m,'clear',prefs).snow>0,winter);
  }
});

test('雨音と風、足音と動物の気配の強さを別々に計算する',()=>{
  const sound=(sky='rain',place='open',speed=2,d=6,p=prefs)=>soundLevels(scene(sky),p,place,speed,d);
  const rain=sound();
  assert.ok(rain.rain>0 && rain.wind>0 && rain.step>0 && rain.tap>0);
  assert.equal(sound('snow').rain,0);
  assert.ok(sound('sleet').rain>0);
  assert.ok(sound('rain','trees').rain<rain.rain);
  assert.ok(sound('rain','wall').wind<rain.wind);
  assert.equal(sound('rain','open',0,35).step,0);
  assert.equal(sound('rain','open',0,35).tap,0);
  const soft=sound('rain','open',2,6,{...prefs,animalTaps:false,quietSteps:true});
  assert.equal(soft.tap,0);
  assert.ok(soft.step<rain.step);
  assert.equal(soft.rain,rain.rain);
});

function mockOutput(){
  const tracks=[];
  const node=extra=>({connect(){},disconnect(){this.detached=true},...extra});
  const gain=()=>({value:1,setValueAtTime(v){this.value=v},cancelScheduledValues(){},linearRampToValueAtTime(v){this.value=v}});
  const ctx={state:'running',currentTime:0,
    createGain(){return node({gain:gain()})},
    createBufferSource(){return node({start(){tracks.push(this)},stop(){this.stopped=true}})},
    createChannelSplitter(){return node()},
    createBuffer(n,length) {
      const rows=Array.from({length:n},()=>new Float32Array(length));
      return {getChannelData(i){return rows[i]}};
    }
  };
  return {context:ctx,tracks};
}
test('消音中は再生を始めず、天気の変更でループを重ねず、休止と対戦で切り離す',()=>{
  const doc=globalThis.document, listener=globalThis.addEventListener;
  globalThis.document=new EventTarget();
  globalThis.addEventListener=()=>{};
  try {
    let sink=mockOutput(),uses=0;
    const state={...prefs,ambientVolume:0};
    const player={x:0,z:0};
    const audio=createWalkAmbience({output(){uses++;return sink},player,head:{rotation:{y:0}},
      wildlife:{list:[]},nearRoad:()=>true,greenAt:()=>false,prefs:state});
    const tick=(s=scene('rain'),walking=true)=>{
      sink.context.currentTime+=.5;
      audio.update(.5,s,'open',walking);
    };
    tick();
    assert.equal(uses,0);
    state.ambientVolume=45; state.sfx=0;
    tick();
    assert.equal(uses,0);
    state.sfx=100;
    tick(); tick(scene('clear')); tick(scene('blizzard'));
    assert.equal(sink.tracks.length,1);
    const loop=sink.tracks[0];
    assert.equal(loop.loop,true);
    for (const i of [0,1]) {
      const data=loop.buffer.getChannelData(i);
      assert.ok(data.every(Number.isFinite));
      assert.ok(data.some(x=>Math.abs(x)>.001));
    }
    player.x+=1;
    tick();
    assert.equal(sink.tracks.length,2);
    player.x+=3;
    tick(scene('rain'),false);
    assert.equal(sink.tracks.length,2);
    player.x+=150;
    tick();
    assert.equal(sink.tracks.length,2);
    state.sfx=0;
    document.dispatchEvent(new Event('reading-settings'));
    assert.ok(loop.stopped && loop.detached);
    state.sfx=100;
    tick();
    assert.equal(sink.tracks.length,3);
    tick({...scene('rain'),match:true});
    assert.ok(sink.tracks[2].stopped);
    tick();
    document.hidden=true;
    document.dispatchEvent(new Event('visibilitychange'));
    assert.ok(sink.tracks[3].stopped);
    tick();
    assert.equal(sink.tracks.length,4);
    document.hidden=false;
    sink.context.state='suspended';
    tick();
    assert.equal(sink.tracks.length,4);
    sink.context.state='running';
    tick();
    const old=sink;
    sink=mockOutput();
    tick();
    assert.equal(sink.tracks.length,1);
    assert.ok(old.tracks.at(-1).stopped);
    state.ambientVolume=0;
    tick();
    assert.ok(sink.tracks[0].stopped);
    audio.stop();
  } finally {
    if (doc===undefined) delete globalThis.document; else globalThis.document=doc;
    if (listener===undefined) delete globalThis.addEventListener; else globalThis.addEventListener=listener;
  }
});
test('天気の追加項目に六言語の表示がある',()=>{
  for (const [word,values] of Object.entries(weatherText)) {
    assert.equal(values.length,6,word);
    assert.ok(values.every(v=>v.trim().length>0),word);
  }
});
