// 「並木の空きコマ」 3拍子。最初の6小節が12秒の映像。後半では高音の返事を減らして会話に譲る。
// 左の弦と右の小さな鍵盤に同じ三音が行き来する。数字はMIDIの音番号、0は休符。
const chords = [
  [50,57,64,66], [45,57,61,64], [47,54,62,66], [43,55,59,62],
  [40,55,59,64], [45,57,62,64], [50,57,62,66], [49,57,61,64],
  [47,54,59,62], [42,54,57,61], [43,55,59,62], [50,57,62,66],
  [40,55,59,62], [45,55,61,64], [50,57,62,66], [45,57,62,64],
];
const melody = [
  [74,0,76,78], [81,0,0,0,76], [78,0,0,74,71], [74,0,0,0,69],
  [67,0,71,74], [76,0,0,0,73], [74], [],
  [66,0,69,71], [73,0,0,0,69], [71,0,0,67], [66,0,0,0,62],
  [64,0,67,71], [69,0,0,0,73], [74], [0,0,69],
];

// 音色ごとに一音だけ計算し、再生速度で音程を変える。余韻は次の周回の頭に重ねる。
function instruments(ctx,seconds) {
  const rate = 24000, count = Math.round(seconds*rate);
  const buffer = ctx.createBuffer(2, count, rate);
  const left = buffer.getChannelData(0), right = buffer.getChannelData(1);
  function timbre(bell) {
    const samples = new Float32Array(rate * 2);
    for (let i = 0; i < samples.length; i++) {
      const t = i / rate, a = 2 * Math.PI * (bell ? 440 : 220) * t;
      const decay = Math.exp(-(bell ? 2.8 : 3.9)*t);
      const tone = bell ? Math.sin(a) + .24*Math.sin(a*2.002) + .14*decay*Math.sin(a*4.16)
        : Math.sin(a) + .43*Math.sin(a*2.001) + .25*decay*Math.sin(a*3.01);
      samples[i] = tone * decay * (1-Math.exp(-160*t)) * Math.min(1, (2-t)*10);
    }
    return samples;
  }
  const string = timbre(false), keys = timbre(true);
  function play(at, pitch, strength, bell = false) {
    const sample = bell ? keys : string;
    const step = 2 ** ((pitch - (bell ? 69 : 57)) / 12);
    const start = Math.round(at*rate), pan = bell ? .76 : 1;
    for (let i = 0; i*step < sample.length-1; i++) {
      const pos = i*step, j = Math.floor(pos);
      const y = strength * (sample[j]+(sample[j+1]-sample[j])*(pos-j));
      const k = (start+i)%count;
      left[k] += y*pan;
      right[k] += y*(1.76-pan);
    }
  }
  return {play,buffer};
}

export function openingScore(ctx) {
  const {play,buffer}=instruments(ctx,chords.length*2);
  chords.forEach(([bass, low, mid, high], bar) => {
    const t = bar*2;
    play(t, bass, .26);
    play(t+.34, low, .12);
    play(t+.67, mid, .16);
    play(t+.705, high, .12);
    if (bar%4 !== 3) play(t+1.34, low, .12);
    if (bar%2 === 0) play(t+1.68, mid, .075);
    melody[bar].forEach((note, i) => {
      if (!note) return;
      play(t+i/3+.032, note, i ? .22 : .27, true);
      play(t+i/3+.370, note, .035, true);
    });
  });
  return buffer;
}

// 「まだ白いページ」 4分の3拍子、四分音符を毎分75拍。
// 最初の三音は並木の出会い。八小節目で鍵盤から弦に渡し、最後に二人で同じ音へ戻る。
const lastPages=[
  [[50,57,62,66],[74,0,76,78,0,69]],
  [[49,57,61,64],[73,0,0,0,76]],
  [[47,54,57,62],[74,0,0,69,71]],
  [[42,54,57,61],[69,0,0,0,66]],
  [[43,55,59,62],[67,0,71,74]],
  [[42,54,57,62],[76,78,0,0,74]],
  [[40,52,59,64],[71,0,69,67,0,64]],
  [[45,52,57,62],[69,0,0,73]],
  [[47,54,59,62],[66,0,69,71,0,73]],
  [[50,54,57,64],[74,0,0,0,69]],
  [[43,50,59,62],[67,0,71,74,0,76]],
  [[45,52,57,61],[76,0,0,0,73]],
  [[43,55,59,62],[74,0,76,78,0,79]],
  [[42,54,57,62],[81,0,0,0,78]],
  [[40,52,55,59],[76,0,74,71]],
  [[45,52,57,61],[69,0,0,73,76]],
  [[43,55,59,62],[74,0,71,67]],
  [[45,52,57,64],[69,0,73,76,0,73]],
  [[50,57,62,66],[74]],
  [[50,57,62,64],[0,0,0,0,69]],
];
export function endingScore(ctx){
  const {play,buffer}=instruments(ctx,lastPages.length*2.4);
  lastPages.forEach(([[bass,low,mid,high],lead],i)=>{
    const time=i*2.4,answer=i>=8&&i<12;
    play(time,bass,.235);
    play(time+.406,low,.12);
    play(time+.80,mid,.14);
    play(time+.843,high,.105);
    if(i!==18){
      play(time+1.59,i%2?mid:low,.11);
      if(i%4!==3)play(time+1.99,high,.078);
    }
    lead.forEach((n,k)=>{
      if(!n)return;
      const at=time+k*.4+.037;
      play(at,n,k ? .207 : .27,!answer);
      play(at+.28,n,.034,true);
      if(i>=12&&i<=18&&!k)play(at+.024,n-12,.104);
    });
    if(answer)play(time+1.62,high+12,.1,true);
    if(i===18)play(time+1.626,66,.10,true);
  });
  return buffer;
}
