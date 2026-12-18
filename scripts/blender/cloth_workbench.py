# 散歩、調査、実習、記念の日。肩口のテープや布の切り替えは身頃の曲線に沿わせる。
part("plaid")
for b in [True,False]:
    for y in range(941,1430,93):
        for points in [[(-167,y),(0,y),(167,y)]]:
            ribbon(points,22,surface(7,b),BAND,.91,b)
            ribbon([(x,h+23) for x,h in points],4,surface(8,b),TRIM,.93,b)
    for x in [-143,-52,52,143]:
        ribbon([(x,881),(x,1011),(x,1287),(x,1418)],21,surface(10,b),BAND,1.05,b)
        ribbon([(x+23,881),(x+23,1033),(x+23,1287),(x+23,1418)],4,surface(11,b),ECRU,1,b)
part("yarn")
for b in [True,False]:
    for s in [-1,1]:
        for i in range(2):
            x=s*(55+78*i)
            for j in range(5):
                y=j*85+969
                for k in [-1,1]:
                    path=[(x,y-34),(x+22*k,y-18),(x+22*k,y+11),(x,y+32),(x-12*k,y+38)]
                    ribbon(path,15,surface(8+k,b),EDGE if i else TRIM,.99,b)
part("college")
for s in [-1,1]:
    ribbon([(0,1339),(s*103,1372),(s*188,1417)],27,surface(10),TRIM)
    ribbon([(0,1310),(s*103,1348),(s*188,1392)],6,surface(10),ART)
band(875,219,137,54,BAND)
band(898,222,139,12,TRIM)
part("ell")
for b in [True,False]:
    polygon([(-180,1087),(-57,1177),(51,1113),(182,1198),(182,998),(0,907),(-181,992)],
            surface(13,b),BAND,1,b)
    ribbon([(-181,1088),(-57,1177),(51,1113),(183,1197)],26,surface(16,b),TRIM,1,b)
part("raglan")
for b in [True,False]:
    for s in [-1,1]:
        polygon([(s*90,1456),(s*173,1429),(s*206,1402),(s*179,1167)],surface(9,b),BAND,1,b,5)
        ribbon([(s*87,1456),(s*149,1302),(s*180,1174)],10,surface(16,b),TRIM,1,b)
part("cuffKnit")
loft([(-256,64,67,.84),(-250,68,69,1),(-203,69,70,1.06),(-199,64,65,.88)],BAND,12,.87,caps=False)
wrap([(-227,69,70),(-214,70,71)],TRIM,12,.87)
part("coatTop")
for b in [True,False]:
    for s in [-1,1]:
        polygon([(s*3,1219),(s*172,1254),(s*209,1414),(s*105,1463),(s*4,1464)],
                surface(7,b),BASE,1.1,b,6)
        ribbon([(0,1217),(s*103,1227),(s*173,1251)],7,surface(15,b),TRIM,.9,b)
        tile(s*142,1287,surface(17,b),17,17,BRASS,1,7,b,3)
part("halfZip")
ribbon([(0,1482),(0,1321),(0,1159)],52,surface(11),BAND)
ribbon([(0,1443),(0,1331),(0,1177)],10,surface(14),TRIM)
tile(0,1325,-157,29,86,HIDE,1.07,6,False,4)
ball((0,1361,-161),9,BRASS)
part("toolRoll")
band(899,217,145,78,HIDE)
for i in range(4):
    x=-116+i*73
    tile(x,983,149,58,128,TRIM,.96,10,True,9)
    tile(x,1009,162,62,55,BAND,1.03,6,True,5)
    ball((x,989,166),9,BRASS,1.07,6,4)
tile(0,932,-154,72,43,BRASS,.99,7,False,7)
part("toolLoop")
for i in [-1,0,1]:
    x=i*35+89
    y=1171+i*26
    tile(x,y,-150,16,232,TRIM if i else ART,1,5,False,5)
    tile(x,y+88,-158,19,28,ECRU,1.04,4)
tile(99,1081,-160,127,141,BASE,1.15,15,False,11)
ribbon([(42,1129),(148,1129)],6,-173,BRASS)
part("document")
# 地図の折り目と測量ルート。学内の実際の位置を表すものではない。
for i in range(3):
    x=25+i*42
    tile(x,1312,-150,43,118,ECRU,.84 if i==1 else 1,3,False,2)
    tile(x,1292,-154,31,17,BAND,1.06,2)
ribbon([(12,1350),(30,1314),(99,1337),(129,1311)],6,-159,ART)
polygon([(7,1288),(124,1278),(129,1166),(17,1166)],-164,TRIM,.99,False,6)
tile(20,1257,-172,11,34,HIDE,1.05,5)
part("kitTape")
for s in [-1,1]:
    cord([(s*57,1446,-110),(s*131,1382,-145),(s*170,1321,-117),(s*182,1201,-117),
          (s*167,1124,-132),(s*91,1017,-147)],21,TRIM,1.07,6)
    ball((s*95,1017,-150),(30,22,21),BAND,1.1,8,5)
    tile(s*99,1023,-173,32,11,BRASS)
part("pouchBag")
for b in [True,False]:
    ribbon([(-160,1398),(-93,1234),(0,1117),(168,942)],40,surface(21,b),HIDE,1,b)
loft([(878,130,54,.83,-153,48),(891,146,58,1,-155,48),(1033,146,54,1.02,-154,48),
      (1043,124,44,.97,-153,48)],BAND,14,.54)
tile(62,1011,-213,212,87,TRIM,1,12,False,7)
tile(53,962,-222,34,67,HIDE,1,3,False,5)
ball((53,962,-230),10,BRASS,1.07,6,4)
part("staves")
for i in range(3):
    cord([(-127+i*27,1198,163),(-142+i*26,1521,168)],10,THREAD,1,6)
    cord([(-142+i*26,1507,168),(-142+i*26,1554,168)],10,ART if i%2 else TRIM,1,6)
tile(-99,1166,180,139,285,HIDE,1.04,14,True,7)
tile(-99,1286,189,145,29,BAND,1,7,True,6)
part("techPockets")
for s in [-1,1]:
    tile(s*113,1137,surface(8),132,249,BAND,1.04,15,False,5)
    ribbon([(s*83,1034),(s*94,1156),(s*134,1246)],11,surface(19),TRIM,1.08)
    ball((s*131,1234,-156),(9,11,8),BRASS,1,6,4)
part("frill")
for s in [-1,1]:
    for i in range(6):
        tile(s*(102-i*12),1408-43*i,-148,65,61,ECRU,.94+.056*(i%2),20,False,6)
        ball((s*(84-i*12),1415-43*i,-157),11,SNOW,1,7,5)
part("sling")
for s in [-1,1]:
    ribbon([(s*144,1421),(s*119,1313),(s*135,917)],43,surface(11),BAND)
    tile(s*127,1373,-151,45,35,BRASS,1.07,5,False,3)
    tile(s*128,1374,-158,32,25,HIDE)
    ribbon([(s*141,1424),(0,1190),(-s*125,924)],47,surface(10+2*s,True),BAND,1,True)
part("festoon")
for s in [-1,1]:
    # 肩章から下げた飾りひも
    cord([(s*114,1470,-68),(s*142,1459,-81),(s*193,1423,-90)],15,BRASS,1,7)
    cord([(s*175,1415,-107),(s*122,1317,-151),(s*64,1281,-156),(0,1272,-159)],5,THREAD)
    cord([(s*157,1406,-125),(s*114,1344,-153),(s*34,1318,-157),(0,1318,-160)],4,BRASS)
    ball((s*167,1419,-116),14,BRASS,1.04,7,6)
part("tails")
# 背割れのある短い礼服。片身ずつ折って縫い合わせる。
for s in [-1,1]:
    loft([(695,21,13,.75,153,s*119),(729,85,24,.95,140,s*115),
          (905,104,31,1,126,s*99),(982,94,24,.97,121,s*90)],BASE,10,.72)
    ribbon([(s*12,935),(s*62,758),(s*115,701)],8,166,TRIM,1,True)
part("breton")
for j in range(4):
    w=226-j*5
    y=1345-j*61
    band(y,w,142-j,23,TRIM)
part("bibRoll")
for s in [-1,1]:
    disc(s*71,1157,-170,28,TRIM,1.03)
    disc(s*71,1157,-173,15,BAND)
    tile(s*71,1115,-175,27,62,BAND,.99,4,False,5)
part("cowl")
# たるむ襟の前側と、肩に乗る後ろ側。上着の一番上の留め具を隠さない高さで折り返す。
prev=None
for y,w,d,drop,shade in [
        (1403,146,102,28,.68),(1408,203,167,45,.73),(1418,206,177,55,.91),
        (1428,207,176,52,1.11),(1444,192,159,39,.90),(1449,198,169,32,.95),
        (1460,192,168,30,1.09),(1475,165,142,13,.94),(1486,158,139,9,1.07),
        (1506,140,119,0,.97),(1501,96,84,0,.75)]:
    ring=[]
    for i in range(24):
        a=i*2*pi/24
        fall=max(0,-cos(a))**2
        fold=drop*(fall+.17*sin(a)*cos(a))
        ring.append(pos((w*curve(sin(a),.80),y-fold,d*curve(cos(a),.80)),BASE,shade))
    if prev is not None:
        join(prev,ring)
    prev=ring
cap(prev)
part("winter")
for b in [True,False]:
    for i in range(-2,3):
        x=i*65
        for y in [1034,1257]:
            for s in [-1,1]:
                ribbon([(x-32,y+s*42),(x,y+s*97),(x+32,y+s*42)],14,surface(8,b),TRIM,.99,b)
            star(x,y,(-1 if not b else 1)*(147 if abs(x)<105 else 140),35,ECRU,6,b)
part("market")
band(925,213,138,99,TRIM)
for i in [-1,0,1]:
    ball((107*i,1130,-159),(43,51,33),ART if i!=0 else BAND,1.02,9,6)
    cord([(107*i,1171,-159),(107*i+19,1207,-166)],6,HIDE)
    ball((107*i-13,1189,-164),(24,9,11),BAND,1.1,7,4,-.42)
part("waterline")
for b in [True,False]:
    for i in range(4):
        y=938+i*56
        path=[(j*28,y+12*sin(j*1.16)) for j in range(-6,7)]
        ribbon(path,18,surface(14,b),TRIM if i%2 else BAND,1,b)
part("mountains")
for b in [True,False]:
    for i in range(3):
        x=-79+i*83
        y=1191+(i%2)*63
        polygon([(x-95,1022),(x,y+88),(x+95,1022)],surface(10+i*3,b),TRIM if i==1 else BAND,1,b)
        polygon([(x-31,y+9),(x,y+88),(x+29,y+9),(x+12,y+18),(x-8,y-7)],surface(17,b),SNOW,1,b)
    disc(-101,1331,surface(12,b),38,ART,1.07,16,b)
part("wheat")
for b in [True,False]:
    for s in [-1,1]:
        path=[(s*16,997),(s*113,1080),(s*150,1223),(s*124,1352)]
        ribbon(path,7,surface(12,b),BRASS,1.05,b)
        for i in range(5):
            x=(115+24*cos(.95*i-1.8))
            y=1090+i*46
            for j in [-1,1]:
                polygon([(x*s,y),(s*(x+j*33),y+17),(s*(x+j*39),y+56),(s*(x+j*10),y+39)],
                         surface(15,b),THREAD if j>0 else BRASS,1,b,3)
part("graduation")
for s in [-1,1]:
    ribbon([(s*126,1435),(s*109,1281),(s*114,995),(s*131,875)],64,surface(20),BAND)
    for y in [908,936]:
        tile(s*124,y,-169,62,12,BRASS)
    star(s*120,1028,-162,22,BRASS,4)
    ribbon([(s*155,1422),(s*147,1284),(s*152,999),(s*160,876)],6,surface(21),BRASS)
part("waistband")
band(962,226,149,33,TRIM)
band(989,218,144,15,BAND)

part("calendar")
# 春の花、夏の日差し、秋の実、冬の結晶を背中にも。細い糸から形を起こす。
for b in [False,True]:
    s=1 if b else -1
    for x in [-95,95]:
        for y in [1072,1283]:
            for j in range(12):
                a=j*pi/6
                disc(x+74*cos(a),y+74*sin(a),surface(9,b),5,TRIM if x<0 else BRASS,1.02,5,b)
    bud(-95,1283,151*s,51,ART,5,b)
    disc(-95,1283,154*s,14,BRASS,1,10,b)
    for j in range(8):
        a=j*pi/4
        ribbon([(95+38*cos(a),1283+38*sin(a)),(95+59*cos(a),1283+59*sin(a))],10,s*149,BRASS,1,b)
    disc(95,1283,s*149,34,BRASS,1,16,b)
    for i in [1,-1]:
        polygon([(-95,1099),(-95+i*27,1126),(-95+i*46,1126),(-95+i*40,1104),(-95,1095)],149*s,TRIM,1,b)
        disc(-95+i*18,1057,s*150,25,ART,.94+i*.1,11,b)
    for j in range(6):
        a=j*pi/3
        v=(95+32*cos(a),1072+32*sin(a))
        ribbon([(95,1072),v,(95+59*cos(a),1072+59*sin(a))],8,150*s,BAND,1,b)
        for d in [-.9,.9]:
            ribbon([v,(v[0]+22*cos(a+d),v[1]+22*sin(a+d))],8,150*s,BAND,1,b)
    disc(95,1072,s*153,9,BRASS,1,8,b)
