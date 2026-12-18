# ピンと刺しゅう。図柄の中心を原点にし、-Zが表。胸のブローチや肩の縫い取りとして使う。
for pin in ["leafPin","starPin","budPin","crest"]:
    part(pin)
    ball((0,0,0),(36,36,10),BRASS,.91,14,6)
    disc(0,0,-10,31,BASE,1,16)
    if pin=="leafPin":
        feather(0,4,-12,14,25,ECRU)
        ribbon([(0,13),(0,-22)],3,-17,BAND)
    elif pin=="starPin":
        star(0,0,-13,27,BRASS,5)
    elif pin=="budPin":
        bud(0,0,-12,21,ECRU,5)
    else:
        for s in [-1,1]:
            feather(13*s,-4,-13,7,19,ECRU)
        star(0,6,-16,13,BRASS,4)
        polygon([(-19,-23),(-22,-58),(0,-43),(22,-58),(18,-23)],1,ART)

part("border")
disc(0,0,0,53,HIDE,1,24)
disc(0,0,-1,50,ECRU,1,24)
disc(0,0,-2,45,BASE,1,24)
part("pine")
for j in range(4):
    for i in range(2+(1 if j%2 else 0)):
        feather(18*(i-.5-(.5 if j%2 else 0)),26-j*14,-3-j,10,14,THREAD if i%2 else ECRU)
part("fieldSun")
disc(0,10,-3,23,BRASS,1.08,16)
polygon([(-40,-6),(-20,12),(10,-12),(-24,-30)],-6,ECRU)
polygon([(-32,-23),(13,15),(39,-13),(13,-33),(-16,-34)],-7,BAND)
part("spring")
ribbon([(0,-30),(2,-2),(7,15)],5,-4,SNOW)
polygon([(0,-9),(0,9),(-10,23),(-32,29),(-28,10),(-12,-4)],-5,ECRU)
polygon([(2,-10),(3,7),(15,17),(34,19),(24,0)],-5,BRASS)
part("crystal")
for i in range(6):
    a=i*pi/3
    ribbon([(0,0),(37*sin(a),37*cos(a))],5,-6,ECRU)
    ribbon([(30*sin(a-.31),30*cos(a-.31)),(19*sin(a),19*cos(a)),(30*sin(a+.31),30*cos(a+.31))],4,-6,ECRU)
part("flight")
polygon([(-20,-20),(-18,4),(-3,28),(18,36),(20,19),(13,8),(18,9),(14,-2),(-2,-5),(4,-10),(-6,-18)],-5,ECRU)
ribbon([(-25,-28),(-12,-13),(8,17)],5,-6,BRASS)
part("paw")
disc(0,-11,-4,(23,17),ECRU,1,12)
for s in [-1,1]:
    disc(s*11,21,-5,(9,13),ECRU)
    disc(s*28,7,-5,(8,10),ECRU)
part("leap")
disc(0,-7,-5,(30,20),ECRU,1,14)
for s in [-1,1]:
    disc(s*18,10,-5,15,ECRU)
    disc(s*18,11,-7,8,INK)
    disc(s*21,15,-8,3,SNOW)
ribbon([(-17,-8),(0,-13),(17,-8)],3,-6,BAND)
part("peacock")
for s in [-1,1]:
    polygon([(0,0),(s*16,25),(s*29,23),(s*36,6),(s*20,-3),(s*34,-20),(s*16,-28)],-4,ECRU)
    for x,y in [(23,13),(21,-17)]:
        disc(s*x,y,-5,9,BRASS)
        disc(s*x,y,-6,6,INK)
ribbon([(0,-23),(0,15)],6,-5,BRASS)
part("web")
for i in range(8):
    a=i*pi/4
    ribbon([(0,0),(37*sin(a),37*cos(a))],3,-5,ECRU)
    for r in [11,23,32]:
        ribbon([(r*sin(a),r*cos(a)),(r*sin(a+pi/4),r*cos(a+pi/4))],2,-6,ECRU)
part("wreath")
for i in range(6):
    a=i*pi/3
    bud(23*sin(a),23*cos(a),-4,11,ECRU,5)
star(0,0,-5,10,BRASS,5)
part("agaric")
polygon([(-6,9),(-11,-27),(14,-27),(7,9)],-5,ECRU)
polygon([(-34,-3),(-24,18),(-8,26),(7,26),(21,20),(34,-3)],-6,BRASS)
for x,y in [(0,18),(-14,8),(13,7)]:
    disc(x,y,-8,5,SNOW)
part("ripples")
for i in range(3):
    y=18-18*i
    ribbon([(-32,y),(-20,y+6),(-10,y+4),(0,y-2),(16,y-4),(32,y+3)],6,-6,ECRU)
