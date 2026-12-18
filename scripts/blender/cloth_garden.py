# 学内の写真を眺めた帰りに、図鑑から一つの色や模様を借りて着られる普段着。
# 生き物の体の模型ではなく、上着の配色や編み込み、裾のししゅう。
def scallops(y,w,d,r,col,n=12):
    for j in range(n):
        a=2*pi*j/n
        ball((w*curve(sin(a)),y+5*cos(4*a),d*curve(cos(a))),(r*1.34,r,r),col,.99+.08*cos(3*a),7,5)
def wingRow(x,y,dx,dy,m,rx,ry,col,back=False):
    for i in range(m):
        u=x+dx*i
        v=y+dy*i
        polygon([(u-rx,v),(u-rx*.8,v-ry*.60),(u,v-ry),(u+rx*.83,v-ry*.6),
                 (u+rx,v),(u,v+.32*ry)],surface(8+3*i,back),col,.91+.064*i,back,2)

part("snowCoat")
loft([(858,199,135,.82),(879,227,146,.98),(972,229,148,1.05),(1051,224,149,1.11),
      (1261,239,157,1.07),(1363,237,157,1.06),(1407,223,146,1.04),(1483,107,96,.99)],BASE,24,.74,warp=(8,.018))
scallops(1434,158,110,55,ECRU,11)
scallops(876,189,121,32,TRIM,16)
for s in [-1,1]:
    ball((s*82,1246,-151),(17,17,12),INK,1.07,10,5)
    disc(s*82-4,1251,-165,4,SNOW)
    tile(s*154,1043,-143,25,79,BAND,1,7,False,4)
polygon([(-20,1223),(22,1223),(0,1201)],-168,INK,1,False,3)
for s in [-1,1]:
    for j in range(3):
        x=s*(121-22*j)
        ball((x,1123+39*j,141),(53,114,26),INK if j==0 else BAND if j==1 else SNOW,1,8,6,s*.38)

part("snowWing")
loft([(-260,74,83,.9),(-156,91,90,1.02),(-46,94,95,1),
      (17,87,89,1.08),(49,63,62,1.07),(63,21,26,.91)],BASE,14,.82)
for i in range(3):
    ball((73,-134+i*19,(i-1)*42),(28,106,27),INK if i==2 else BAND if i==1 else ECRU,1,8,5,-.08)
part("snowBand")
loft([(-266,69,71,.89),(-254,77,79,1.08),(-194,78,81,.98),(-187,66,69,.84)],TRIM,12,.84,caps=False)

part("kingfish")
for s in [-1,1]:
    polygon([(0,880),(s*182,902),(s*164,1135),(s*87,1292),(0,1341)],surface(7),ART,1.07,False,4)
    polygon([(0,1276),(s*91,1397),(s*180,1435),(s*128,1454),(0,1448)],surface(10),SNOW,1.04)
    polygon([(0,888),(s*55,937),(s*84,1334),(s*45,1464),(0,1465)],surface(8,True),TRIM,1.07,True,5)
    wingRow(s*167,1338,-s*27,-55,4,23,74,BAND,True)
    for j in range(5):
        x=s*(64+23*(j%2))
        disc(x,1192+j*38,surface(16,True),8,ECRU,1.05,6,True)
part("pipings")
for x in [-1,1]:
    cord([(x*28,-249,-75),(x*28,-135,-83),(x*28,-6,-82)],5,TRIM)
    cord([(x*29,-249,75),(x*29,-127,83),(x*29,-10,82)],5,TRIM)

part("winterTit")
for s in [-1,1]:
    polygon([(s*196,1318),(s*81,1389),(s*30,1357),(s*63,1265),(s*148,1252)],
            surface(9),ECRU,1.09,False,4)
    ribbon([(s*173,1364),(s*96,1434),(s*32,1458),(0,1421)],42,surface(12),INK)
    wingRow(s*149,1232,-s*23,-45,4,29,69,BAND,True)
ribbon([(0,1476),(0,1379),(0,1112),(0,959),(0,880)],[116,54,62,94,111],surface(9),INK)
part("finchSash")
for b in [True,False]:
    for s in [-1,1]:
        ribbon([(s*167,1298),(s*109,1209),(0,1126)],[57,98,87],surface(8,b),TRIM,1,b)
        ribbon([(s*173,1213),(s*81,1123),(0,1076)],16,surface(10,b),INK,1,b)
        ribbon([(s*181,1316),(s*142,1267),(s*72,1211)],8,surface(11,b),ECRU,1,b)
part("owl")
for s in [-1,1]:
    polygon([(0,1237),(s*96,1324),(s*154,1316),(s*171,1388),
             (s*69,1433),(0,1374)],surface(5),BAND,1,False,4)
    disc(s*76,1297,-146,69,ECRU,1,18)
    disc(s*76,1292,-149,37,BRASS)
    disc(s*76,1292,-152,26,INK)
    disc(s*68,1301,-154,8,SNOW)
    wingRow(161*s,1195,-37*s,-19,4,25,69,TRIM)
    wingRow(155*s,1120,-36*s,-18,4,24,61,BAND)
    wingRow(142*s,1048,-31*s,-19,4,20,51,ECRU)
    wingRow(155*s,1310,-34*s,-32,5,25,59,TRIM,True)
polygon([(-19,1288),(19,1288),(0,1230)],-158,BRASS)
part("lark")
for b in [True,False]:
    for i in range(-4,5):
        for j in range(4):
            x=i*39
            y=1352+7*abs(i)-j*67
            polygon([(x-9,y),(x+12,y+10),(x,y-43+12*j)],surface(8,b),HIDE if j%2 else TRIM,.97,b)
part("fox")
for s in [-1,1]:
    polygon([(0,1012),(s*83,1161),(s*187,1228),(s*165,1099),(0,927)],surface(7),ECRU,1.08,False,3)
    polygon([(s*76,1337),(s*178,1439),(s*175,1295)],surface(9),HIDE,1.03)
    polygon([(s*116,1333),(s*162,1401),(s*158,1329)],surface(14),ECRU)
    disc(s*85,1221,-149,(12,19),INK)
    ribbon([(s*172,1127),(s*158,1089),(s*105,1049)],11,-158,ART)
disc(0,1020,-150,(31,22),INK)
part("brush")
# ポケットのしっぽ。後ろ姿のアクセント。腰の範囲に収める。
cord([(112,944,139),(77,900,176),(14,881,210),(-56,901,214),
      (-117,970,218),(-134,1057,185)],[38,52,64,76,83,79],BASE,1.03,10)
cord([(-131,1034,190),(-139,1071,179),(-121,1131,161),(-74,1173,159)],[76,77,48,9],ECRU,1.07,10)
part("squirrel")
for b in [True,False]:
    polygon([(-129,918),(-146,1016),(-126,1190),(-84,1272),(0,1313),(84,1272),
             (126,1190),(146,1016),(129,918)],surface(8,b),ECRU,1,b,5)
    for s in [-1,1]:
        ribbon([(s*161,1137),(s*106,1054),(s*26,1025)],22,surface(17,b),HIDE,1,b)
        disc(s*120,1096,surface(19,b),17,BRASS,1,12,b)
part("tuft")
for s in [-1,1]:
    ball((s*107,138,8),(39,63,38),BASE,1,10,6,-s*.22)
    ball((s*113,147,-16),(19,43,16),TRIM,1.06,8,5,-s*.19)
    cord([(s*114,174,4),(s*120,201,3),(s*139,224,8)],[21,12,2],SHADE,1.05)
part("fawn")
for b in [True,False]:
    for j in range(5):
        for i in [-1,1]:
            for x in [57,136]:
                disc(i*(x+13*cos(3*j+.2)),(1361 if x==57 else 1305)-73*j,surface(6,b),
                     (20-1.7*j,26-3*j),ECRU,1,8,b)
part("hare")
for s in [-1,1]:
    ball((s*138,1268,123),(41,138,32),ECRU,1.06,8,6,s*.28)
    ball((s*132,1267,155),(18,91,9),ART,.93,8,5,s*.28)
ball((0,926,174),(74,73,63),SNOW,1.06,9,7)
scallops(1422,124,104,39,ECRU,10)

# 眼状紋を裾のひだ面に分割して載せる。隣り合う面でも輪と縁取りがつながる。
def silk(u,y,extra):
    amt=((966-y)/668)**1.18
    return ((216+140*amt+extra)*curve(sin(u),.62),y,(139+109*amt+extra)*curve(cos(u),.62))
def eyeAt(x,y,r,zSign,rings):
    for k,(frac,color) in enumerate(rings):
        ring=[]
        for m in range(20):
            a=m*pi/10
            px=x+r*frac*sin(a)
            py=y+r*frac*cos(a)
            amt=((966-py)/668)**1.18
            d=139+109*amt
            w=216+140*amt
            depth=d*(1-(abs(px)/w)**3.226)**.31+7+k*2.4
            ring.append(pos((px,py,zSign*depth),color,1.02))
        v=((966-y)/668)**1.18
        at=(139+109*v)*(1-(abs(x)/(216+140*v))**3.226)**.31
        center=pos((x,y,zSign*(at+7+k*2.4)),color,1.02)
        for j in range(len(ring)):
            cap([ring[j-1],ring[j],center],zSign>0)
def silkSkirt():
    prev=None
    for y,hue in [(298,INK),(321,INK),(337,THREAD),(356,INK),(391,INK),(404,BASE),
                  (436,BASE),(486,BASE),(562,BASE),(658,BASE),(763,BASE),(847,BASE),(927,BASE),(960,SHADE)]:
        ring=[pos(silk(i*pi/16,y,0),hue,1+.103*cos(i*pi/2)) for i in range(32)]
        if prev:
            join(prev,ring)
        prev=ring
    cap(prev)
part("eyespot")
silkSkirt()
for side in [-1,1]:
    for s in [-1,1]:
        eyeAt(143*s,545,92,side,[(1,INK),(.79,THREAD),(.67,INK),(.44,BAND),(.19,SNOW)])
        eyeAt(168*s,740,68,side,[(1,INK),(.74,ECRU),(.52,INK),(.21,BAND)])
        for i in range(3):
            eyeAt(s*(39+i*47),399+i*10,13,side,[(1,ECRU)])
part("swallowtail")
silkSkirt()
for side in [-1,1]:
    for s in [-1,1]:
        for i in range(4):
            x=s*(29+i*62)
            eyeAt(x,493+(i%2)*22,26,side,[(1,TRIM),(.83,BAND)])
            eyeAt(x,391+(i%2)*10,17,side,[(1,ART)])
            prev=None
            for yp,widen in [(553,7),(655,13),(742,10),(851,5)]:
                v=((966-yp)/668)**1.18
                line=[]
                for sgn in [-1,1]:
                    xp=x*(.93-.29*(yp-553)/298)+sgn*widen
                    d=(139+109*v)*(1-(abs(xp)/(216+140*v))**3.226)**.31
                    line.append(pos((xp,yp,side*(d+7)),INK))
                if prev:
                    join(prev,line,False,side<0)
                prev=line
part("wings")
# 後ろに小さく畳んだ羽を二対。動く腕をまたがない幅。
for s in [-1,1]:
    ball((s*109,1244,199),(100,179,36),TRIM,1,14,6,-s*.55)
    ball((s*93,1013,185),(98,127,32),BAND,1,12,5,s*.48)
    for i in range(4):
        cord([(s*12,1113,228),(s*98,1222,235),(s*(112+i*33),1381-i*27,212)],[5,5,3],ECRU)
    disc(s*98,1009,219,45,INK,1,14,True)
    disc(s*98,1009,221,33,BRASS,1,14,True)
    disc(s*98,1009,223,21,ART,1,14,True)
part("ladybird")
for b in [True,False]:
    for s in [-1,1]:
        for x,y in [(99,1333),(149,1170),(86,1011)]:
            disc(x*s,y,surface(9,b),45,INK,1,12,b)
    ribbon([(0,1431),(0,1241),(0,899)],16,surface(10,b),INK,1,b)
    disc(0,1182,surface(13,b),41,INK,1,14,b)
part("bee")
for y,w,d in [(961,209,133),(1116,213,139),(1271,223,141)]:
    band(y,w,d,72,INK)
for s in [-1,1]:
    ball((s*105,1274,182),(86,171,30),ECRU,1.11,10,6,-s*.54)
    cord([(s*7,1158,198),(s*105,1274,213),(s*180,1389,202)],4,THREAD)
part("gill")
for back in [True,False]:
    for i in range(6):
        for j in range(3):
            x=-138+i*53+j*7
            y=1096+95*j
            ribbon([(x-27,y+37),(x,y),(x+27,y+37)],13,surface(9,back),TRIM if (i+j)%2 else BAND,1,back)
part("blades")
for b in [True,False]:
    for i in range(-4,5):
        start=i*39
        slant=i*5-6
        h=148+103*(1+sin(i*9))
        ribbon([(start,896),(start+slant,896+h*.66),(start+slant*2,896+h+37)],[5,39,1],surface(10,b),TRIM if i%2 else BAND,1,b)
        if i%3==1:
            bud(start+slant*2,896+h+39,142 if b else -142,21,ECRU,5,b)
