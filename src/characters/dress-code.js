// 旧形式の55ビットはそのまま使う。衣装が128着を超えるか、新しい部位を使うときだけ90ビットにする。
// 各欄を36進で保存し、他人に送るのは見た目の番号のみ。所持品やポイントは含めない。
const classic=[
  ["outfit",7],["hat",6],["acc",6],["hair",4],["top",5],["pants",5],["shoes",4],
  ["hairC",4],["skin",4],["boots",3],["headlamp",1],["glasses",3],["frame",3],
];
const custom=[
  ["face",3],["outer",3],["bottom",4],["glove",3],["neck",3],
  ["back",4],["carry",4],["pin",5],["stitch",5],
];
export const tailoringFields=[["outfit",8],...classic.slice(1),...custom];
export const blankSlots=Object.freeze(Object.fromEntries(custom.map(([k])=>[k,0])));
const newCode=/^v[0-9a-z]{18}$/;
const classicCode=/^z[0-9a-z]{11}$/;
export function validDress(code){
  if(typeof code!=="string")return false;
  if(/^[0-9a-z]{9,12}$/.test(code))return true;
  return newCode.test(code)&&asNumber(code)<1n<<90n;
}
function asNumber(code){
  let n=0n;
  for(const c of code.slice(1))n=n*36n+BigInt(parseInt(c,36));
  return n;
}
export function readOutfit(code,look,parts){
  if(!code)return false;
  const modern=newCode.test(code);
  if(!modern&&!classicCode.test(code))return false;
  let n=asNumber(code);
  if(modern&&n>=1n<<90n)return false;
  for(const [key,width] of modern?tailoringFields:classic){
    const bits=BigInt(width);
    const i=Number(n&((1n<<bits)-1n));
    if(parts[key]?.[i]&&!parts[key][i].legacy)look[key]=i;
    n>>=bits;
  }
  return true;
}
export function packOutfit(look,large=false){
  const modern=look.outfit>=128||custom.some(([k])=>look[k]>0);
  if(!modern&&!large&&!(look.outfit>=35))return "";
  let n=0n,shift=0n;
  for(const [key,width] of modern?tailoringFields:classic){
    const i=look[key];
    if(Number.isInteger(i)&&i>0&&i<2**width)n|=BigInt(i)<<shift;
    shift+=BigInt(width);
  }
  return (modern?"v":"z")+n.toString(36).padStart(modern?18:11,"0");
}
