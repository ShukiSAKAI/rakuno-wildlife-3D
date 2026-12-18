part("seams")
# 肩の切り替えは身頃と同じ20分割。ひもが布の内外を行き来すると、後ろ姿に黒点が出る。
# 1280〜1360mm の身頃を下からなぞり、中央に織った折り山は同じ色の濃淡で見せる。
previous=None
for rise,offset,light in [(-5,1,.79),(-1,2.3,.83),(2,2.3,1.11),(6,1,1.02)]:
    row=[]
    for i in range(-4,5):
        y=1317+abs(i)**2*1.7+rise
        t=(y-1280)/80
        angle=pi*i/10
        p=((214+5*t+offset)*curve(sin(angle),.57),y,(136-3*t+offset)*curve(cos(angle),.57))
        row.append(pos(p,BASE,light))
    if previous:
        join(previous,row,False)
    previous=row
previous=None
for y,w,d in [(982,1,127),(999,3,128),(1050,5,130),(1140,7,136),(1280,11,138),(1312,13,136)]:
    row=[pos((-w,y,d),BASE,.96),pos((0,y,d+1),BASE,.87),pos((w,y,d),BASE,1.08)]
    if previous:
        join(previous,row,False)
    previous=row

part("workTowel")
# 厩舎の作業着のタオル。首の後ろでは少し細く折り、左右の裾はわずかに長さを変える。
# 胸の縁飾りも途中で切れないよう、織り線を同じ布の断面に含める。
def towel_sections(side):
    drop=18 if side>0 else -14
    return [(side*130,1210+drop+h,-168+shift,43,thickness,0,val)
            for h,shift,thickness,val in [(0,3,7,.79),(4,1,12,.99),(27,0,13,1),(30,0,13,.71),
            (37,0,13,.71),(40,0,13,1),(45,0,13,1),(48,0,13,.81),(51,0,13,1)]]+[
        (side*128,1318,-166,44,14,0,.96),(side*128,1387,-160,44,14,.16,.99),
        (side*127,1446,-135,43,15,.62,1),(side*121,1479,-94,40,16,.9,1),
        (side*118,1490,-47,37,17,1,.99),(side*118,1494,5,35,17,1,.98),
        (side*108,1494,50,34,17,1,.99),(side*78,1491,90,31,17,1,1),
        (side*39,1488,105,30,17,1,1)]
def fold_towel():
    sections=towel_sections(-1)+[(0,1487,109,31,17,1,1)]+towel_sections(1)[::-1]
    points=[Vector(s[:3]) for s in sections]
    prev=None
    for j,center in enumerate(points):
        w,h,k,value=sections[j][3:]
        t=(points[min(j+1,len(points)-1)]-points[max(0,j-1)]).normalized()
        axis=Vector((center.x*.001,k,k-1))
        u=axis.cross(t).normalized()
        v=t.cross(u)
        ring=[]
        for i in range(12):
            angle=pi*i/6
            p=center+u*curve(cos(angle),.54)*w+v*curve(sin(angle),.7)*h
            ring.append(pos(p,SNOW,value))
        if prev is None:
            cap(ring,True)
        else:
            join(prev,ring)
        prev=ring
    cap(prev)
fold_towel()

part("oxford")
# 襟の立ち上がり。前は首元でやや開いている。
loft([(1430,113,97,.81),(1463,101,94),(1498,82,79,1.02),(1501,67,68,.98)],TRIM,16,.88)
for s in [-1,1]:
    polygon([(s*6,1456),(s*65,1490),(s*110,1456),(s*86,1355),(s*13,1410)],
            surface(9,collar=True),TRIM,1.02,False,6)
    ribbon([(s*13,1414),(s*85,1365),(s*99,1414)],3,surface(17),EDGE,.92)
part("crew")
loft([(1445,129,105,.90),(1464,105,92,1.03),(1484,91,84,1.08),
      (1490,76,73,.99),(1490,64,63,.65)],TRIM,20,.84,caps=False)
for b in [False,True]:
    ribbon([(-120,1461),(-90,1438),(-54,1418),(0,1411),(54,1418),(90,1438),(120,1461)],
           23,surface(7,b),TRIM,1,b)
part("turtleneck")
loft([(1438,116,102,.63),(1450,121,106,1.03),(1470,119,105,1.07),(1476,117,103,.88),
      (1481,118,105,.99),(1506,113,99,.96),(1515,106,91,1.1),(1512,67,63,.66)],BASE,20,.88)
part("lapel")
for s in [-1,1]:
    for y,h,x,r in [(1196,1308,6,38),(1308,1388,38,66),(1388,1435,66,83),(1435,1468,83,96)]:
        polygon([(0,y),(s*x,y),(s*r,h),(0,h)],surface(9,collar=True),ECRU,1.04)
    polygon([(s*82,1473),(s*120,1443),(s*145,1427),(s*104,1397),(s*68,1382)],surface(12,collar=True),BASE,1.32,False,4)
    polygon([(s*108,1397),(s*145,1375),(s*72,1250),(-s*11,1131),(s*42,1309),(s*68,1394)],
             surface(10+(s+1)*2),BASE,1.29,False,6)
    ribbon([(s*112,1389),(s*138,1377),(s*60,1247),(s*12,1177)],4,surface(21),SHADE)
part("tie")
polygon([(-32,1437),(32,1437),(20,1389),(30,1254),(2,1190),(-25,1254),(-18,1389)],surface(17),ART,1,False,4)
ribbon([(-21,1387),(19,1387)],4,surface(22),INK)
part("bow")
for s in [-1,1]:
    polygon([(0,1398),(s*72,1444),(s*90,1432),(s*97,1370),(s*78,1350),(s*25,1376)],surface(26),ART,1,False,9)
    ribbon([(s*12,1386),(s*38,1348),(s*40,1289)],[17,34,30],surface(23),ART,.83)
ball((0,1392,-171),(24,25,19),ART,1.16,8,5)

part("sailorNeck")
for s in [-1,1]:
    polygon([(0,1231),(s*210,1423),(s*81,1469),(0,1325)],surface(9),TRIM,1.1,False,6)
    ribbon([(0,1258),(s*87,1337),(s*182,1425)],5,surface(17),BAND,1.08)
    polygon([(0,1220),(s*167,1220),(s*204,1426),(0,1472)],surface(10,True),TRIM,1,True,4)
    ribbon([(0,1239),(s*157,1239),(s*183,1425)],6,surface(19,True),BAND,1,True)

part("scrubV")
polygon([(-81,1468),(0,1345),(81,1468)],surface(5),SKIN,.85)
for s in [-1,1]:
    polygon([(0,1307),(s*127,1457),(s*95,1474),(-s*15,1347)],surface(8+(s+1)*1.3),SHADE,1.28,False,3)
part("knitV")
polygon([(-94,1468),(0,1236),(94,1468)],surface(5),ECRU)
for s in [-1,1]:
    ribbon([(s*102,1466),(s*71,1396),(s*40,1320),(0,1238)],[46,39,38,33],surface(10),TRIM)
    ribbon([(s*120,1456),(s*84,1370),(0,1210)],4,surface(12),EDGE)
part("under")
# 襟元から裾まで一枚のシャツ。丸みの変わり目で分割し、長い三角形が胴にめり込むのを防ぐ。
underY=[875,950,1036,1140,1289,1364,1407,1441,1461]
widths=[127,118,112,106,93,87,81,75,70]
for s in [-1,1]:
    for i,y in enumerate(underY[:-1]):
        x=s*widths[i]
        x1=s*widths[i+1]
        y1=underY[i+1]
        for f in [0,.5]:
            polygon([(x*f,y),(x*(f+.5),y),(x1*(f+.5),y1),(x1*f,y1)],surface(6),TRIM)
    ribbon([(s*w,y) for w,y in zip(widths,underY)],15,surface(11),SHADE)
    ribbon([(s*(w+9),y) for w,y in zip(widths,underY)],5,surface(12),EDGE)
    for y,w in [(968,125),(1105,117),(1241,102)]:
        if s>0:
            disc(s*w,y,surface(15),9,BRASS,1,7)
part("dressBib")
polygon([(-82,1461),(-104,1224),(-65,1132),(0,1111),(65,1132),(104,1224),(82,1461)],surface(7),TRIM,1,False,6)
for u in range(3):
    ball((0,1179+u*67,-150),10,ART,1,8,4)
for s in [-1,1]:
    ribbon([(s*99,1436),(s*116,1232),(s*94,1176),(s*51,1126),(0,1115)],8,surface(14),ECRU)
part("mandarin")
loft([(1444,131,106,.94),(1452,123,99,1.04),(1493,98,85),(1505,90,80,.96)],BASE,16,.9)
ribbon([(-70,1480),(-34,1447),(88,1367),(119,1341),(133,1285),(141,1042),(148,889)],8,surface(8),BRASS)
for i in range(3):
    x=36+44*i;y=1403-i*60
    cord([(x-29,y+9,-143),(x-20,y,-148),(x+23,y,-145),(x+30,y-9,-141)],4,BRASS)
    ball((x,y,-152),9,BRASS,1.06,6,4)
part("kimono")
for s in [-1,1]:
    ribbon([(s*77,1479),(s*104,1456),(s*180,1420)],17,surface(5,True),TRIM,1,True)
# 外に重ねる布を帯まで続け、交点の下に余分な線を出さない。
ribbon([(101,1469),(53,1396),(-12,1304)],46,surface(8),TRIM)
ribbon([(74,1473),(38,1422),(-29,1330)],7,surface(11),ECRU)
ribbon([(-118,1466),(-78,1419),(12,1292),(75,1202),(91,899)],47,surface(13),TRIM)
ribbon([(-90,1466),(-44,1410),(35,1301),(94,1216),(114,899)],7,surface(17),ECRU)
# 短い上着の襟と片結び。ひだのある裾より上で止め、腰の動きと干渉させない。
part("shortCollar")
loft([(1452,107,96,.95),(1479,98,84,1.02),(1494,77,70,.9)],TRIM,20,.85)
for s in [-1,1]:
    ribbon([(s*78,1480),(s*101,1456),(s*138,1437)],17,surface(6,True),TRIM,1,True)
ribbon([(94,1476),(52,1414),(0,1356)],34,surface(9),TRIM)
ribbon([(79,1484),(36,1420),(-11,1363)],8,surface(12),SNOW)
ribbon([(-95,1477),(-65,1427),(-6,1358),(46,1303),(115,1292)],36,surface(14),TRIM)
ribbon([(-78,1487),(-49,1436),(8,1370),(57,1317),(115,1309)],9,surface(16),SNOW)
wrap([(1124,218,151,.90),(1136,221,151,1),(1157,211,145,1.04),(1172,205,135,.98)],TRIM,20,.60)
part("halfKnot")
ribbon([(55,1297),(48,1249),(21,1174),(-6,1145)],(24,38,46,44),surface(24),ART,.82)
ribbon([(57,1296),(73,1251),(70,1203),(81,1161)],(27,45,42,41),surface(26),ART)
ribbon([(53,1295),(14,1315),(-21,1316),(-46,1302),(-46,1287),(-24,1275),(35,1284)],(24,27,36,34,29,16,10),surface(31),ART)
ribbon([(11,1314),(-19,1315),(-43,1303)],5,surface(34),ART,1.31)
tile(50,1295,-172,42,48,ART,1.04,10,False,13)
part("haori")
for s in [-1,1]:
    ribbon([(s*119,1451),(s*128,1305),(s*129,1078),(s*141,862)],40,surface(18),TRIM)
    ribbon([(s*100,1328),(s*109,1150),(s*119,875)],5,surface(20),EDGE)
cord([(-116,1102,-155),(0,1076,-171),(116,1102,-155)],6,ECRU)
for s in [-1,1]:
    ball((s*13,1078,-169),15,SNOW,1,6,4)
part("obi")
loft([(875,213,135,.79),(891,220,146,1.05),(989,211,143,1.0),(1001,207,133,.82)],BAND,20,.54,caps=False)
band(934,218,149,16,ART)
for s in [-1,1]:
    ball((s*69,931,182),(82,88,46),BAND,1.08,8,6,s*.52)
ball((0,930,226),(36,50,38),ART,1,8,6)

part("placket")
ribbon([(0,1445),(0,1346),(0,1241),(0,1111),(0,971),(0,890)],39,surface(15),BASE,1.08)
ribbon([(-21,1414),(-21,1210),(-21,978),(-21,895)],3,surface(17),SHADE)
for y in [953,1058,1164,1270,1375]:
    ball((1,y,front(0,y)-21),(11,11,6),ART,1.23,8,4)
part("cardiganLine")
ribbon([(0,1242),(0,1055),(0,879)],36,surface(7),TRIM)
for y in [945,1073,1198]:
    ball((1,y,front(0,y)-15),(11,11,6),ART,1.07,8,4)
part("zipper")
for s in [-1,1]:
    ribbon([(s*8,1471),(s*8,1312),(s*8,1146),(s*8,1005),(s*8,894)],15,surface(8),SHADE)
ribbon([(0,1472),(0,1310),(0,1120),(0,904)],7,surface(10),TRIM)
tile(0,1341,-151,20,28,BRASS,1,4,False,5)
tile(-5,1313,-162,17,33,HIDE,1,5,False,4)
part("hook")
for y in [1018,1168,1318]:
    for s in [-1,1]:
        tile(s*70,y,-149,42,39,HIDE,1.08,12,False,5)
        cord([(s*55,y+9,-155),(s*12,y,-163),(s*55,y-9,-155)],4,ECRU)
    cord([(-10,y-27,-164),(3,y,-168),(17,y+29,-167)],[6,10,7],BRASS,.91,7)
part("buttons")
for y in [994,1099,1205]:
    for s in [-1,1]:
        ball((s*76,y,-150),(15,15,8),HIDE,1.05,8,5)
        disc(s*76-3,y+3,-158,4,BRASS)
part("belt")
band(899,217,140,53,HIDE)
for s in [-1,1]:
    tile(s*138,926,-131,23,79,BASE,1,4,False,5)
    tile(s*115,926,139,24,83,BASE,1.1,5,True,5)
tile(0,925,-155,81,49,BRASS,1.2,9,False,3)
tile(0,925,-159,62,32,HIDE,1,6)
tile(19,925,-160,40,8,BRASS,1.2,2)
part("hood")
# 帽子の裾を少し外へ返し、引きひもと革の端を左右で違う長さにする。
loft([(1190,22,10,.68,140),(1213,79,40,.85,142),(1299,151,70,1.02,143),
      (1392,189,90,.99,128),(1439,174,100,.86,115),(1497,139,78,.94,103),
      (1501,118,71,1,98)],BASE,16,.84)
wrap([(1412,182,93,.82,130),(1418,189,97,1.04,129),(1449,187,108,1.07,119),
      (1457,173,102,.96,119)],TRIM,16,.84)
cord([(0,1199,158),(0,1247,204),(0,1338,226),(0,1418,228)],3,SHADE,1.05)
loft([(1440,141,103,.79),(1460,152,118,1.0),(1492,132,106,.99),(1500,77,71,.84)],BASE,16,.84)
for s in [-1,1]:
    end=1208+24*s
    ball((s*65,1453,-120),(12,12,10),BRASS,1,6,4)
    cord([(s*65,1453,-125),(s*70,1382,-152),(s*62,1307,-154),(s*76,end,-156)],5,ECRU)
    cord([(s*76,end+5,-156),(s*77,end-19,-158)],7,TRIM)
part("loop")
cord([(-19,1440,100),(-21,1458,128),(-12,1465,148),(12,1465,148),(21,1458,128),(19,1440,100)],7,TRIM)
part("cargo")
for s in [-1,1]:
    path=[(s*36,1169),(s*170,1169),(s*165,1004),(s*66,975),(s*36,986)]
    polygon(path,surface(8),SHADE,1.41,False,6)
    ribbon([(s*46,1125),(s*46,997),(s*71,988),(s*156,1012),(s*160,1121)],3,surface(17),THREAD)
    polygon([(s*30,1176),(s*171,1176),(s*174,1131),(s*108,1107),(s*31,1129)],surface(18),BASE,1.08,False,6)
    ball((s*102,1133,-161),(9,9,5),BRASS,1.08,6,4)
part("breast")
for s in [-1,1]:
    tile(s*106,1267,surface(5),112,107,SHADE,1.35,11,False,5)
    polygon([(s*44,1324),(s*47,1291),(s*105,1274),(s*163,1290),(s*162,1324)],surface(11),BASE,1.16,False,3)
    ball((s*106,1292,-151),(9,9,5),BRASS,1,6,4)
part("pen")
for i in range(2):
    tile(-116+i*27,1300,-144,16,138,ART if i else BAND,1.07,6,False,3)
    tile(-116+i*27,1341,-149,19,17,BRASS)
tile(-110,1241,surface(16),119,99,BASE,1.18,17,False,6)
ribbon([(-160,1273),(-49,1273)],5,surface(23),TRIM)
part("namePlate")
tile(-119,1303,-146,119,68,TRIM,.89,10,False,4)
tile(-119,1297,-151,106,48,ECRU)
disc(-87,1297,-152,17,BAND)
for y in [1306,1291]:
    tile(-135,y,-153,49,6,INK,1.24,2)
tile(-117,1339,-155,26,12,BRASS,1.09,3,False,3)
part("patchPocket")
polygon([(-155,1312),(-152,1204),(-103,1185),(-49,1201),(-48,1312)],surface(6),BASE,.93,False,4)
ribbon([(-154,1296),(-46,1296)],9,surface(11),TRIM)
ribbon([(-147,1272),(-145,1209),(-103,1195),(-59,1207),(-56,1272)],3,surface(13),EDGE)
part("pouch")
for s in [-1,1]:
    polygon([(0,940),(s*151,940),(s*163,1036),(s*99,1127),(0,1127)],surface(8),BASE,1.09,False,6)
    ribbon([(s*146,1019),(s*96,1104)],18,surface(16),SHADE,1.18)
    ribbon([(0,1119),(s*89,1119)],3,surface(16),TRIM)
part("slashes")
for s in [-1,1]:
    ribbon([(s*147,1136),(s*117,1053),(s*81,999)],29,surface(10),SHADE)
    ribbon([(s*138,1137),(s*112,1059),(s*72,997)],16,surface(12),TRIM)
    ball((s*144,1135,-146),9,BRASS,1.06,6,4)

part("bib")
for s in [-1,1]:
    ribbon([(s*91,1283),(s*104,1409),(s*105,1461)],38,surface(6),TRIM)
    cord([(s*105,1455,-113),(s*104,1470,-73),(s*102,1479,-13),(s*104,1473,67),(s*105,1457,111)],15,TRIM,1.03)
    ribbon([(s*105,1457),(s*72,1316),(0,1206),(-s*119,1032)],35,surface(8+s*2,True),TRIM,1,True)
    polygon([(0,1307),(s*132,1307),(s*134,1171),(s*165,1097),(s*183,879),(0,876)],surface(10),BAND,1,False,6)
    ribbon([(0,1292),(s*128,1292)],3,surface(17),THREAD)
    ball((s*99,1283,-155),(10,10,6),BRASS,1.08,8,4)
band(979,210,138,52,BAND)
tile(0,1141,surface(17),182,120,BAND,1.09,17,False,6)
ribbon([(-89,1182),(89,1182)],6,surface(26),TRIM)
part("rubber")
band(862,215,140,200,BAND)
part("stripes")
for y,w,d in [(934,211,134),(1020,206,133),(1105,210,138),(1192,214,140),(1279,222,139),(1366,226,137)]:
    wrap([(y,w,d),(y+31,w,d)],TRIM)
part("armStripe")
for y,w,d in [(-217,76,81),(-130,80,86),(-43,83,87)]:
    wrap([(y,w,d),(y+31,w,d)],TRIM,12,.82)
part("sleeveStripe")
for y,w,d in [(-205,67,70),(-119,71,74),(-32,75,78)]:
    wrap([(y,w,d),(y+31,w,d)],TRIM,12,.86)
part("shoulder")
for back in [False,True]:
    for s in [-1,1]:
        polygon([(0,1288),(s*198,1382),(s*182,1438),(s*110,1466),(0,1467)],surface(5,back),BAND,1,back)
        ribbon([(0,1288),(s*89,1332),(s*193,1382)],13,surface(8,back),TRIM,1,back)
part("reflect")
for y,w,d in [(985,208,133),(1239,221,140)]:
    band(y,w+4,d+5,47,ECRU)
for back in [False,True]:
    for s in [-1,1]:
        ribbon([(s*155,1284),(s*156,1364),(s*117,1458)],47,surface(6,back),ECRU,1.15,back)
part("puff")
for i in range(6):
    y=902+i*88
    d=[135,134,139,144,145,143][i]
    w=[212,211,214,220,225,229][i]
    wrap([(y,w-5,d-5,.91),(y+12,w+2,d+3,1),(y+45,w+7,d+7,1.05),
          (y+72,w+3,d+4,1.06),(y+86,w-5,d-5,.87),(y+88,w-7,d-7,.79)],BASE,16,.54)
part("puffZip")
ribbon([(0,1449),(0,1358),(0,1137),(0,930)],27,surface(23),SHADE)
tile(0,1352,-164,24,55,TRIM,1,7,False,4)
part("sash")
# 一本の帯を腰から胸に沿わせ、肩で折り返して背中につなぐ。縁も帯の面に織り込む。
sash_path=[(-129,961,110,43),(-112,985,139,50),(-89,1021,155,55),
           (-28,1121,159,56),(31,1220,161,55),(88,1316,164,54),(126,1388,155,50),
           (141,1420,136,46),(149,1441,112,41),(151,1456,75,38),(152,1467,39,37)]
prev=None
for x,y,z,r in [(x,y,-z,r) for x,y,z,r in sash_path]+[(152,1472,0,37)]+list(reversed(sash_path)):
    band_row=[]
    for fraction,light in [(-1,.72),(-.92,1.23),(-.84,.92),(0,1.03),(.84,.92),(.92,1.23),(1,.72)]:
        x1=x+fraction*r
        z1=z*(1-.068*(abs(x1)/181)**3-.028*fraction**2)
        y1=y-max(0,1-abs(z/119))*fraction*16
        band_row.append(pos((x1,y1,z1),TRIM,light))
    if prev is not None:
        join(prev,band_row,False,True)
    prev=band_row

# 腰から下。上端を共通の腰位置に置き、座ったときに脚に沿って折れるよう段を追加。
def skirt(flare,hue,hemcolor,n=24,folds=0,high=942,low=312):
    for index,(start,finish,col,scale) in enumerate([(0,.07,hemcolor,1),(.07,1,hue,1)]):
        rows=[]
        for f,light,delta in ([(0,.71,-4),(.012,1.04,2),(.054,1.08,1),(.07,.98,0)] if index==0 else [(.07,.94,0),(.11,1,0),(.28,1,0),(.47,.98,0),(.68,1,0),(.83,1,0),(.92,.97,0),(.98,.92,1),(1,.80,-6)]):
            k=(1-f)**1.18
            w=216+flare*k+delta
            d=139+flare*.78*k+delta
            rows.append((low+f*(high-low),w,d,light))
        loft(rows,col,n,.62,warp=(folds,.026) if folds else None,caps=False)
    # 内側も裾の折り返しまで同じ色。上空からは上の服で隠す。
    loft([(low+58,206+flare,129+flare*.78,.45),(low,212+flare,135+flare*.78,.58)],
         hemcolor,n,.62,warp=(folds,.026) if folds else None,caps=False)
    loft([(high-13,217,139,.97),(high-3,216,139,1),(high,205,129,.85)],hue,20,.57)
part("smock")
skirt(41,BASE,SHADE,20,0,938,555)
part("longcoat")
skirt(61,BASE,SHADE,20,0,938,319)
part("robe")
skirt(39,BASE,BASE,20,0,938,257)
part("dirndl")
skirt(140,BASE,TRIM,32,8,966,298)
part("swift")
skirt(92,BASE,TRIM,36,12,948,526)
part("school")
skirt(78,PANTS,PANTS,36,12,977,205)
part("longSilk")
skirt(110,PANTS,PANTS,32,8,1134,177)
part("chemise")
skirt(72,BASE,EDGE,24,6,939,428)
part("taper")
skirt(47,BASE,TRIM,24,0,948,395)
part("trumpet")
skirt(54,BASE,SHADE,24,6,947,210)
for j in range(3):
    h=203+144*j
    width=389-j*39
    loft([(h,width,width*.75,.83),(h+18,width-9,width*.75-9,1.1),
          (h+29,width-17,width*.75-17,1.04),(h+106,width-83,width*.75-70),(h+185,width-111,width*.75-89,.73)],
          TRIM if j==1 else BASE,32,.8,warp=(8,.054),caps=False)
part("chefCloth")
# 短い腰エプロンと大きなポケット。
for s in [-1,1]:
    polygon([(0,981),(s*140,981),(s*170,596),(s*145,573),(0,570)],-166,BAND,1,False,4)
    ribbon([(0,598),(s*153,599)],7,-171,TRIM)
tile(0,784,-173,219,133,TRIM,.98,13,False,4)
ribbon([(-111,830),(110,830)],5,-179,THREAD)
part("beltSkirt")
band(947,228,152,47,ART)
tile(-135,966,-135,62,33,BRASS,1.03,7,False,6)
part("dressApron")
for s in [-1,1]:
    polygon([(0,960),(s*157,960),(s*207,625),(s*186,582),(0,551)],-223,ECRU,1,False,5)
    ribbon([(0,571),(s*175,600),(s*193,634)],15,-231,SNOW)
part("hemPlacket")
for z,y in [(-148,815),(-158,665),(-169,515),(-183,365)]:
    tile(0,y,z,34,154,BASE,.89,5,False,3)
    ball((0,y,z-5),(14,14,9),ART,1.13,8,4)
part("kilt")
skirt(93,BASE,SHADE,24,0,948,524)
for back in [-1,1]:
    for i in range(-2,3):
        for y in range(548,907,48):
            xn=i*(92-(y-548)*.066)
            yn=y+48
            # 格子は裾の斜面に沿わせて、横から模様だけが浮かないようにする。
            def tartan(x,y):
                k=max(0,(948-y)/424)**1.18
                return pos((x,y,back*((139+72.54*k)*(1-(abs(x)/(216+93*k))**3.226)**.31+5)),BAND)
            ids=[tartan(xn-9,y),tartan(xn+9,y),tartan(xn+9-i*3.17,yn),tartan(xn-9-i*3.17,yn)]
            cap(ids,back<0)
    for y,w,d in [(629,290,195),(769,257,172)]:
        if back==1:
            wrap([(y,w,d),(y+18,w-4,d-3)],TRIM,24,.62)
            wrap([(y+32,w-7,d-5),(y+37,w-8,d-5)],THREAD,24,.62)
