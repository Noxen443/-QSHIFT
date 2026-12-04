#!/usr/bin/env python3
"""Sound effects for 09-cinematic.html, synthesised from scratch (no samples, nothing to license).

    python3 sfx/09-cinematic-sfx.py /tmp/sfx09.wav      (needs numpy + scipy)

Then put it on the video (see README.md). Every time below follows the TL table in
09-cinematic.html and the shot timings in cinematic/scene.js: change those, change these.
"""
import math
import sys
import wave

import numpy as np
from scipy import signal

SR = 48000
D = 42.0
N = int(SR * D)
rng = np.random.default_rng(9)
L, R = np.zeros(N), np.zeros(N)      # dry bus
RL, RR = np.zeros(N), np.zeros(N)    # reverb send


# ---------- building blocks ----------
def tt(dur):
    return np.arange(int(dur * SR)) / SR


def noise(dur):
    return rng.standard_normal(int(dur * SR))


def norm(x):
    m = np.max(np.abs(x))
    return x / m if m > 0 else x


def sos(kind, f, order=2):
    return signal.butter(order, f, kind, fs=SR, output='sos')


def lp(x, f, order=2):
    return signal.sosfilt(sos('lowpass', f, order), x)


def hp(x, f, order=2):
    return signal.sosfilt(sos('highpass', f, order), x)


def bp(x, lo, hi, order=2):
    return signal.sosfilt(sos('bandpass', [lo, hi], order), x)


def sweep(x, f0, f1, q=1.4, shape=lambda p: p):
    """Band-pass whose centre glides (log) from f0 to f1, in 128-sample blocks."""
    out, zi, B = np.zeros_like(x), np.zeros((1, 2)), 128
    nb = max(1, math.ceil(len(x) / B))
    for b in range(nb):
        fc = f0 * (f1 / f0) ** shape(b / max(nb - 1, 1))
        lo, hi = max(fc * (1 - 0.5 / q), 20), min(fc * (1 + 0.5 / q), SR / 2 - 200)
        seg = x[b * B:(b + 1) * B]
        y, zi = signal.sosfilt(sos('bandpass', [lo, hi], 1), seg, zi=zi)
        out[b * B:b * B + len(seg)] = y
    return out


def glide(f0, f1, dur, shape=lambda p: p):
    """Phase of a sine gliding from f0 to f1 (log)."""
    p = shape(np.linspace(0, 1, int(dur * SR)))
    return 2 * np.pi * np.cumsum(f0 * (f1 / f0) ** p) / SR


def fades(x, a=0.004, r=0.03):
    n, na, nr = len(x), int(a * SR), int(r * SR)
    e = np.ones(n)
    if na: e[:na] = np.linspace(0, 1, na)
    if nr: e[-nr:] = np.minimum(e[-nr:], np.linspace(1, 0, nr))
    return x * e


def add(x, at, pan=0.0, gain=1.0, rev=0.0):
    """Mix mono x (pan -1..1, or an array of pans) or a stereo (l, r) pair at time `at`."""
    if isinstance(x, tuple):
        l, r = x
    else:
        a = (np.asarray(pan) + 1) * np.pi / 4
        l, r = x * np.cos(a) * math.sqrt(2), x * np.sin(a) * math.sqrt(2)
    i = int(at * SR)
    n = min(len(l), N - i)
    if n <= 0: return
    L[i:i + n] += gain * l[:n]; R[i:i + n] += gain * r[:n]
    if rev:
        RL[i:i + n] += rev * gain * l[:n]; RR[i:i + n] += rev * gain * r[:n]


# ---------- sounds ----------
def boom(dur=3.0, f0=72, f1=30, decay=0.8, crack=0.5, click=0.5):
    t = tt(dur)
    f = f1 + (f0 - f1) * np.exp(-t / 0.13)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / decay) * np.minimum(1, t / 0.003)
    n = noise(dur)
    body += crack * lp(n, 2600) * np.exp(-t / 0.06) + click * hp(n, 2500) * np.exp(-t / 0.007)
    return np.tanh(1.8 * body) / np.tanh(1.8)


def metal(base, dur=3.0, decay=1.1):
    t = tt(dur)
    x = sum(a * np.sin(2 * np.pi * base * m * t + k) * np.exp(-t / (decay / (1 + 0.35 * k)))
            for k, (m, a) in enumerate([(1, 1), (2.76, .5), (5.40, .3), (8.93, .18), (13.3, .1)]))
    return x * np.minimum(1, t / 0.002)


def bell(freqs, dur=4.0, decay=1.6):
    t = tt(dur)
    x = np.zeros_like(t)
    for f in freqs:
        for m, a, dk in [(1, 1, 1), (2.0, .35, .6), (3.01, .14, .35), (4.17, .07, .25)]:
            x += a * np.sin(2 * np.pi * f * m * t) * np.exp(-t / (decay * dk))
    return x * np.minimum(1, t / 0.003)


def whoosh(dur=0.55, f0=250, f1=4200, peak=0.86):
    y = sweep(noise(dur), f0, f1, q=1.1)
    p = np.linspace(0, 1, len(y))
    e = np.where(p < peak, (p / peak) ** 2.4, np.exp(-(p - peak) / (1 - peak) * 5))
    return norm(y * e)


def chime(f, dur=2.2):
    return norm(bell([f], dur, decay=0.9))


def swish(dur=0.45):
    y = bp(noise(dur), 900, 5200)
    p = np.linspace(0, 1, len(y))
    return norm(y * np.sin(np.pi * p) ** 2.5)


# ---------- timeline ----------
CUTS = [2.6, 5.0, 6.8, 9.0, 10.8, 13.4, 15.0, 17.2, 18.8, 21.6, 24.8, 26.8, 28.0, 29.2, 30.4, 32.8, 34.8, 37.4]

# 1) Bed: low drone + wind. Full on the dark shots, low on the paper cards, a held breath before "Not anymore."
t = np.arange(N) / SR
drone = (np.sin(2 * np.pi * 55 * t) + .55 * np.sin(2 * np.pi * 55.35 * t + 1) + .32 * np.sin(2 * np.pi * 82.5 * t)
         + .18 * np.sin(2 * np.pi * 110.2 * t + 2)) * (0.78 + 0.22 * np.sin(2 * np.pi * 0.11 * t))
gust = norm(lp(rng.standard_normal(N), 0.6, order=1)) * 0.5 + 0.5
wind = norm(bp(rng.standard_normal(N), 140, 1100)) * (0.35 + 0.65 * gust)
c = 0.03  # ramp at hard cuts
bed = [(0, 0, 0), (1.4, 1, 1)]
for a, b, dl, wl in [(0.0, 2.6, 1, 1), (2.6, 5.0, .28, .1), (5.0, 6.8, 1, .8), (6.8, 9.0, .28, .1), (9.0, 10.8, .7, .3),
                     (10.8, 13.4, .28, .1), (13.4, 15.0, .6, .45), (15.0, 17.2, .3, .1), (17.2, 18.8, .08, 0),
                     (18.8, 21.6, 1, .6), (21.6, 24.8, .3, .1), (24.8, 26.8, 1, .7), (26.8, 30.4, .3, .05),
                     (30.4, 32.8, .3, .1), (32.8, 34.8, 1, .9), (34.8, 37.4, .4, .15), (37.4, 42.0, .5, .1)]:
    if a > 0: bed += [(a + c, dl, wl)]
    bed += [(b - c, dl, wl)]
bed[-1] = (42.0, 0, 0)
bed.insert(-1, (39.5, .5, .1))
bt, bd, bw = map(np.array, zip(*bed))
breath = np.interp(t, [16.9, 17.17, 17.2], [1, 0, 0], left=1, right=1)  # silence right before the hit
add(drone * np.interp(t, bt, bd) * np.where(t < 17.2, breath, 1), 0, gain=0.11)
add((wind * np.interp(t, bt, bw), np.roll(wind, 9000) * np.interp(t, bt, bw)), 0, gain=0.06)

# 2) Opening hit.
add(boom(3.5, 60, 28, 1.2, crack=0.15, click=0.1), 0.02, gain=0.55, rev=0.5)

# 3) A whoosh into most cuts; the panning alternates.
for k, cut in enumerate(CUTS):
    if cut in (17.2, 26.8, 28.0, 29.2, 37.4):  # these get their own hits
        continue
    w = whoosh(0.55, rng.uniform(180, 320), rng.uniform(3200, 5200))
    side = 1 if k % 2 else -1
    add(w, cut - 0.47, pan=np.linspace(-0.6 * side, 0.6 * side, len(w)), gain=0.3, rev=0.25)
    add(boom(0.6, 90, 45, 0.12, crack=0.1, click=0.05), cut, gain=0.12)

# 4) The cards: a soft air swish as each part writes in, a small chime on the green word.
CARDS = [
    (2.6, [(0.15, [('For centuries, wealth had ', 0), ('walls.', 1)])], 659.3),
    (6.8, [(0.15, [('Then money became ', 0), ('code.', 1)])], 784.0),
    (10.8, [(0.1, [('And everything you own', 0)]), (0.75, [('hung on ', 0), ('one key.', 1)])], 587.3),
    (15.0, [(0.1, [('One seed phrase. One device.', 0)]), (0.95, [('One ', 0), ('bad day.', 1)])], 523.3),
    (17.2, [(0.1, [('Not ', 0), ('anymore.', 1)])], 880.0),
    (21.6, [(0.1, [('Two keys to open.', 0)]), (1.35, [('One exit you ', 0), ('choose.', 1)])], 987.8),
    (26.8, [(0.05, [('Withdraw it.', 0)])], 0),
    (28.0, [(0.05, [('Recover it.', 0)])], 0),
    (29.2, [(0.05, [('Watch it.', 1)])], 1318.5),
    (30.4, [(0.1, [('Your exit works', 0)]), (0.7, [('even ', 0), ('without us.', 1)])], 1108.7),
    (34.8, [(0.15, [('The ', 0), ('quantum shift', 1), (' is here.', 0)])], 1318.5),
]
for start, lines, note in CARDS:
    for s0, parts in lines:
        s = s0
        for txt, acc in parts:
            at = start + s + (0.12 if acc else 0)
            add(swish(0.4 + 0.012 * len(txt)), at - 0.05, pan=rng.uniform(-.3, .3), gain=0.035, rev=0.3)
            if acc and note:
                add(chime(note) + 0.5 * chime(note * 1.5), at + 0.05, pan=0.15, gain=0.05, rev=0.9)
            s += (0.35 + len(txt) * 0.018) * 0.85 + (0.12 if acc else 0)

# 5) Quantum field (9.0-10.8): a cloud of tiny sparkles over a beating hum.
for _ in range(170):
    d = rng.uniform(0.03, 0.11)
    g = tt(d)
    sp = np.sin(2 * np.pi * rng.uniform(2200, 7500) * g) * np.exp(-g / (d / 3)) * np.minimum(1, g / 0.002)
    add(sp, rng.uniform(9.0, 10.75), pan=rng.uniform(-0.9, 0.9), gain=rng.uniform(0.02, 0.07), rev=0.7)
g = tt(1.8)
hum = (np.sin(2 * np.pi * 220 * g) + np.sin(2 * np.pi * 223.2 * g) + 0.4 * np.sin(2 * np.pi * 330 * g)) * 0.5
add(fades(hum * (0.6 + 0.4 * np.sin(2 * np.pi * 1.7 * g)), 0.2, 0.05), 9.0, gain=0.06, rev=0.4)
add(fades(norm(bp(noise(1.8), 6000, 11000)), 0.3, 0.05), 9.0, gain=0.02)


# 6) The single key (13.4-15.0): an electric buzz that flickers with the crystal, frame for frame.
def mulberry(seed):
    s = seed & 0xffffffff
    def r():
        nonlocal s
        s = (s + 0x6d2b79f5) & 0xffffffff
        x = s
        x = ((x ^ (x >> 15)) * (x | 1)) & 0xffffffff
        x ^= (x + (((x ^ (x >> 7)) * (x | 61)) & 0xffffffff)) & 0xffffffff
        return ((x ^ (x >> 14)) & 0xffffffff) / 4294967296
    return r


def clamp(x, a=0.0, b=1.0):
    return min(b, max(a, x))


kd = 1.6
flick = np.zeros(int(kd * SR))
for i in range(math.ceil(13.4 * 24), math.floor(15.0 * 24)):
    lt = i / 24 - 13.4
    r = mulberry(math.floor(lt * 24) + 11)
    fl = (0.75 + 0.25 * r()) * (1 - 0.65 * clamp((lt - kd * 0.55) / (kd * 0.45)) * (1 if r() > 0.4 else 0.2))
    a, b = int(max(lt, 0) * SR), int(min(lt + 1 / 24, kd) * SR)
    flick[a:b] = fl
flick = lp(flick, 160, order=1)
g = tt(kd)
buzz = lp(signal.sawtooth(2 * np.pi * 100 * g) + 0.5 * signal.square(2 * np.pi * 50 * g), 1400) + 0.6 * np.sin(2 * np.pi * 100 * g)
add(fades(buzz * flick ** 2, 0.02, 0.03), 13.4, gain=0.07, rev=0.2)
drops = np.abs(np.diff(flick[::SR // 24]))
for j, dv in enumerate(drops):
    if dv > 0.12:
        cr = hp(noise(0.05), 1800) * np.exp(-tt(0.05) / 0.01)
        add(cr, 13.4 + (j + 1) / 24, pan=rng.uniform(-.2, .2), gain=0.08 * min(1, dv * 3), rev=0.2)

# 7) "One bad day." -> riser that cuts dead on "Not anymore." -> heavy hit.
rd = 2.17
g = tt(rd)
p = g / rd
riser = 0.6 * norm(sweep(noise(rd), 300, 7000, q=1.0, shape=lambda x: x ** 1.6)) * p ** 2.2
riser += 0.5 * np.sin(glide(90, 520, rd, shape=lambda x: x ** 1.8)) * p ** 2.5
riser += 0.25 * np.sin(glide(135, 780, rd, shape=lambda x: x ** 1.8)) * p ** 2.5
add(fades(riser, 0.05, 0.004), 15.0, gain=0.42, rev=0.3)
add(boom(4.0, 75, 26, 1.5, crack=0.6, click=0.6), 17.2, gain=0.95, rev=0.9)
add(metal(62, 3.5, 1.4), 17.2, gain=0.1, rev=1.0)

# 8) Ignite: two key beams fly in from left and right, meet at the door, the vault powers on.
bt0, bd_ = 18.8 + 0.25, 1.05
g = tt(bd_)
q = 1 - (1 - g / bd_) ** 3  # outCubic, like the beams
for side in (-1, 1):
    ph = glide(160, 1250, bd_, shape=lambda x: 1 - (1 - x) ** 3) + (0.0 if side < 0 else 0.7)
    beam = np.sin(ph + 1.2 * np.sin(ph * 2.01)) * (0.3 + 0.7 * q)
    beam += 0.35 * hp(noise(bd_), 4000) * q
    add(fades(beam, 0.03, 0.01), bt0, pan=side * (1 - 0.85 * q), gain=0.13, rev=0.4)
hit = 18.8 + 1.3
add(boom(4.5, 85, 28, 1.6, crack=0.8, click=0.7), hit, gain=1.0, rev=1.0)
add(metal(98, 4.0, 1.8), hit, gain=0.16, rev=1.0)
fl = tt(0.7)
add(hp(noise(0.7), 3000) * np.exp(-fl / 0.12), hit, gain=0.22, rev=0.8)
g = tt(1.45)
power = sum(a * np.sin(2 * np.pi * f * g + k) for k, (f, a) in enumerate([(110, 1), (110.6, .6), (165, .5), (220, .35), (330, .15)]))
add(fades(power * np.minimum(1, g / 0.35), 0.01, 0.03), hit + 0.05, gain=0.07, rev=0.4)
ring = np.sin(glide(880, 1760, 0.9, shape=lambda x: x ** 0.5)) * np.sin(np.pi * np.linspace(0, 1, int(0.9 * SR))) ** 2
add(ring, 18.8 + 1.6, gain=0.03, rev=0.9)

# 9) The exit path shoots out to the horizon.
ed = 1.9
g = tt(ed)
zoom = 0.7 * norm(sweep(noise(ed), 5000, 260, q=1.2, shape=lambda x: 1 - (1 - x) ** 2)) * np.exp(-g / 0.7)
zoom += 0.5 * np.sin(glide(700, 110, ed, shape=lambda x: 1 - (1 - x) ** 2)) * np.exp(-g / 0.5)
add(fades(zoom, 0.01, 0.08), 24.8 + 0.1, gain=0.35, rev=0.6)
g = tt(1.95)
add(fades(sum(a * np.sin(2 * np.pi * f * g) for f, a in [(110, 1), (165, .5), (220, .3)]), 0.05, 0.03), 24.82, gain=0.05)

# 10) Withdraw it. Recover it. Watch it. Three hits, each a little higher.
for at, f0, extra in [(26.8, 115, 0), (28.0, 130, 0), (29.2, 150, 1)]:
    add(boom(1.2, f0, f0 / 2.4, 0.22, crack=0.45, click=0.6), at, gain=0.6, rev=0.5)
    add(metal(f0 * 2, 1.2, 0.35), at, gain=0.05, rev=0.6)

# 11) Aerial (32.8-34.8): wide air, the vault humming below.
ad = 2.0
g = tt(ad)
air = (norm(bp(noise(ad), 1500, 6500)), norm(bp(noise(ad), 1500, 6500)))
env = np.sin(np.pi * g / ad) ** 0.6
add((air[0] * env, air[1] * env), 32.8, gain=0.035, rev=0.3)
add(fades(sum(a * np.sin(2 * np.pi * f * g) for f, a in [(110, 1), (165, .5), (220, .3)]), 0.05, 0.03), 32.8, gain=0.05)

# 12) "The quantum shift is here." -> a reversed bell swells into the end card, then the final hit and bell.
CHORD = [220.0, 329.6, 440.0, 554.4]
sd = 2.55
swell = bell(CHORD, sd, decay=1.1)[::-1]
swell += 0.4 * norm(sweep(noise(sd), 400, 9000, q=1.0, shape=lambda x: x ** 2)) * (tt(sd) / sd) ** 3
add(fades(norm(swell), 0.3, 0.004), 37.4 - sd, gain=0.22, rev=0.6)
add(boom(4.6, 68, 26, 1.7, crack=0.5, click=0.5), 37.4, gain=0.9, rev=1.0)
add(norm(bell(CHORD, 4.6, decay=1.8)), 37.42, gain=0.2, rev=1.0)
add(chime(1760) * 0.6, 37.4 + 2.3, pan=0.1, gain=0.04, rev=0.9)   # the URL line


# ---------- reverb + master ----------
def ir(seconds=3.6, seed=0):
    r = np.random.default_rng(seed)
    g = tt(seconds)
    x = r.standard_normal(len(g)) * np.exp(-g * 6.9 / seconds)
    x = lp(x, 5200)
    x[:int(0.018 * SR)] = 0  # pre-delay
    return x / np.sqrt(np.sum(x ** 2))


wetL = signal.fftconvolve(RL, ir(3.6, 1))[:N]
wetR = signal.fftconvolve(RR, ir(3.6, 2))[:N]
out = np.stack([L + 0.55 * wetL, R + 0.55 * wetR], axis=1)
out = signal.sosfilt(sos('highpass', 24), out, axis=0)
out /= np.max(np.abs(out))
out = np.tanh(1.6 * out) / np.tanh(1.6)  # gentle saturation on the big hits
out *= np.interp(np.arange(N) / SR, [0, 41.3, 42], [1, 1, 0])[:, None]
out *= 0.89 / np.max(np.abs(out))

pcm = (out * 32767).astype('<i2')
with wave.open(sys.argv[1] if len(sys.argv) > 1 else 'sfx09.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes(pcm.tobytes())
print('ok', out.shape)
