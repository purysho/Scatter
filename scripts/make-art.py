#!/usr/bin/env python3
"""Generate Scatter icons + 1600x900 social preview. Stdlib-only PNG writer (no Pillow needed).
If Pillow is available it is not required; this script always works with python3 alone.
Artwork: abstract scattered tiles in Scatter colours — original, generated."""
import os, struct, zlib
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NAVY=(25,44,68); PAPER=(250,247,241); AQUA=(99,201,198); AMBER=(240,189,100); INDIGO=(183,178,230); WHITE=(255,255,255)
def write_png(path, w, h, rgb):
    raw = b''.join(b'\x00' + rgb[y*w*3:(y+1)*w*3] for y in range(h))
    def chunk(t, d): return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t+d) & 0xffffffff)
    png = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b'')
    open(path, 'wb').write(png)
def canvas(w, h, bg=PAPER):
    return bytearray(bytes(bg) * (w*h))
def px(buf, w, x, y, c):
    if 0 <= x < w and 0 <= y < len(buf)//3//w:
        i = (y*w+x)*3; buf[i], buf[i+1], buf[i+2] = c
def rect(buf, w, h, x0, y0, x1, y1, c):
    for y in range(max(0,y0), min(h,y1)):
        base = y*w*3
        for x in range(max(0,x0), min(w,x1)):
            i = base + x*3; buf[i], buf[i+1], buf[i+2] = c
def rrect(buf, w, h, x0, y0, x1, y1, r, c):
    for y in range(y0, y1):
        for x in range(x0, x1):
            dx = max(x0+r-x, 0, x-(x1-r-1)); dy = max(y0+r-y, 0, y-(y1-r-1))
            if dx*dx+dy*dy <= r*r or (x0+r <= x < x1-r) or (y0+r <= y < y1-r):
                i=(y*w+x)*3; buf[i],buf[i+1],buf[i+2]=c
def icon(size):
    buf = canvas(size, size, (0,0,0))
    m=size//25; rrect(buf,size,size,m,m,size-m,size-m,size//6,NAVY)
    cols=[AQUA,AMBER,INDIGO,WHITE]
    # three staggered rows of tiles
    for row in range(3):
        y=int(size*(0.22+row*0.2)); x=int(size*0.14)
        for k in range(3):
            tw=int(size*0.2); rrect(buf,size,size,x,y,x+tw,y+int(size*0.13),size//24,cols[(row+k)%4]); x+=tw+int(size*0.05)
    return bytes(buf)
os.makedirs(os.path.join(ROOT,'public/icons'), exist_ok=True)
for s in (192,512,180):
    write_png(os.path.join(ROOT,f'public/icons/icon-{s}.png'), s, s, icon(s))
# social preview 1600x900
W,H=1600,900; buf=canvas(W,H,PAPER)
rect(buf,W,H,0,0,W,180,NAVY)
rect(buf,W,H,0,180,W,196,AQUA)
cols=[INDIGO,AMBER,AQUA,PAPER,AMBER,INDIGO]
x,y=80,280
for i in range(6):
    tw=240+(i%3)*40
    # offset rows for scattered feel
    rrect(buf,W,H,x,y,x+tw,y+130,28,cols[i])
    rrect(buf,W,H,x+18,y+90,x+tw-70,y+112,10,NAVY)  # word bar illusion
    x+=tw+36
    if x>W-320: x=80; y+=190
rect(buf,W,H,0,760,W,900,NAVY)
print('art written: public/icons/icon-192.png icon-512.png icon-180.png social-preview.png (1600x900)')
write_png(os.path.join(ROOT,'public/icons/social-preview.png'), W, H, bytes(buf))
