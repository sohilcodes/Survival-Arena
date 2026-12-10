"""Regenerates every texture and sound in assets/ and audio/. Run: python3 tools/make_assets.py"""
import os, wave, subprocess, shutil
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
TEX = os.path.join(ROOT, 'assets', 'textures'); AUD = os.path.join(ROOT, 'audio')
rng = np.random.default_rng(7)
S = 512

def noise(scale):
    small = (rng.random((scale, scale)) * 255).astype(np.uint8)
    t = np.tile(small, (3, 3))
    im = Image.fromarray(t).resize((S*3, S*3), Image.BICUBIC).crop((S, S, S*2, S*2))
    return np.asarray(im, np.float32) / 255 - .5

def fbm():
    return noise(8)*.5 + noise(32)*.3 + noise(128)*.2 + noise(512)*.12

def save(name, arr):
    Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8)).save(os.path.join(TEX, name), quality=84)

def normal_from(h, strength):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strength
    n = np.dstack([-dx, dy, np.ones_like(h)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    return (n * .5 + .5) * 255

# ground: concrete slabs with seams, cracks and stains
h = fbm() * .5
col = 118 + fbm()*70 + noise(256)*26
col -= np.clip(noise(6)*2.2, 0, 1) * 34
img = Image.new('L', (S, S), 0); d = ImageDraw.Draw(img)
for p in range(0, S, 256):
    d.line([(p, 0), (p, S)], fill=255, width=5); d.line([(0, p), (S, p)], fill=255, width=5)
for _ in range(14):
    x, y = rng.integers(0, S, 2); pts = [(int(x), int(y))]
    for _ in range(12):
        x += rng.integers(-18, 19); y += rng.integers(-18, 19); pts.append((int(x), int(y)))
    d.line(pts, fill=150, width=1)
seam = np.asarray(img.filter(ImageFilter.GaussianBlur(.8)), np.float32)/255
col -= seam*55; h -= seam*.6
save('ground.jpg', np.dstack([col*1.0, col*1.0, col*1.04]))
save('ground_n.jpg', normal_from(h, 2.2))

# metal panels with rivets and scratches
col = 150 + fbm()*40 + noise(512)*14
img = Image.new('L', (S, S), 128); d = ImageDraw.Draw(img)
for x in range(0, S, 256):
    for y in range(0, S, 128):
        d.rectangle([x+3, y+3, x+253, y+125], outline=40, width=4)
        d.line([(x+7, y+8), (x+249, y+8)], fill=200, width=2)
        for cx in (x+16, x+240):
            for cy in (y+18, y+110):
                d.ellipse([cx-5, cy-5, cx+5, cy+5], fill=230)
det = np.asarray(img, np.float32) - 128
for _ in range(260):
    x, y = rng.integers(0, S-30, 2); col[y, x:x+int(rng.integers(4, 30))] += 38
col += det*.55
save('metal.jpg', np.dstack([col, col, col*1.03]))
save('metal_n.jpg', normal_from(det/255, 2.5))

# corrugated container steel (tinted in-game)
x = np.arange(S)
rib = np.clip(np.sin(x/S*np.pi*2*14)*2, -1, 1)
rib = np.tile(rib, (S, 1))
col = 175 + rib*34 + fbm()*55
rust = np.clip((noise(12)+noise(48)*.6)*3-.5, 0, 1)
r = col - rust*20; g = col - rust*62; b = col - rust*90
save('container.jpg', np.dstack([r, g, b]))
save('container_n.jpg', normal_from(rib*.5, 2.0))

# weathered building facade with windows + matching emissive map
col = 112 + fbm()*70
img = Image.fromarray(np.clip(col, 0, 255).astype(np.uint8)).convert('RGB'); d = ImageDraw.Draw(img)
em = Image.new('RGB', (S, S), (0, 0, 0)); de = ImageDraw.Draw(em)
for row in range(4):
    y = row*128
    d.rectangle([0, y, S, y+10], fill=(70, 72, 78))
    for c in range(4):
        x0 = c*128+30; box = [x0, y+36, x0+68, y+98]
        d.rectangle(box, fill=(18, 22, 30), outline=(55, 58, 66), width=4)
        d.line([(x0+34, y+36), (x0+34, y+98)], fill=(55, 58, 66), width=3)
        if rng.random() < .22:
            c_ = (90, 170, 255) if rng.random() < .7 else (255, 130, 60)
            de.rectangle([x0+5, y+41, x0+63, y+93], fill=c_)
img.save(os.path.join(TEX, 'facade.jpg'), quality=84)
em.save(os.path.join(TEX, 'facade_e.jpg'), quality=80)

# ---------- audio ----------
SR = 22050
def t(d): return np.arange(int(SR*d))/SR
def nz(n): return rng.random(n)*2-1
def lp(x, fc):
    a = np.exp(-2*np.pi*fc/SR); X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1/SR)
    return np.fft.irfft(X/np.sqrt(1+(f/fc)**4), len(x))
def sweep(d, f0, f1):
    n = len(t(d)); f = f0*(f1/f0)**(np.arange(n)/n)
    return np.sin(2*np.pi*np.cumsum(f)/SR)
def env(d, decay, att=.002):
    x = t(d); return np.exp(-x/decay)*np.minimum(1, x/att)
def write(name, x, peak=.9):
    x = x/(np.max(np.abs(x))+1e-9)*peak
    fade = min(200, len(x)//10); x[-fade:] *= np.linspace(1, 0, fade)
    p = os.path.join(AUD, name+'.wav')
    with wave.open(p, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((x*32767).astype('<i2').tobytes())
    if shutil.which('ffmpeg'):
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', p, '-b:a', '64k', p[:-3]+'mp3'], check=True); os.remove(p)

def gun(d, crack, body, thump, dec):
    n = len(t(d))
    return np.tanh((lp(nz(n), crack)*env(d, dec*.5)*1.4 + lp(nz(n), body)*env(d, dec*1.6)*2 + sweep(d, thump*3, thump*.5)*env(d, dec)*1.2)*1.8)
write('pistol', gun(.32, 6000, 900, 70, .05), .8)
write('smg', gun(.2, 7500, 1200, 90, .03), .65)
write('rifle', gun(.34, 5000, 700, 60, .055), .85)
write('shotgun', gun(.6, 3500, 450, 45, .11), .95)
write('sniper', np.concatenate([gun(.5, 7000, 600, 40, .09), np.zeros(int(SR*.3))]) + np.pad(lp(nz(int(SR*.6)), 800)*env(.6, .2)*.5, (int(SR*.2), 0))[:int(SR*.5)+int(SR*.3)], .95)
write('enemy_shot', sweep(.22, 1400, 180)*env(.22, .06) + lp(nz(len(t(.22))), 2500)*env(.22, .03), .6)

def click(f, d=.05): return (lp(nz(len(t(d))), f)+sweep(d, f/3, f/4)*.6)*env(d, .008, .0005)
def at(total, parts):
    out = np.zeros(int(SR*total))
    for off, s in parts:
        i = int(SR*off); e = min(len(out), i+len(s)); out[i:e] += s[:e-i]
    return out
write('reload', at(.7, [(0, click(2500)), (.28, click(1500, .09)), (.55, click(4000))]), .7)
write('empty', click(3000), .5)
write('hit', sweep(.07, 1800, 900)*env(.07, .02), .45)
write('headshot', (sweep(.18, 2600, 2400)+sweep(.18, 3900, 3700)*.5)*env(.18, .05), .5)
write('hurt', sweep(.28, 220, 70)*env(.28, .08) + lp(nz(len(t(.28))), 600)*env(.28, .05), .8)
write('die', np.tanh(sweep(.45, 320, 50)*3)*env(.45, .14)+lp(nz(len(t(.45))), 900)*env(.45, .1), .7)
x = t(1.4)
write('roar', np.tanh((sweep(1.4, 110, 55) + sweep(1.4, 167, 80)*.7 + lp(nz(len(x)), 400))*(1+.5*np.sin(2*np.pi*23*x))*2)*np.minimum(1, x/.15)*np.minimum(1, (1.4-x)/.5), .85)
write('explosion', np.tanh((lp(nz(len(t(1.2))), 500)*3 + sweep(1.2, 120, 25)*1.5)*env(1.2, .3)*2 + lp(nz(len(t(1.2))), 4000)*env(1.2, .06)), .95)
def tone(f, d, dec=.12): x = t(d); return (np.sin(2*np.pi*f*x)+.35*np.sin(4*np.pi*f*x)+.15*np.sin(6*np.pi*f*x))*env(d, dec, .005)
write('click', sweep(.06, 900, 1500)*env(.06, .02), .4)
write('buy', at(.4, [(0, tone(660, .2)), (.09, tone(990, .3))]), .55)
write('pickup', at(.35, [(0, tone(523, .15, .06)), (.07, tone(784, .15, .06)), (.14, tone(1046, .2, .08))]), .55)
write('jump', lp(nz(len(t(.18))), 700)*env(.18, .05, .03), .4)
write('wave', at(1.1, [(0, tone(196, .5, .3)), (.25, tone(196, .5, .3)), (.5, tone(294, .6, .35))]), .7)
write('victory', at(2.2, [(i*.16, tone(f, .8, .35)) for i, f in enumerate([392, 523, 659, 784])] + [(.72, tone(f, 1.4, .8)) for f in (523, 659, 784, 1046)]), .8)
write('defeat', at(2.2, [(i*.35, tone(f, 1.1, .5)) for i, f in enumerate([392, 370, 311, 196])]), .8)

def hz(m): return 440*2**((m-69)/12)
def saw(f, d, fc):
    x = t(d); s = sum(((x*f*dt) % 1)*2-1 for dt in (1, 1.006, .994))
    return lp(s, fc)
def music(name, bpm, drums):
    beat = 60/bpm; bars = 8; total = beat*4*bars
    out = np.zeros(int(SR*total))
    def add(off, s):
        i = int(SR*off) % len(out); idx = (np.arange(len(s))+i) % len(out); np.add.at(out, idx, s)
    chords = [(38, [62, 65, 69]), (34, [58, 62, 65]), (36, [60, 64, 67]), (33, [57, 60, 64])]
    for bar in range(bars):
        root, notes = chords[(bar//2) % 4]; b0 = bar*beat*4
        d = beat*4.4; x = t(d)
        pad = sum(saw(hz(n), d, 900) for n in notes)*np.minimum(1, x/.5)*np.minimum(1, (d-x)/.5)
        add(b0, pad*.055)
        for i in range(8 if drums else 4):
            step = beat/2 if drums else beat
            add(b0+i*step, saw(hz(root), step*.9, 420 if drums else 260)*env(step*.9, step*.6, .01)*.22)
        for i in range(8):
            add(b0+i*beat/2, tone(hz(notes[[0, 1, 2, 1][i % 4]]+12), beat*.9, .12)*(.05 if drums else .08))
        if drums:
            for i in range(4):
                add(b0+i*beat, sweep(.25, 150, 40)*env(.25, .08)*.8)
                add(b0+i*beat+beat/2, lp(nz(len(t(.06))), 9000)*env(.06, .012)*.16)
                if i % 2: add(b0+i*beat, lp(nz(len(t(.2))), 3500)*env(.2, .05)*.38)
    write(name, np.tanh(out*1.3), .8)
music('music_menu', 84, False)
music('music_battle', 124, True)
