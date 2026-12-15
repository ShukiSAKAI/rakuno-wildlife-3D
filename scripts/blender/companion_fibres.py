"""相棒6種で共有する濃淡。毛は根元から、羽枝は羽軸から描く。外部素材は使わない。"""
from math import floor, ceil, sin, pi
from struct import pack
from zlib import compress, crc32

import numpy as np

# 画素の値 200 が元の色。境目で遠景の色が混ざらないよう、周囲に余白を取る。
SIZE = 768
FIELDS = {
    'short': (0, 0, 384, 384),
    'fur': (384, 0, 384, 384),
    'down': (0, 384, 384, 384),
    'vane': (384, 384, 144, 384),
    'cover': (528, 384, 112, 248),
    'silk': (640, 384, 128, 384),
}


def uv(field, u=.5, v=.5):
    if not field:
        return (584/SIZE, 1-700/SIZE)
    left, top, w, h = FIELDS[field]
    return ((left+6+u*(w-12))/SIZE, 1-(top+6+v*(h-12))/SIZE)


def stroke(a, x, y, dx, dy, width, curve, pigment):
    """弧を描き、両端を細くした一筆。"""
    x0 = max(0, floor(min(x, x+dx)-width-abs(curve)-1))
    x1 = min(a.shape[1], ceil(max(x, x+dx)+width+abs(curve)+1))
    y0, y1 = max(0, floor(y)), min(a.shape[0], ceil(y+dy)+1)
    if x0 >= x1 or y0 >= y1:
        return
    t = np.clip((np.arange(y0, y1)[:, None]-y)/dy, 0, 1)
    weight = np.sin(t*pi)
    dx = np.arange(x0, x1) - x - dx*t - curve*weight
    pen = np.clip(width*weight**.65+.6-np.abs(dx), 0, 1)
    a[y0:y1, x0:x1] += pigment*pen*weight**.37


def grain(a, rng, kind):
    long = kind == 'fur'
    mane = kind == 'silk'
    h, w = a.shape
    layers = ((175, 16, 75, 13), (960, 4.2, 55, 20), (3900, 1.6, 30, 20), (7400, .78, 19, 33))
    for count, width, length, strength in layers:
        if long:
            strength *= 1.38
            width *= .79
        elif mane:
            length *= 4
            count = int(.12*count)
        elif not long:
            length *= .64
            strength *= .87
        for r in rng.uniform(-1, 1, size=(count, 6)):
            x, y = (.5+.655*r[0])*w, (.5+.92*r[1])*h
            sweep = sin(x*.056+y*.035)*.14 + sin(y*.071-x*.012)*.09
            tilt = (.135+r[2]*.24+sweep) if not mane else sweep*.21+.035*r[2]
            dy = length*(1+r[3]*.48)
            curve = dy*(.056*r[4]+.023*sweep)
            pigment = strength*r[5]
            stroke(a, x, y, dy*tilt, dy, width, curve, pigment)
            if long and pigment>0 and width<4:
                stroke(a, x-1.35, y+1, dy*tilt, dy, width*.74, curve, -pigment*.56)


def plumes(a, rng):
    # 互い違いの小羽。列を少し湾曲させ、縁と羽先だけを明るく。
    h, w = a.shape
    for row in range(-2, 16):
        for col in range(-1, 13):
            x = (col+.5*(row % 2))*36+rng.uniform(-6, 6)
            y = row*28 + sin(x*.023+row*.2)*9 + rng.uniform(-4, 4)
            w0, h0 = rng.uniform(16, 23), rng.uniform(45, 64)
            x0, x1 = max(0, int(x-27)), min(w, int(x+28))
            y0, y1 = max(0, int(y)), min(h, int(y+h0+4))
            if x0>=x1 or y0>=y1:
                continue
            t = (np.arange(y0,y1)[:,None]-y)/h0
            side = (np.arange(x0,x1)-x-3.5*t*t)/w0
            arc = t+.39*np.abs(side)**2
            tip = 22*np.exp(-((arc-.948)*20)**2) - 36*np.exp(-((arc-1.012)*21)**2)
            barbs = 6*np.sin(91*(t-.21*np.abs(side))) + 13*np.exp(-(side*10)**2)
            marks = 1.48*tip+barbs+15*side+rng.uniform(-21,18)
            mask = np.clip((1.06-arc)*18,0,1)*np.clip((1-np.abs(side))*7,0,1)*np.clip((t-.25)*3,0,1)
            old = a[y0:y1, x0:x1]
            old += (marks-old)*mask


def feather(a, small):
    h, w = a.shape
    t = np.clip((np.arange(h)[:,None]-6)/(h-12),0,1)
    x = 2*(np.arange(w)-6)/(w-12)-1
    d = x+.105*np.sin(pi*t)
    # 羽軸の両脇で羽枝の傾きを変え、縁を少し透ける色にする。
    u = t-np.abs(d)*(.12+.104*t if small else .052+.067*t)
    a += np.sin(u*411+x*2)*11+np.sin(u*171)*6+np.cos(u*982)*8
    a += np.sin(u*72+np.sin(x*4+t*11))*6
    a += np.exp(-(d*(15+t*15))**2)*59-27*np.exp(-((d-.063)*21)**2)
    a += 25*d+36*np.abs(d)**5+39*t*t-36*(1-t)
    a += np.where((t>.46)&(np.abs(d)>.65), -np.exp(-((np.sin(u*51+.7)*17)**2))*29, 0)


def write(path):
    rng = np.random.default_rng(4651)
    page = np.zeros((SIZE, SIZE))
    for kind, (left, top, w, h) in FIELDS.items():
        a = page[top:top+h, left:left+w]
        if kind in ('vane','cover'):
            feather(a, kind=='cover')
        elif kind=='down':
            plumes(a, rng)
        else:
            grain(a, rng, kind)
        a -= np.mean(a)
    # 無彩色1チャンネルの濃淡表。16段階に丸めて転送量を抑える。
    values = np.clip(200+8*np.rint(page*.125), 128, 248).astype('uint8')
    def chunk(code, data):
        return pack('>I', len(data))+code+data+pack('>I', crc32(code+data))
    pixels = b''.join(b'\0'+row.tobytes() for row in values)
    path.write_bytes(b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR', pack('>IIBBBBB',SIZE,SIZE,8,0,0,0,0))+
                     chunk(b'IDAT',compress(pixels,9))+chunk(b'IEND',b''))
