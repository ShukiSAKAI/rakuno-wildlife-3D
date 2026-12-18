# 模様と、定番の衣装のシルエット。既存の配色や柄の向きは、元の着こなしから引き継ぐ。
part("flowers")
part_list=[(-131,1399,27),(98,1343,38),(-36,1260,21),(-142,1138,32),(14,1088,26),
           (126,1146,28),(-31,968,18),(38,1390,13),(136,1017,13)]
for b in [True,False]:
    for i,(x,y,r) in enumerate(part_list):
        bud(x,y,(-1 if not b else 1)*(151 if abs(x)<110 else 144),r,TRIM if i%2 else ART,5,b)
part("stars")
for b in [True,False]:
    for i,(x,y,r) in enumerate(part_list):
        star(x,y,surface(7,b),r,BRASS if i%2 else TRIM,5,b)
part("dots")
for b in [True,False]:
    for x in range(-137,169,77):
        for i in range(6):
            disc(x+(i%2)*31-18,960+i*91,surface(8,b),14,TRIM,1,7,b)
part("heroMark")
for b in [True,False]:
    for size,col,depth in [(111,TRIM,9),(79,BASE,12)]:
        polygon([(0,1219+size),(size,1219),(0,1219-size),(-size,1219)],surface(depth,b),col,1,b)
    star(0,1219,surface(17,b),56,ECRU,4,b)
part("cape")
loft([(639,292,40,.8,181),(649,300,43,1.06,180),(738,275,50,.98,165),(1198,188,39,.95,148),
      (1352,185,45,1,131),(1411,170,40,1,115),(1468,122,38,.91,80)],ART,20,.67,warp=(5,.044))
loft([(1460,160,101,.91),(1478,149,107,1.02),(1494,103,87)],ART,16,.9)
part("holstein")
def cowmark(x,y,sx,sy,back,step):
    p=[]
    for i in range(16):
        a=i*pi/8
        w=1+.22*cos(3*a-step)+.09*cos(5*a+step)
        p.append((x+sx*w*sin(a),y+sy*w*cos(a)))
    polygon(p,surface(9,back),INK,1,back)
for back in [True,False]:
    cowmark(-112,1168,66,107,back,.8)
    cowmark(94,1328,85,73,back,.3)
    cowmark(161,982,53,58,back,1)
    cowmark(-33,937,41,47,back,1.5)
    cowmark(-142,1393,33,37,back,1)
    if back:
        cowmark(14,1114,77,60,True,.7)
part("piedArm")
disc(0,-112,-85,(51,67),INK)
part("farmer")
for back in [True,False]:
    z=157 if back else -157
    disc(0,1154,z,(126,104),TRIM,1.06,20,back)
    for s in [-1,1]:
        polygon([(s*46,1183),(s*103,1248),(s*122,1255),(s*112,1212),(s*83,1174)],z+(-1 if not back else 1),BRASS,1,back)
        disc(s*83,1196,z+(-2 if not back else 2),(39,23),INK,1,10,back)
    sign=1 if back else -1
    disc(0,1158,z+3*sign,(79,73),ECRU,1,16,back)
    disc(-40,1176,z+4*sign,(26,36),INK,1,8,back)
    disc(0,1116,z+6*sign,(68,37),ART,1,14,back)
    for s in [-1,1]:
        disc(s*23,1119,z+7*sign,7,HIDE,1,8,back)
        disc(s*37,1174,z+6*sign,10,INK,1,8,back)
        disc(s*37+3,1177,z+7*sign,4,SNOW,1,7,back)

part("rice")
loft([(840,246,122,.74),(861,280,152,.96),(907,289,168,1.03),
      (1011,259,159),(1368,149,120,1.04),(1452,108,92,.97),(1472,69,76,.94)],ECRU,20,.60)
for b in [-1,1]:
    polygon([(-110,845),(-111,1107),(111,1107),(110,845)],b*171,INK,.94,b==1,5)
    for i in range(8):
        x=83-78*(i%3)+19*(i//3%2)
        tile(x,1149+(i//3)*89,b*(157-i//3*12),13,23,THREAD,.95,5,b==1)
part("root")
loft([(869,185,120,.81),(894,213,142,1.07),(941,212,140,.92),(1118,216,144),
      (1354,229,151,1.07),(1407,213,142,1.02),(1451,169,112,.99),(1469,77,79,.91)],BASE,18,.74)
for b in [-1,1]:
    for s in [-1,1]:
        for j in [0,1]:
            ball((s*(54+j*58),1452-9*j,(106-11*j)*b),(36,67-j*8,18),BAND if j else TRIM,1.02,8,5,-s*(.53+.52*j))
    # 先の細い形は前後のアップリケで見せる。
    disc(0,1182,b*153,174,ECRU,1.06,22,b==1)
    for x in [-1,0,1]:
        ball((x*27,1299,165*b),(15,37,8),BAND if x else TRIM,1.03,7,4,-x*.53)
    polygon([(-61,1248),(-49,1267),(49,1267),(61,1248),(25,1112),(0,1061),(-25,1112)],
            b*169,ART,1,b==1,7)
    for x,y in [(32,1227),(-26,1173),(7,1120)]:
        tile(x,y,b*178,38,9,HIDE,1.36,4,b==1)
part("carrotTip")
loft([(699,214,156,.85),(707,222,163,1.06),(724,227,166,.89),
      (816,229,161,1.04),(923,218,145,1)],BASE,22,.62,caps=False)
wrap([(708,226,167),(722,230,168)],TRIM,22,.62)
part("shell")
for s in [-1,1]:
    ball((s*226,1384,0),(140,104,119),TRIM,1,12,7,-s*.38)
    for j in range(4):
        t=pi*(-.37+.225*j)
        cord([(s*218,1321,-108),(s*(222+67*sin(t)),1331+65*cos(t),-122),(s*(228+136*sin(t)),1374+98*cos(t),-47)],[3,6,5],ECRU,.94)
    polygon([(s*18,988),(s*197,1103),(s*210,1268),(s*81,1369),(0,1264)],surface(13),EDGE,1,False,8)
    ribbon([(s*18,1251),(s*126,1194),(s*172,1137)],9,surface(23),TRIM)
part("weaveCape")
# 腕の外側の布は肩に付けてスリットを開ける。ひじより下には指の通るゆとりを残す。
loft([(893,246,171,.86),(907,243,168,1.07),(1044,238,162,.99),
      (1207,222,153,1),(1382,227,147,1),(1434,196,131,1.04),(1478,106,102,.95)],BASE,20,.70)
for y,w,d,c in [(923,250,173,ART),(980,247,170,TRIM),(1214,227,158,BAND),(1248,229,157,ART)]:
    wrap([(y,w,d),(y+22,w-2,d-1)],c,20,.70)
for s in [-1,1]:
    for i in range(8):
        a=i*2*pi/16
        x,z=s*238*curve(sin(a),.70),s*162*curve(cos(a),.70)
        cord([(x,906,z),(x*1.026,842,z*1.026)],[6,10],TRIM,.92)
    for j in range(-1,2):
        polygon([(j*84,1044),(j*84+38,1102),(j*84,1161),(j*84-38,1102)],s*162,TRIM,1,s==1)
        disc(j*84,1102,s*165,12,ART,1,7,s==1)
part("capeArm")
loft([(-321,120,119,.88),(-305,117,115,1.07),(-217,111,108,1),
      (-71,98,102,1),(-14,95,98,1.06),(41,59,57,.97),(56,30,29,.94)],BASE,12,.78)
for y,w,c in [(-295,123,ART),(-246,117,TRIM),(-182,114,BAND),(-145,112,ART)]:
    wrap([(y,w,w-2),(y+19,w-1,w-3)],c,12,.78)
for j in range(7):
    a=j*2*pi/7
    x,z=119*curve(sin(a),.78),117*curve(cos(a),.78)
    cord([(x,-305,z),(x*1.041,-361,z*1.041)],[5,8],TRIM)
# 袖の縁と長い袂。袖下が手先をふさがないように、飾りは前腕の外側に留める。
part("wideArm")
loft([(-323,63,66,.75),(-298,90,89,.9),(-274,94,94,.95),(-114,93,91,1.03),
      (-33,91,88,1.02),(20,75,71,1),(48,46,45,.99),(58,15,15,.93)],BASE,12,.57)
part("wideElbow")
loft([(-237,78,78,.71),(-229,95,95,1.09),(-214,97,97,.97),(-106,99,98,1.03),
      (-6,94,93,.94),(27,90,88,.96),(57,59,59,.83),(71,29,29,.69)],BASE,12,.54)
part("longPanel")
loft([(-420,20,64,.78),(-413,23,76,1.03),(-391,24,88,1.06),(-338,20,92,1),
      (-89,22,96,.97),(0,19,90,.84),(61,9,71,.81)],BASE,12,.34)
for s in [-1,1]:
    for i in range(3):
        bud(-2,-147-i*97,s*98,17,TRIM,5,s==1)
part("wideBraid")
wrap([(-217,98,98,.98),(-192,101,99,1.09)],TRIM,12,.5)
wrap([(-185,101,99,.93),(-180,101,99)],ART,12,.5)
for s in [-1,1]:
    ribbon([(-41,-161),(40,-161),(40,-79),(-27,-79),(-27,-130),(8,-130),(8,-106)],11,s*103,TRIM,1,s==1)

# 元の三つの衣装の直線模様を、袖と裾を独立して動かせるように裁ち直す。
def spiral(x,y,r,s):
    return [(s*(x+a*r),y+b*r) for (a,b) in [(-1,-1),(1,-1),(1,1),(-1,1),(-1,-.52),(.48,-.52),(.48,.48),(-.52,.48),(-.52,-.04),(0,-.04)]]
def hem_path(path):
    # 模様の線を裾と一緒に曲げる。長い直線一本では脚が開いたときに縫い目が浮く。
    points=[]
    for i,(x,y) in enumerate(path[:-1]):
        dx=path[i+1][0]-x
        dy=path[i+1][1]-y
        steps=int(hypot(dx,dy)/37)+1
        for j in range(steps):
            points.append((x+dx*j/steps,y+dy*j/steps))
    return points+[path[-1]]

for style,line in [("bark",23),("cotton",34),("chain",7)]:
    part(style+"Braid")
    for b in [True,False]:
        lines=[]
        for s in [-1,1]:
            if b:
                lines.append(spiral(95,1225,74,s))
                if style=="cotton":
                    lines.append(spiral(109,1011,57,s))
            elif style=="cotton":
                lines.append(spiral(118,1095,51,s))
        if not b:
            lines += [[(-120,1461),(25,1256),(25,893)],[(116,1461),(25,1256)]]
        if style=="bark":
            for i in range(-6,7):
                ribbon([(i*26,897),(i*26,1164),(i*26,1425)],3,surface(6,b),SHADE,.95,b)
        for path in lines:
            ribbon(path,line,surface(10,b),TRIM,1,b)
            ribbon([(x*(.83 if style=="chain" else 1),y+(19 if style=="chain" else 0)) for x,y in path],6,surface(13,b),ART,1,b)
    part(style+"Border")
    for s in [-1,1]:
        lines=[[(-223,461),(223,461)],spiral(124,593,67,-1),spiral(124,593,67,1)]
        if s==-1:
            lines.append([(25,461),(25,900)])
        for path in lines:
            chain=style=="chain"
            points=hem_path(path)
            ribbon(points,line,164*s,TRIM,1,s==1)
            ribbon([(x*(.86 if chain else 1),y+(17 if chain else 0)) for x,y in points],6,167*s,ART,1,s==1)
    # taper の断面。外側で端が飛び出さないよう、裾幅と奥行きの変化を織り込む。
    edge=active()[0]
    for j,(x,y,z) in enumerate(edge):
        g=((948-y)/553)**1.18
        width=216+47*g
        depth=139+47*.78*g
        shape=max(0,1-(abs(x)/width)**(2/.62))**(.62/2)
        edge[j]=(x,y,copysign(depth*shape+5+abs(z)-164,z))

part("doctor")
# 聴診器。片側のイヤーチップはポケットからのぞき、反対側に銀色の丸いチェストピース。
cord([(74,1222,-170),(89,1294,-168),(84,1397,-167),(87,1442,-149),
      (91,1469,-133),(95,1483,-106),(98,1485,-63),(96,1490,-6),(85,1491,48),
      (54,1490,84),(0,1489,96),(-52,1490,85),(-86,1491,50),(-98,1490,-8),
      (-97,1485,-70),(-95,1483,-106),(-91,1469,-133),(-88,1435,-155),
      (-77,1406,-173),(-49,1358,-176)],10,INK,1.16,7)
ball((75,1223,-176),(37,37,14),INK,.9,10,6)
ball((75,1224,-184),(31,31,15),ECRU,.91,10,6)
disc(75,1224,-201,20,BAND)
for i in [-1,1]:
    cord([(-49,1360,-176),(-51+i*18,1329,-171),(-51+i*34,1334,-170),(-51+i*23,1358,-164)],5,THREAD)
    ball((-51+i*23,1358,-164),9,INK,1,6,4)
part("fieldGlass")
for s in [-1,1]:
    cord([(s*91,1441,-66),(s*106,1398,-131),(s*95,1337,-156),(s*65,1193,-190)],6,HIDE,1.06)
    loft([(1091,39,41,.73),(1099,40,42,.97),(1174,33,37),(1216,32,32,1.03),
          (1224,24,24,1.02),(1258,24,23,.9)],INK,10,.91,(s*41,0,-196))
    wrap([(1105,41,43,.98,-196,s*41),(1116,40,42,1.04,-196,s*41)],BRASS,10,.91)
    wrap([(1211,34,35,1,-196,s*41),(1218,33,34,.98,-196,s*41)],BAND,10,.91)
tile(0,1174,-197,49,55,INK,1.03,5,False,12)
ball((0,1185,-220),(13,22,10),HIDE,.94)
