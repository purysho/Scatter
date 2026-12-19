#!/usr/bin/env python3
"""Generate Scatter icons + 1600x900 social preview with REAL word tiles and missing-word blanks.
Stdlib-only PNG writer + embedded 5x7 bitmap font for letters (no Pillow, no external fonts needed).
Hero concept: scattered word tiles ("The firefighter was helping the driver.") above empty
sentence slots with some words missing (dashed blanks) — the Scatter idea at a glance."""
import os, struct, zlib
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NAVY=(25,44,68); PAPER=(250,247,241); AQUA=(99,201,198); AMBER=(240,189,100); INDIGO=(183,178,230); WHITE=(255,255,255); SLATE=(37,49,61)

# ---- tiny 5x7 font (A-Z, a-z subset via uppercasing, digits, punctuation) ----
F = {
'A':'01110 10001 10001 11111 10001 10001 10001','B':'11110 10001 10001 11110 10001 10001 11110',
'C':'01110 10001 10000 10000 10000 10001 01110','D':'11100 10010 10001 10001 10001 10010 11100',
'E':'11111 10000 10000 11110 10000 10000 11111','F':'11111 10000 10000 11110 10000 10000 10000',
'G':'01110 10001 10000 10111 10001 10001 01111','H':'10001 10001 10001 11111 10001 10001 10001',
'I':'01110 00100 00100 00100 00100 00100 01110','J':'00111 00010 00010 00010 00010 10010 01100',
'K':'10001 10010 10100 11000 10100 10010 10001','L':'10000 10000 10000 10000 10000 10000 11111',
'M':'10001 11011 10101 10101 10001 10001 10001','N':'10001 11001 10101 10011 10001 10001 10001',
'O':'01110 10001 10001 10001 10001 10001 01110','P':'11110 10001 10001 11110 10000 10000 10000',
'Q':'01110 10001 10001 10001 10101 10010 01101','R':'11110 10001 10001 11110 10100 10010 10001',
'S':'01111 10000 10000 01110 00001 00001 11110','T':'11111 00100 00100 00100 00100 00100 00100',
'U':'10001 10001 10001 10001 10001 10001 01110','V':'10001 10001 10001 10001 10001 01010 00100',
'W':'10001 10001 10001 10101 10101 10101 01010','X':'10001 01010 00100 00100 00100 01010 10001',
'Y':'10001 10001 01010 00100 00100 00100 00100','Z':'11111 00001 00010 00100 01000 10000 11111',
'0':'01110 10001 10011 10101 11001 10001 01110','1':'00100 01100 00100 00100 00100 00100 01110',
'2':'01110 10001 00001 00110 01000 10000 11111','3':'01110 10001 00001 00110 00001 10001 01110',
'4':'00010 00110 01010 10010 11111 00010 00010','5':'11111 10000 11110 00001 00001 10001 01110',
'6':'01110 10000 11110 10001 10001 10001 01110','7':'11111 00001 00010 00100 01000 01000 01000',
'8':'01110 10001 10001 01110 10001 10001 01110','9':'01110 10001 10001 01111 00001 00001 01110',
'.':'00000 00000 00000 00000 00000 01100 01100','!':'00100 00100 00100 00100 00100 00000 00100',
'?':'01110 10001 00001 00110 00100 00000 00100',"'":'00100 00100 01000 00000 00000 00000 00000',
'-':'00000 00000 00000 11111 00000 00000 00000',' ':'00000 00000 00000 00000 00000 00000 00000',
'—':'00000 00000 00000 11111 00000 00000 00000',':':'00000 01100 01100 00000 01100 01100 00000',
}
def glyph(ch):
    return F.get(ch.upper(), F[' ']).split()
def text_size(s, scale):
    return (len(s)*6-1)*scale, 7*scale
def draw_text(buf, w, h, x, y, s, scale, color):
    cx = x
    for ch in s:
        g = glyph(ch)
        if len(g) == 7:
            for r, row in enumerate(g):
                for c, bit in enumerate(row):
                    if bit == '1':
                        for dy in range(scale):
                            for dx in range(scale):
                                px_, py_ = cx + c*scale + dx, y + r*scale + dy
                                if 0 <= px_ < w and 0 <= py_ < h:
                                    i = (py_*w+px_)*3; buf[i],buf[i+1],buf[i+2] = color
        cx += 6*scale
    return cx - x

def write_png(path, w, h, rgb):
    raw = b''.join(b'\x00' + rgb[y*w*3:(y+1)*w*3] for y in range(h))
    def chunk(t, d): return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t+d) & 0xffffffff)
    png = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b'')
    open(path, 'wb').write(png)
def canvas(w, h, bg=PAPER): return bytearray(bytes(bg) * (w*h))
def rect(buf, w, h, x0, y0, x1, y1, c):
    for y in range(max(0,y0), min(h,y1)):
        base = y*w*3
        for x in range(max(0,x0), min(w,x1)):
            i = base + x*3; buf[i], buf[i+1], buf[i+2] = c
def rrect(buf, w, h, x0, y0, x1, y1, r, c):
    for y in range(y0, y1):
        for x in range(x0, x1):
            if x0+r <= x < x1-r or y0+r <= y < y1-r: i=(y*w+x)*3; buf[i],buf[i+1],buf[i+2]=c; continue
            dx = max(x0+r-x, 0, x-(x1-r-1)); dy = max(y0+r-y, 0, y-(y1-r-1))
            if dx*dx+dy*dy <= r*r: i=(y*w+x)*3; buf[i],buf[i+1],buf[i+2]=c
def dashed_line(buf, w, x0, x1, y, c, thick=4, dash=18, gap=12):
    x = x0
    while x < x1:
        rect(buf, w, 100000, x, y, min(x+dash, x1), y+thick, c); x += dash+gap

def tile(buf, W, H, x, y, word, scale, bg, fg=NAVY):
    tw, th = text_size(word, scale)
    tw += 56; th += 52
    rrect(buf, W, H, x, y, x+tw, y+th, 26, bg)
    # navy border illusion: inner fill inset
    draw_text(buf, W, H, x+28, y+26, word, scale, fg)
    return tw

# ---------- icons ----------
def icon(size):
    buf = canvas(size, size, (255,255,255))
    m=size//25; rrect(buf,size,size,m,m,size-m,size-m,size//6,NAVY)
    cols=[AQUA,AMBER,INDIGO,WHITE]
    for row in range(3):
        y=int(size*(0.22+row*0.2)); x=int(size*0.14)
        for k in range(3):
            tw=int(size*0.2); rrect(buf,size,size,x,y,x+tw,y+int(size*0.13),size//24,cols[(row+k)%4]); x+=tw+int(size*0.05)
    return bytes(buf)
os.makedirs(os.path.join(ROOT,'public/icons'), exist_ok=True)
for s in (192,512,180):
    write_png(os.path.join(ROOT,f'public/icons/icon-{s}.png'), s, s, icon(s))

# ---------- social preview 1600x900: real words + missing words ----------
# NOTE: the shipped hero is now rendered from scripts/hero.html via `npm run render:hero`
# (proper fonts/layout). This legacy block is kept for reference but no longer overwrites it.
W,H=1600,900; buf=canvas(W,H,PAPER)
rect(buf,W,H,0,0,W,200,NAVY)
draw_text(buf,W,H,80,44,"SCATTER",13,WHITE)
draw_text(buf,W,H,84,150,"PUT THE WORDS TOGETHER. BUILD THE SENTENCE.",4,AQUA)
# Row 1: scattered word tiles (real words, slightly varied heights for playful scatter)
words = [("driver.",AMBER),("The",INDIGO),("was",AQUA),("helping",WHITE),("the",AMBER),("firefighter",AQUA)]
x,y=80,268
for i,(word,col) in enumerate(words):
    tw = tile(buf,W,H,x,y+((i*22)%50),word,7,col)
    x += tw + 34
    if x > W-420: x=80; y+=170
# Row 2: answer lane — some placed words, some MISSING (dashed blanks with ?)
ly = 560
rect(buf,W,H,60,ly-24,W-60,ly+150,(255,255,255))
draw_text(buf,W,H,80,ly-14,"YOUR SENTENCE",4,SLATE)
slots = [("The",True),("firefighter",True),(None,False),("was",True),(None,False),("helping",False)]
x=80
for word,present in slots:
    if present:
        tw = tile(buf,W,H,x,ly+44,word,6,AQUA if word!="was" else AMBER)
    else:
        tw = 210
        rrect(buf,W,H,x,ly+44,x+tw,ly+44+95,22,(238,236,228))
        dashed_line(buf,W,x+22,x+tw-22,ly+118,SLATE,thick=5)
        draw_text(buf,W,H,x+tw//2-18,ly+66,"?",9,SLATE)
    x += tw + 30
# footer
rect(buf,W,H,0,800,W,H,NAVY)
draw_text(buf,W,H,80,830,"PASTE A SENTENCE. SCATTER IT. REBUILD IT.",5,WHITE)
write_png(os.path.join(ROOT,'public/icons/social-preview-legacy.png'), W, H, bytes(buf))
print('art written: icons (hero is rendered separately by npm run render:hero from scripts/hero.html)')
