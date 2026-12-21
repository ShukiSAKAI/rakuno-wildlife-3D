// 同じしぐさは散歩でも写真でも同じ絵に。顔・手・腕の角度を小さな版画にまとめる。
const poses = {
  wave:  ["M25 45Q17 45 17 55","M39 44Q53 51 54 26","M49 15l2 4m8-5-1 4m5 2-2 2"],
  joy:   ["M25 43Q12 40 9 23","M39 43Q52 40 55 23","M8 9v6m-3-3h6m44-7v6m-3-3h6"],
  point: ["M25 45Q17 45 17 55","M39 45L54 40","M55 40l7-2m-7-9v4"],
  come:  ["M25 44L10 46","M39 45Q57 50 51 34","M60 27q-6-7-11-3m2-5-4 6 7 2"],
  bow:   ["M24 45L28 54","M40 45L36 54","M7 22l3 6m47-6-3 6"],
  angry: ["M25 44Q10 48 19 53","M39 44Q54 48 45 53","M50 7h4V3m3 0v4h4m0 4h-4v4m-3 0v-4h-4"],
  sad:   ["M25 45L18 54","M39 45L45 54","M9 14v5m-5-2v4"],
  wings: ["M25 45L7 35","M39 45L57 35","M4 44l6 1m44 0 6-1"],
  branch:["M25 45L21 54","M39 45L55 24","M52 15l7-9m-4 5q-7-1-4-8 5 3 4 8m0 0q6-2 7 2-5 3-7-2"],
  listen:["M25 45L17 55","M39 45Q53 47 47 30","M55 20q5 4 2 9m1-14q7 5 4 15"],
  lie:   ["M25 45L22 54","M39 45L42 54","M10 20h6l-6 7h6M15 9h8l-8 7h8"],
};
export function poseArt(id) {
  const [left,right,accent]=poses[id]||["M25 45L18 54","M39 45L46 54",""];
  const ink="#244438",skin="#ffc795",cloth="#83b29c",bow=id==="bow",nap=id==="lie",down=id==="sad"||id==="angry";
  const arm=path=>`<path d="${path}" stroke-width="10"/><path d="${path}" stroke="${cloth}" stroke-width="6"/><path d="${path}" pathLength="100" stroke="${skin}" stroke-width="6" stroke-dasharray="0 79 21 1" stroke-dashoffset="1"/>`;
  const turn={branch:-21,listen:12,come:-8,sad:-12}[id]||0;
  const eyes=nap||bow?"M24 27q3 3 6 0m5 0q3 3 6 0":id==="joy"?"M23 29q3-6 6 0m6 0q3-6 6 0":"M26 27v1m12-1v1";
  return `<svg class="pose-print" aria-hidden="true" focusable="false" viewBox="0 0 64 62" stroke="${ink}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" fill="none">
    <path d="${accent}" stroke="${down?'#4b7584':'#b45640'}"/>
    <g transform="${nap?'translate(3 66) rotate(-90 0 0) translate(-9 -2) scale(.95)':''}">
      <path d="M20 57L21 46Q32 35 43 46L44 57Z" fill="${cloth}"/>
      ${arm(left)}${arm(right)}
      <path d="M23 39L37 51L40 46L36 39Z" fill="#ca6542"/>
      <g transform="translate(0 ${bow?11:0}) rotate(${turn} 32 25)">
        <path d="M16 24Q11 7 32 5Q52 4 48 25Z" fill="#674635"/>
        <path d="M17 21Q28 22 35 13Q41 20 47 20V28Q46 40 32 40Q17 40 17 28Z" fill="${skin}"/>
        <path d="${eyes}" stroke-width="2.8"/>
        ${id==='angry'?'<path d="M23 21l5 2m8 0 5-2"/>':''}
        ${id==='sad'?'<path d="M39 31l1 4" stroke="#33789a"/>':''}
        <path d="${down?'M29 34q3-4 6 0':'M29 33q3 3 6 0'}" stroke-width="2"/>
        <path fill="#dfac52" d="M15 17Q18 3 32 3Q47 2 49 16L50 19Q30 16 14 20Z"/>
        <path d="M13 19Q26 15 51 18" stroke-width="3"/>
      </g>
    </g></svg>`;
}
