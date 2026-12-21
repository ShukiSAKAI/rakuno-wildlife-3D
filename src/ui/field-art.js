// 散歩の絵札。動く部分にだけ印を付け、色や押し心地を画面間でそろえる。
const mint='#8baf91',pine='#28594d',ink='#24453e',paper='#fffae7',red='#b95037',gold='#f4c266',sky='#78aabc',blue='#427588';
const path=(d,fill,stroke='none',w=2)=>`<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const dot=(x,y,r,fill)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const rect=(x,y,w,h,r,fill)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
const put=(x,y,k,p)=>`<g transform="translate(${x} ${y}) scale(${k})">${p}</g>`;
const part=(p,c='lift')=>`<g class="gp-${c}">${p}</g>`;
const line=(d,s=ink,w=3)=>path(d,'none',s,w);
const hull=(d,c)=>path(d,c,ink,2.7);
const fir=(x,y,k,c)=>put(x,y,k,line('M0 -36V0',ink,4)+path('M0 -66L-13 -37H-8L-19 -16H-11L-22 -5H22L11 -16H19L8 -37H13Z',c)+path('M0 -66V-5H22L11 -16H19L8 -37H13Z','#112f3333'));
const birch=(x,y,k,c)=>put(x,y,k,path('M0 -89C-23 -89 -32 -18 -1 -19C31 -18 23 -89 0 -89',c)+path('M0 -89C-22 -80 -30 -16 0 -19Z','#265c4730')+line('M0 0V-74M0 -32L12 -45M0 -47L-10 -58M0 -61L6 -67',paper,3.5)+line('M-2 -9h3M0 -18h2M-2 -28h3M0 -39h2M-2 -51h3',ink,1.9));
const bloom=(x,y,k,c)=>put(x,y,k,line('M0 0V-15M0 -2l-5 -5M0 -7l5 -4',pine,2)+path('M-6 -21L-2 -18L0 -23L3 -18L6 -21Q7 -11 0 -11Q-7 -11 -6 -21',c));
const cow=path('M15 8Q3 5 5 23L1 31',ink,ink,2)+path('M8 10Q8 3 19 3H58L63 15L58 27L55 42H50L48 28H21L18 42H13L12 27Q6 21 8 10Z',paper,ink,2)+path('M11 6Q16 14 24 13Q29 23 35 16Q41 9 33 3H18ZM44 3Q43 12 51 13L55 25L57 17L58 4ZM13 21Q25 19 22 28H13Z',ink)+part(path('M53 7L46 1L56 2L58 -2L61 2H70L75 -2L76 3L84 0Q84 7 76 8L74 22L60 22Z',ink)+path('M61 2L66 11L70 2Z',paper)+rect(58,14,18,10,5,'#f0ae86')+dot(62,9,1.6,paper)+dot(71,9,1.6,paper)+dot(63,18,1,ink)+dot(71,18,1,ink),'nod');
const house=path('M-8 3H67V46H-8Z',red)+path('M-10 5L16 -18L42 5V46H-10Z','#d8744e')+path('M16 -18H58L77 6H39Z',ink)+line('M-14 5L16 -19L43 5M-9 6V46H67V6',paper,4)+rect(3,22,26,23,0,red)+line('M3 45V21H29V45L3 21M3 45L29 21',paper,2)+rect(11,4,10,9,0,paper)+rect(49,16,9,9,0,paper);
export const landscape=`<svg aria-hidden="true" viewBox="0 0 720 156" preserveAspectRatio="none" class="gp-meadow">
${dot(562,52,33,'#f4c575')}
${path('M0 66Q72 54 222 102Q331 132 507 81T720 94V156H0Z','#b1c8b2')}
${path('M0 85Q114 62 280 118Q525 140 720 80V156H0Z','#94b386')}
${path('M0 96Q200 92 370 133L721 89V156H0Z','#d6d693')}
${path('M525 99Q345 122 403 139Q438 147 341 156H263Q391 142 371 137Q311 121 525 99Z',paper)}
${fir(136,86,.75,pine)+fir(157,94,.46,mint)+fir(505,103,.54,pine)+put(522,70,.85,house)}
${path('M0 105Q188 108 325 156H0ZM720 97Q494 137 392 156H720Z','#638d70')}
${birch(53,135,1.44,'#55937f')+birch(98,132,1.1,'#93b572')+fir(19,142,1.52,pine)+fir(121,134,.6,pine)}
${birch(637,121,1.22,'#78a882')+fir(673,125,1.67,pine)+fir(715,103,1.03,'#4f8563')}
${put(178,89,.87,cow)}
${path('M0 142Q69 127 175 155H0ZM720 106Q606 142 471 156H720Z',pine)}
${bloom(54,150,.76,paper)+bloom(70,146,.51,gold)+bloom(111,151,.8,gold)+bloom(646,150,.85,paper)+bloom(659,144,.76,gold)+bloom(621,153,.65,gold)}
${part(line('M453 33q7 -2 10 5q2 -7 10 -8M481 22q5 -1 8 4q3 -5 8 -6',pine,2.8),'wing')}</svg>`;
const bird=(c)=>hull('M17 45L4 38L16 54C15 78 61 79 64 52L65 30L52 18Q33 15 29 39Z',c)+path('M26 44Q45 36 51 52Q42 68 26 44',paper)+dot(51,32,3,ink)+path('M64 30L76 36L64 40',gold);
const items={
 book:hull('M26 17H83V82Q83 88 77 88H24Q15 88 15 79V25Q15 17 26 17Z',pine)+rect(20,71,60,13,4,paper)+line('M31 78H77','#c9b788',2)+path('M56 74H67V94L61 90L56 94',red)+part(hull('M25 12H80Q85 12 85 18V68Q85 73 79 73H24Q17 73 15 79V21Q15 12 25 12Z','#458370')+line('M26 15V68','#91b797',3)+line('M34 21H77V63H34Z','#e6cfa1',1.6)+put(34,23,.52,bird('#ecae57')),'cover'),
 map:hull('M7 25L34 15L62 24L89 15L93 77L65 88L35 80L8 88Z','#f6e3b3')+path('M8 28L33 18L35 79L10 85ZM61 26L87 18L91 75L65 85Z','#a8c887')+path('M9 48L35 38L63 50L90 31V41L64 60L35 47L9 56Z',sky)+line('M16 73Q45 46 56 72L79 55',paper,5)+line('M34 18L35 79M62 26L65 85','#415f4545',2)+fir(23,39,.28,pine)+fir(81,73,.3,pine)+part(hull('M61 7C85 7 85 34 61 55C37 34 37 7 61 7Z',red)+dot(61,24,7,paper)),
 quest:hull('M10 39L47 11Q50 9 53 11L90 39V80H10Z','#d78c56')+part(hull('M19 24L76 17L81 62L25 67Z',paper)+line('M31 36L62 32M32 44L52 41',pine,3))+hull('M10 38L51 61L90 38V78Q90 84 84 84H16Q10 84 10 78Z','#efb660')+line('M14 81L48 57Q51 55 55 57L86 81','#ae683e',2)+dot(50,59,12,red)+path('M50 66C32 51 49 49 50 56C54 49 67 52 50 66Z',paper),
 watch:part(line('M35 48L29 37L33 14M65 48L71 37L67 14',ink,9)+line('M34 16H49M51 16H67',ink,7)+rect(27,13,46,19,7,blue)+rect(38,36,24,34,5,pine)+[27,73].map(x=>put(x,0,1,hull('M-7 24H15L20 64H-19Z',pine)+line('M-7 34H15',gold,6)+dot(0,66,21,ink)+dot(0,66,16,sky)+dot(-4,63,10,blue)+part(dot(-7,60,4,paper),'shine'))).join(''),'look'),
 play:hull('M17 20H83V80H17Z',pine)+rect(22,26,56,49,4,paper)+[0,1,2].map(y=>[0,1,2].map(x=>rect(26+17*x,29+15*y,14,12,2,x===y?'#e5905c':'#b1cdb6')).join('')).join('')+part(hull('M72 48L78 60L92 63L82 73L84 87L71 80L59 86L61 72L52 62L66 60Z',gold)+dot(68,68,1.9,ink)+dot(76,68,1.9,ink),'star'),
 friends:put(3,4,.85,bird('#e4a456'))+part(`<g transform="translate(98 23) scale(-.82 .82)">${bird(sky)}</g>`,'pair')+part(path('M60 26C31 6 56 3 60 13C67 -1 87 10 60 26',red),'heart'),
 gear:hull('M34 32V21Q34 11 45 11H55Q66 11 66 21V32Z',pine)+rect(40,17,20,14,4,paper)+hull('M15 50H85V77Q85 83 77 83H23Q15 83 15 77Z',pine)+hull('M21 38Q21 24 36 24H64Q79 24 79 38L78 80Q78 87 71 87H29Q22 87 22 80Z','#cc6542')+rect(29,59,42,22,6,'#f0ac63')+line('M33 65H64',red,2)+part(hull('M19 32Q19 22 31 22H69Q81 22 81 32V40Q81 49 50 51Q19 49 19 40Z','#e88753')+rect(43,40,14,16,3,ink)+rect(46,46,8,5,1,gold),'flap'),
 settings:part(Array.from({length:8},(_,i)=>`<g transform="rotate(${i*45} 50 50)">${rect(42,9,16,24,3,ink)}${rect(44,11,12,18,3,blue)}</g>`).join('')+dot(50,50,34,ink)+dot(50,50,31,blue)+dot(50,50,22,'#95c2c0')+dot(50,50,16,ink)+dot(50,50,13,paper)+path('M46 55L42 40L58 47L55 59Z','#d49544'),'turn')
};
export const illustration=k=>`<svg class="gp-icon" focusable="false" viewBox="0 0 100 100" aria-hidden="true">${Object.hasOwn(items,k)?items[k]:items.info}</svg>`;

// 小さいサイズでも輪郭で区別できるように、持ち物や生き物を描き分ける。
const seed=(x,y,scale)=>put(x,y,scale,hull('M3 9Q1 36 21 39Q45 35 42 6Q27 2 24 14L20 1L13 14Z',red)+line('M21 40V66M21 54Q3 41 1 49Q9 65 21 62M21 53Q31 35 44 41Q39 54 21 56',pine,5));
const eye=(x,y)=>dot(x,y,8,ink)+dot(x-2,y-2,3,paper);
const heart=path('M51 83C35 74 4 52 10 29Q21 5 49 24Q75 4 89 29C97 48 69 73 51 83Z',red,ink,3)+line('M21 37Q21 26 31 25',paper,6);
const camera=hull('M10 32H26L32 19H64L72 32H89V80H10Z','#6b9f98')+rect(17,22,8,8,2,red)+rect(12,39,75,21,1,pine)+dot(50,54,23,paper)+dot(50,54,19,ink)+dot(50,54,13,blue)+dot(46,49,5,paper)+dot(78,38,3,gold);
const compass=dot(50,51,39,ink)+dot(50,51,36,gold)+dot(50,51,29,paper)+line('M50 24v6M50 73v6M23 51h6M71 51h6',ink)+hull('M68 30L59 58L32 74L40 45Z',blue)+path('M68 30L58 58L40 45Z',red)+dot(50,51,4,ink);
const tree=birch(43,94,1,mint)+fir(69,93,.82,pine)+bloom(19,92,.9,red);
const medal=hull('M21 8H43L60 49L40 58Z',red)+hull('M56 8H79L57 56L36 54Z',sky)+dot(50,63,31,ink)+dot(50,63,28,gold)+dot(50,63,22,'#da9140')+path('M50 43L56 56L69 58L59 68L62 82L50 75L38 82L40 68L31 58L45 56Z',paper);
const pencil=hull('M22 63L66 11Q71 5 84 20L40 79L10 87Z',gold)+hull('M61 18L71 7Q78 6 88 18L78 31Z',red)+hull('M22 63L40 79L10 87Z',paper)+path('M17 75L24 83L10 87Z',ink)+line('M34 62L62 29',paper,4);
const bell=hull('M13 73Q26 64 25 42Q25 21 50 19Q75 21 75 42Q75 64 87 73Z',gold)+dot(50,16,7,ink)+line('M37 45Q38 32 45 32',paper,6)+path('M39 78Q49 97 61 78Z',ink)+dot(77,25,12,red)+dot(77,25,6,paper);
const card=hull('M14 18H86V86H14Z',paper)+rect(15,19,70,16,1,sky)+rect(40,11,20,13,3,ink)+dot(35,53,10,red)+path('M20 76Q35 45 50 76Z',pine)+line('M56 49H76M56 59H71M56 70H66',blue,4);
const shirt=hull('M33 11Q50 36 67 11L94 35L80 49L73 45V87H27V45L20 50L6 35Z',pine)+path('M26 38H74V54H26Z',gold)+line('M29 40L36 49L43 40L50 49L57 40L64 49L71 40',pine,4)+line('M34 16Q50 39 66 16',paper);
const film=(c,a)=>`<g transform="rotate(${a} 50 50)">${hull('M14 13H86V86H14Z',paper)}${rect(20,20,60,51,0,c)}${dot(64,33,9,gold)}${path('M20 65L40 36L55 57L68 45L80 62V71H20Z',pine)}</g>`;
const tag=hull('M14 26Q14 15 26 15H75Q86 15 86 27V62Q86 73 75 73H49L27 90V73H26Q14 73 14 62Z',sky)+[33,50,67].map(x=>dot(x,44,5,paper)).join('');
const boots=hull('M12 15H51L46 55Q90 55 88 80L85 85H12Z','#ce7648')+rect(12,75,75,10,3,ink)+rect(10,13,44,13,3,gold)+line('M42 51L58 59M40 61L49 66',paper,5);
const flag=line('M25 12V91',ink,6)+hull('M26 15Q50 4 85 17L66 37L86 56Q54 46 26 56Z',red)+dot(46,33,9,paper);
const leaf=hull('M18 67Q-1 16 88 12Q85 114 18 67',mint)+line('M10 87L66 33M34 64V40M47 53H67',pine,5);
const groupArt={
 songbird:put(4,5,1.1,bird("#b97840"))+line("M23 85H85M70 85L81 76",pine,4),
 photo:film(mint,-11),album:film(mint,-13)+put(6,7,.93,film(sky,7)),camera,heart,talk:tag,chat:tag,card,tree,boot:boots,
 diary:hull('M8 23Q26 10 50 24Q71 10 92 23V80Q67 71 50 85Q30 72 8 80Z',paper)+line('M50 25V82M18 38L40 40M18 48L35 50M18 58L38 60',blue)+put(44,0,.61,pencil),
 season:dot(37,36,23,gold)+put(39,15,1.16,seed(0,0,1))+put(13,45,.68,seed(0,0,1)),
 chart:hull('M12 50H32V84H12Z',mint)+hull('M40 33H60V84H40Z',gold)+hull('M68 13H88V84H68Z',red),
 stamp:hull('M31 24Q29 5 50 6Q71 5 69 24L60 43Q87 41 87 63H13Q13 41 40 43Z','#bd7951')+rect(12,63,76,12,4,ink)+line('M18 85H82',red,6)+dot(50,20,6,paper),
 compare:put(0,13,.62,film(mint,-9))+put(38,24,.62,film(sky,12)),
 family:line('M50 35V55M24 70V54H76V70',pine,5)+dot(50,25,19,mint)+dot(24,74,18,gold)+dot(76,74,18,sky)+put(36,10,.39,bird(red))+put(11,59,.36,bird(pine))+put(62,60,.38,bird(red)),
 medal,flag,compass,shirt,leaf,bell,pencil,
 fly:hull('M10 42Q34 41 47 56L49 40L60 47L55 57Q72 41 93 42Q82 65 60 68L64 79H35L40 68Q23 65 10 42Z',ink)+dot(28,24,14,gold)+path('M47 54L48 39L60 46Z',paper)+path('M55 45L64 48L55 51Z',gold),
 view:hull('M6 51Q48 -2 94 51Q50 102 6 51Z',paper)+dot(50,51,22,mint)+eye(50,51),
 sign:line('M47 10V90',ink,9)+hull('M15 15H75L90 30L75 46H15Z',red)+hull('M85 51H27L11 64L27 78H85Z',gold)+line('M29 31H65M36 64H69',paper,4),
 whistle:hull('M8 34H86V55H68Q59 95 26 74Q6 61 8 34Z',red)+dot(36,54,13,ink)+rect(62,38,25,8,2,paper)+line('M28 26L22 14M43 24L52 11M62 26L74 18',ink,4),
 team:put(1,4,.83,bird(red))+put(36,24,.81,bird(sky)),
 hall:put(16,42,.87,house),bellCard:put(1,1,.98,bell),
 monitor:hull('M8 14H92V72H8Z',sky)+rect(14,21,72,44,2,paper)+dot(64,35,10,gold)+path('M14 61L31 36L56 55L68 50L86 65H14Z',mint)+line('M49 74V85M28 87H72',ink,6),
 pointer:hull('M20 9L86 51L58 56L71 82L54 91L40 63L21 82Z',paper)+path('M27 22L69 47L50 50Z',sky),
 save:hull('M15 11H69L85 27V89H15Z',blue)+rect(29,12,36,25,2,paper)+rect(49,15,10,19,2,ink)+rect(26,51,49,36,2,paper)+line('M34 61H66M34 72H58',red),
 pause:dot(50,50,40,pine)+rect(32,29,13,42,3,paper)+rect(56,29,13,42,3,paper),
 wheel:dot(50,50,39,ink)+dot(50,50,32,'#efb06f')+dot(50,50,22,paper)+line('M50 68V83M19 42L36 49M81 42L64 49',ink,6)+dot(50,50,12,ink),
 glove:hull('M33 46V20Q37 9 44 18V39L48 10Q53 2 59 12V37L64 15Q71 9 74 21L71 44L78 30Q87 26 87 38L79 63Q76 76 63 82H37L14 52Q11 40 23 44Z',gold)+rect(33,76,40,14,3,red)+line('M23 29L14 25M23 17L18 10',ink,4),
 notes:hull('M20 12H78V89H20Z',paper)+rect(20,12,10,76,1,red)+put(34,10,.63,leaf)+line('M40 70H69M40 79H60',blue,2),
 star:put(0,0,1,medal),
 lens:film(mint,0)+line('M58 51L84 79',ink,10)+dot(47,42,22,ink)+dot(47,42,17,sky)+dot(42,37,6,paper),
 clue:dot(50,50,40,gold)+line('M34 36C34 14 72 20 66 39C64 47 50 45 50 59',ink,9)+dot(50,73,5,ink),
 // 赤い点 (50, 74) を中心に、同じ角度で半径 50 と 25 の電波を描く。
 meet:line('M10 44A50 50 0 0 1 90 44',ink,15)+line('M10 44A50 50 0 0 1 90 44',mint,10)
   +line('M30 59A25 25 0 0 1 70 59',blue,13)+dot(50,74,9,red)
};
Object.assign(items, groupArt, {
  buddy: put(6,26,1.05,cow),
  gift: rect(17,34,66,55,6,ink)+rect(20,38,60,48,4,gold)+rect(11,28,78,19,4,ink)+rect(14,31,72,13,2,gold)+
    rect(42,32,16,54,1,red)+hull("M50 29C17 32 17 10 29 10Q44 10 50 29C82 -9 94 35 50 29Z",red),
  export: hull("M10 58H90V86H10Z",mint)+rect(35,66,30,6,3,paper)+
    hull("M41 63V36H24L50 8L76 36H59V63Z",red),
  import: hull("M10 58H90V86H10Z",gold)+rect(35,72,30,6,3,paper)+
    hull("M41 9H59V37H76L50 65L24 37H41Z",blue),
  history: dot(50,50,42,ink)+dot(50,50,39,mint)+dot(50,50,32,paper)+
    line("M50 21V28M79 50H73M50 79V73M21 50H27",pine,4)+line("M50 34V50L64 60",ink,6)+dot(50,50,5,red),
  face: dot(16,56,10,ink)+dot(84,56,10,ink)+dot(50,50,41,ink)+dot(50,53,36,'#f5c99c')+
    hull("M11 48Q5 13 46 7Q88 6 89 46Q65 37 54 20Q42 40 11 48Z","#875833")+
    dot(34,53,4,ink)+dot(66,53,4,ink)+line("M44 68Q50 73 56 68",ink,3)+line("M23 62h6M71 62h6","#d77e60",4),
  hat: hull("M15 67Q19 37 36 24Q46 15 50 12Q85 22 85 68Z",red)+
    line("M23 50l9 -9l9 9l9 -9l9 9l9 -9l9 9",paper,4)+dot(50,14,11,ink)+dot(50,14,8,gold)+
    rect(9,56,82,29,9,ink)+rect(12,59,76,23,6,paper)+line("M22 64v13M36 64v13M50 64v13M64 64v13M78 64v13",mint,3),
  palette: hull("M14 31C38 -6 97 13 91 51C88 77 61 54 59 71C57 91 47 97 26 84Q-2 63 14 31Z",paper)+
    dot(49,30,10,red)+dot(26,49,10,mint)+dot(72,42,10,gold)+dot(37,70,8,blue),

  // 画面内の建物に合わせ、中央館の塔屋、講堂の縦窓、希望の塔の窓の上下を描き分ける。
  avenue:birch(29,93,.93,mint)+birch(66,85,.85,pine)+path("M49 79H60L75 96H34Z",gold),
  central:hull("M13 86V28H32V15H67V28H87V86Z",paper)+rect(19,35,62,45,1,blue)
    +line("M19 48H81M19 63H81M34 35V80M50 35V80M66 35V80",paper,4)+line("M11 86H89",ink,5),
  pond:dot(64,26,14,gold)+fir(30,68,.79,pine)+path("M9 66Q50 49 91 65Q93 81 50 87Q18 87 9 66",sky,ink,3)
    +line("M20 69H42M56 75H75M54 64H65",paper,4),
  assembly:hull("M13 85V37Q37 17 69 37V85Z",red)+hull("M67 85V31L77 9L86 31V85Z",paper)
    +line("M23 47V66M35 41V66M47 41V66M59 47V66",paper,5)+rect(31,71,20,14,1,ink)+line("M11 85H90",ink,4),
  tower:dot(69,28,17,gold)+fir(73,89,.5,pine)+hull("M30 88V8H56V88Z",paper)+rect(35,13,16,30,1,blue)
    +line("M43 14V43M35 23H51M35 33H51",paper,2)+line("M35 54H51M35 63H51M35 72H51M19 88H77",ink,4),
  forest:fir(23,85,.78,mint)+fir(72,89,1,blue)+fir(46,95,1.3,pine),
  field:path("M7 64Q28 37 57 53L92 68Q81 88 50 91Q19 89 7 64",gold,ink,3)
    +line("M24 80L52 58M46 89L68 62M68 86L82 67",pine,4)+bloom(44,54,1.9,red)+bloom(73,60,1.5,blue),
  info: dot(50,50,42,ink)+dot(50,50,37,sky)+dot(50,50,31,paper)+dot(50,32,6,pine)+line("M43 48H50V70M41 70H59",pine,7),
  menu: rect(10,13,35,35,9,ink)+rect(14,17,27,27,6,mint)+rect(53,13,35,35,9,ink)+rect(57,17,27,27,6,gold)+
    rect(10,55,35,35,9,ink)+rect(14,59,27,27,6,sky)+rect(53,55,35,35,9,ink)+rect(57,59,27,27,6,red),
});

// 週に選ぶ分野と、集めた記録の索引に同じ小さな版画を使う。
const butterflyWing=hull("M50 52C9 -7 -4 22 22 55C0 82 40 103 50 60Z",gold)
  +dot(26,39,10,red)+dot(33,69,7,sky)+line("M37 30L41 38",paper,4);
const mirror=art=>art+`<g transform="translate(100 0) scale(-1 1)">${art}</g>`;
const snake=path("M16 72H62Q104 72 64 51Q24 30 59 24", "none",ink,23)
  +line("M16 72H62Q104 72 64 51Q24 30 59 24",mint,17)
  +line("M23 65L31 77M42 65L50 77M62 65L70 76",pine,5)
  +rect(52,12,35,26,13,ink)+rect(54,15,30,20,10,mint)+dot(74,23,4,ink)
  +line("M87 28H96",red,3);
const toadSpot=(x)=>dot(x,35,18,ink)+dot(x,35,15,mint)+dot(x,34,10,paper)+dot(x,34,5,ink);
Object.assign(items,{
  Aves:groupArt.songbird, Plantae:leaf, Mammalia:items.buddy, Other:groupArt.lens,
  Animalia:hull("M24 66Q49 22 76 65C93 96 63 78 50 81C37 78 9 96 24 66Z",gold)
    +dot(17,45,10,ink)+dot(37,24,11,ink)+dot(64,24,11,ink)+dot(84,45,10,ink),
  Insecta:mirror(butterflyWing)+line("M37 23Q50 24 50 64M63 23Q50 24 50 64",ink,3)+rect(45,39,10,38,5,ink),
  Fungi:hull("M41 40H60L66 80Q65 91 50 91Q34 90 34 81Z",paper)
    +hull("M8 53Q8 33 38 14Q51 5 63 14Q92 34 92 53Q56 61 8 53Z",red)
    +dot(30,37,7,paper)+dot(53,24,6,paper)+dot(68,40,8,paper)+line("M43 65L42 79",gold,4),
  Arachnida:mirror(line("M39 44L25 35L18 17M42 48L20 48L7 36M42 58L21 61L12 75M41 64L31 72L28 87",ink,5))
    +dot(50,39,25,ink)+dot(50,39,22,blue)+dot(41,32,6,sky)+dot(57,27,5,sky)
    +dot(50,63,19,ink)+dot(43,63,5,paper)+dot(57,63,5,paper),
  Amphibia:hull("M9 58Q9 30 50 30Q91 30 91 58Q91 83 50 83Q9 83 9 58Z",mint)
    +toadSpot(29)+toadSpot(71)+line("M28 62Q50 80 72 62",ink,4)+line("M19 56h6M75 56h6",red,5),
  Reptilia:snake,
  Mollusca:line("M68 62L63 30M77 62L86 33",ink,4)+dot(63,26,6,ink)+dot(87,29,6,ink)
    +hull("M8 78Q15 80 24 66H57Q60 47 74 47Q97 47 87 74Q78 90 13 85Z",mint)
    +dot(37,51,29,ink)+dot(37,51,26,gold)+line("M20 64Q10 28 41 32C66 34 58 68 39 65C23 62 28 40 42 48",red,5),
  Actinopterygii:hull("M64 50L91 28L86 52L91 74Z",gold)
    +hull("M30 32L50 12L63 35M31 64L47 85L63 64",red)
    +hull("M7 51Q33 8 78 51Q34 93 7 51Z",sky)+dot(24,48,5,ink)
    +line("M37 36Q49 53 37 65",blue,5)+line("M50 52L59 48",paper,5),
});

// 時刻ごとに太陽の位置、月の形と地平線を変える。色がなくても朝と夕方を区別できる。
const horizon=(x,y,tint,light,field,night=false)=>
  dot(50,50,44,ink)+dot(50,50,40,tint)
  +part(night ? path("M53 21A18 18 0 1 0 74 41A23 23 0 0 1 53 21Z",paper)
    +path("M27 25l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z",gold)+dot(37,48,2,paper)+dot(73,31,2,paper)
    :dot(x,y,15,light)+line(`M${x-18} ${y}h-4M${x} ${Math.max(14,y-20)}v3M${x+18} ${y}h4`,paper,3))
  +path("M11 56Q33 52 50 60T89 55C84 101 20 101 11 56Z",field)
  +path("M13 66Q43 59 71 73L77 78Q39 106 13 66Z",night?"#234654":pine)
  +line("M24 71V43M16 61L24 44L32 61Z",ink,4);
Object.assign(items,{
  hour_morning:horizon(38,49,"#f5cf9c",red,"#92b599"),
  hour_fixed:horizon(52,31,"#96ccdb","#ffe176","#91b47c"),
  hour_evening:horizon(66,52,"#da8665","#ffe6a0","#467768"),
  hour_night:horizon(0,0,"#365874",paper,"#447b82",true)
});

// ビンゴのマス。月の上旬・中旬・下旬は同じ暦の違う段に印を置く。
const monthPage=row=>rect(12,12,76,79,13,ink)+rect(16,18,68,69,10,paper)
  +rect(16,16,68,16,6,mint)+line("M30 9V21M70 9V21",ink,6)
  +[0,1,2].map(y=>y===row?rect(22,y*16+37,56,12,5,red)+line(`M39 ${43+y*16}h22`,paper,4):
    [28,43,58,73].map(x=>dot(x,43+y*16,3.7,mint)).join("")).join("");
const spokes=(count,art)=>Array.from({length:count},(_,n)=>`<g transform="rotate(${360*n/count} 50 50)">${art}</g>`).join("");
Object.assign(items,{
  bloom:spokes(5,hull("M50 47C-2 12 50 -1 50 18C50 -1 102 12 50 47Z","#f6c0a2"))+dot(50,50,17,ink)+dot(50,50,13,gold),
  summer:spokes(8,line("M50 9V16",red,6))+dot(50,50,27,ink)+dot(50,50,23,gold)+line("M34 46Q36 38 45 35",paper,4),
  autumn:hull("M46 74L17 76L22 65L6 48L27 45L21 21L39 32L50 6L61 32L80 21L74 46L94 48L79 65L83 76L54 74Z","#d8784e")
    +line("M50 91V30M30 52L50 70L69 52",ink,4),
  winter:dot(50,50,44,blue)+spokes(6,line("M50 15V50M40 22L50 31L60 22",paper,4))+dot(50,50,7,paper),
  early:monthPage(0),mid:monthPage(1),late:monthPage(2),
});

// 練習帳の挿絵。試合中は押すボタンの形を覚えられるよう、従来の操作記号を残す。
const boot=hull("M25 16L58 16L55 49Q63 57 79 61Q94 64 91 81H14Q12 70 20 53Z",red)
  +path("M25 20H54L52 31H23Z",gold)+path("M17 65Q34 65 37 78H15Z",pine)
  +line("M43 38L55 40M42 48L54 50M49 58L59 56",paper,4)
  +hull("M13 77H92V85L84 88H19L13 86Z",paper)+line("M25 88H40M56 88H77",ink,5);
const printedEagle=shoulder=>hull("M13 83Q9 48 24 25Q42 0 73 22L81 48Q68 56 68 77L55 90Z",shoulder?"#544536":"#997553")
  +path(shoulder?"M15 63Q28 42 48 57Q40 61 38 76L28 69L22 79Z":"M18 46Q23 5 63 20L75 25L74 46L58 55L52 48L43 58L39 47L22 53Z",shoulder?paper:"#e4cfaa")
  +hull(shoulder?"M65 27Q104 27 90 62L83 49L59 52L56 40Z":"M68 30Q98 30 92 52L85 46L64 47Z",gold)
  +line("M68 43L80 41L87 45",ink,2.8)+dot(48,33,8,gold)+dot(49,33,5,ink)+dot(50,31,2,paper);
Object.assign(items,{
  dash:line("M5 34H20M4 47H16M8 58H13",blue,5)+part(put(7,3,.91,boot)),
  leap:line("M16 87H85M29 54V84M72 43V84",ink,5)+rect(18,54,22,28,3,sky)+rect(60,42,24,40,3,red)
    +line("M14 45Q44 0 78 29L63 30M78 29L75 14",pine,6)+dot(25,24,8,gold),
  sail:hull("M6 40L87 16L74 80L45 63L33 79L28 52Z",paper)+hull("M28 52L87 16L37 57L33 79Z",sky)
    +path("M59 44L78 29L72 65Z",red)+line("M6 76L16 68M12 88L21 80",blue,4),
  dive:line("M14 84H88M15 72H34M69 72H84",blue,5)+hull("M22 15L33 8L66 34L78 22L86 64L43 62L54 51Z",red)
    +line("M13 27L29 41M11 43L20 52",pine,5),
  stopwatch:rect(39,5,22,16,4,ink)+line("M69 29L80 17M75 12L85 22",ink,7)
    +dot(48,55,40,ink)+dot(48,55,37,gold)+dot(48,55,31,paper)
    +line("M48 29V34M48 76V81M22 55H27M69 55H74",pine,4)
    +part(line("M48 38V55L64 43",ink,5)+dot(48,55,6,red),"turn"),
  steller:printedEagle(true),whiteTail:printedEagle(false),
  gather:put(0,3,.72,items.Aves)+put(43,6,.57,items.Plantae)+put(20,32,.72,items.Insecta),
});

export const pinArt=`<svg class="pin-mark" viewBox="0 0 32 32" aria-hidden="true"><g transform="rotate(31 16 16)" stroke="#24473c" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
 <path d="M16 18V29"/><path d="M10 7H22L21 14Q26 15 26 20H6Q6 15 11 14Z" fill="#db744d"/><rect x="8" y="3" width="16" height="6" rx="3" fill="#f8bf63"/><path d="M13 11L12 15" stroke="#ffe7c5" stroke-width="2.2"/>
 </g></svg>`;
