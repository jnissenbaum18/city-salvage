"""Ten game sounds, three versions each, made from nothing but maths. No samples, so no license.
A = natural, B = sci-fi, C = playful. Run: python make_effects.py  -> out/*.wav and *.mp3"""
import numpy as np, os, subprocess
from scipy.signal import butter, sosfilt, fftconvolve
from scipy.io import wavfile
SR = 44100
rng = np.random.default_rng(7)
T = lambda s: np.arange(int(s * SR)) / SR

def sweep(f0, f1, s, bend=1.0):
    """A pitch that moves from f0 to f1. bend < 1 moves early."""
    x = np.linspace(0, 1, int(s * SR)) ** bend
    return f0 * (f1 / f0) ** x

def osc(f, s=None, shape='sine'):
    f = np.full(int(s * SR), float(f)) if np.isscalar(f) else f
    p = np.cumsum(f) / SR
    if shape == 'sine': return np.sin(2 * np.pi * p)
    if shape == 'tri': return 2 * np.abs(2 * (p % 1) - 1) - 1
    # few enough harmonics that nothing folds back as a false tone
    top = max(1, min(40, int(SR * .42 / f.max())))
    ks = range(1, top + 1) if shape == 'saw' else range(1, top + 1, 2)
    return sum(np.sin(2 * np.pi * k * p) / k for k in ks) * .6

def noise(s): return rng.uniform(-1, 1, int(s * SR))
def filt(x, kind, f, order=2): return sosfilt(butter(order, f, kind, fs=SR, output='sos'), x)
def low(x, f): return filt(x, 'low', f)
def high(x, f): return filt(x, 'high', f)
def band(x, a, b): return filt(x, 'band', [a, b])

def env(x, attack=.002, fall=.1, hold=0.0):
    """Rises, holds, dies away. fall = seconds until it is about a third as loud."""
    t = np.arange(len(x)) / SR
    e = np.minimum(1, t / max(attack, 1e-4)) * np.exp(-np.maximum(0, t - attack - hold) / fall)
    tail = min(len(x), int(.01 * SR))
    e[-tail:] *= np.linspace(1, 0, tail)
    return x * e

def ring(f, s, partials, fall):
    """Struck metal, glass or wood: partials are (times f, loudness, how long)."""
    t = T(s)
    return sum(l * np.sin(2 * np.pi * f * m * t + rng.uniform(0, 6)) * np.exp(-t / (fall * d)) for m, l, d in partials) * np.minimum(1, t / .001)

BLADE = [(1, 1, 1), (2.76, .8, .8), (5.4, .6, .55), (8.93, .4, .35), (11.3, .25, .25)]
BELL = [(1, 1, 1), (2, .6, .7), (3.01, .35, .5), (4.2, .25, .35), (5.4, .12, .2)]
WOOD = [(1, 1, 1), (2.57, .4, .5), (4.6, .2, .3)]
ANVIL = [(1, 1, 1), (1.52, .7, .9), (2.31, .6, .7), (3.87, .5, .5), (5.12, .3, .3)]

def fm(f, s, ratio, deep, fall_deep):
    t = T(s)
    return np.sin(2 * np.pi * f * t + deep * np.exp(-t / fall_deep) * np.sin(2 * np.pi * f * ratio * t))

def mix(*parts):
    """parts: (sound, starts at, loudness)"""
    n = max(len(x) + int(at * SR) for x, at, _ in parts)
    out = np.zeros(n)
    for x, at, loud in parts:
        i = int(at * SR); out[i:i + len(x)] += x * loud
    return out

def room(x, s=.5, wet=.2, bright=5000):
    ir = low(noise(s), bright) * np.exp(-T(s) / (s / 5)); ir /= np.sqrt((ir ** 2).sum())
    w = fftconvolve(x, ir); dry = np.concatenate([x, np.zeros(len(w) - len(x))])
    return dry + w * wet

def echo(x, gap, times=3, keep=.45): return mix(*[(x, gap * i, keep ** i) for i in range(times + 1)])
def drive(x, much): return np.tanh(x / np.abs(x).max() * much)
N = lambda name: 440 * 2 ** (({'C':-9,'D':-7,'E':-5,'F':-4,'G':-2,'A':0,'B':2}[name[0]] + (1 if '#' in name else -1 if 'b' in name else 0) + 12 * (int(name[-1]) - 4)) / 12)

def horn(f, s, bright=5):
    """A soft brass tone: it opens up as it gets louder."""
    t = T(s); up = np.minimum(1, t / .07) * np.minimum(1, (s - t) / .12)
    wob = 1 + .004 * np.sin(2 * np.pi * 5.2 * t) * np.minimum(1, t / .4)
    p = np.cumsum(f * wob) / SR
    return sum(np.sin(2 * np.pi * k * p) / k ** (2.1 - 1.1 * up * bright / 6) for k in range(1, 13) if f * k < 12000) * up * .5

def boom(s, f0, f1, fall): return env(osc(sweep(f0, f1, s, .35)), .003, fall)

# ---------------------------------------------------------------- the sounds
S = {}
# 1 sword hit
S['sword', 'A'] = room(mix((ring(1150, .6, BLADE, .13), .004, .5), (ring(1490, .5, BLADE, .08), .012, .3), (env(high(noise(.05), 2500), .001, .01), 0, .9), (env(band(noise(.12), 180, 700), .001, .03), .005, 1.3)), .3, .15)
S['sword', 'B'] = room(mix((env(drive(osc(sweep(1700, 190, .28, .4), shape='saw'), 3), .001, .07), 0, .5), (env(fm(420, .4, 1.41, 9, .05), .001, .1), .005, .6), (env(high(noise(.08), 3500), .001, .02), 0, .8), (boom(.2, 180, 60, .05), 0, .9)), .3, .15)
S['sword', 'C'] = mix((ring(780, .45, ANVIL, .11), .006, .6), (boom(.18, 300, 110, .05), 0, 1), (env(noise(.03), .001, .006), 0, .6), (env(osc(sweep(900, 1500, .12)), .005, .04), .05, .18))
# 2 arrow: the string, then the flight
S['arrow', 'A'] = mix((env(osc(sweep(190, 120, .16), shape='tri'), .001, .035), 0, .7), (env(high(noise(.02), 2000), .001, .005), 0, .5), (env(band(noise(.3), 1800, 5500), .05, .06), .02, .9))
S['arrow', 'B'] = room(mix((env(osc(sweep(2600, 320, .2, .55), shape='saw'), .001, .06), 0, .45), (env(osc(sweep(1300, 160, .22, .5)), .001, .07), 0, .7), (env(high(noise(.05), 4000), .001, .012), 0, .4)), .25, .15)
S['arrow', 'C'] = mix((env(osc(sweep(260, 620, .11, .7), shape='tri'), .002, .05), 0, .8), (env(band(noise(.2), 2500, 7000), .03, .04), .03, .5), (env(osc(np.interp(T(.22), [0, .22], [420, 380]) * (1 + .12 * np.sin(2 * np.pi * 28 * T(.22)))), .002, .05), .05, .3))
# 3 explosion
def rumble(s, top, fall): return env(low(noise(s), top) * 4, .004, fall)
S['explosion', 'A'] = room(mix((env(noise(.06), .001, .012), 0, 1), (rumble(1.5, 420, .3), 0, 1.3), (boom(.9, 120, 32, .25), 0, 1.5), (env(band(noise(1.1), 900, 3500) * (rng.random(int(1.1 * SR)) > .995) * 6, .05, .3), .12, 1)), .9, .35, 2500)
S['explosion', 'B'] = room(mix((env(osc(sweep(80, 900, .16, 2), shape='saw'), .1, .05), 0, .35), (boom(1.1, 260, 28, .28), .14, 1.7), (env(drive(low(noise(1.0), 1500), 4), .002, .16), .14, .7), (env(fm(70, 1.2, 1.5, 7, .3), .002, .35), .14, .7)), .9, .3, 4000)
S['explosion', 'C'] = mix((boom(.5, 340, 45, .13), 0, 1.6), (env(low(noise(.45), 1300) * 2, .002, .08), 0, .9), (ring(520, .35, ANVIL, .06), .16, .25), (ring(690, .3, ANVIL, .05), .26, .2), (ring(610, .3, ANVIL, .05), .33, .14))
# 4 building placed
S['building', 'A'] = room(mix((boom(.3, 150, 62, .07), 0, 1.4), (env(low(noise(.2), 900), .001, .04), 0, 1.4), (ring(330, .25, WOOD, .05), .01, .6), (ring(410, .2, WOOD, .04), .11, .5), (ring(390, .2, WOOD, .04), .2, .35)), .3, .2)
S['building', 'B'] = room(mix((env(low(osc(sweep(70, 210, .28), shape='saw'), 1500), .05, .2), 0, .5), (boom(.3, 190, 55, .08), .26, 1.4), (ring(840, .5, ANVIL, .1), .26, .3), (env(osc(N('E5'), .3), .003, .08), .33, .3), (env(osc(N('B5'), .35), .003, .1), .41, .3)), .4, .2)
S['building', 'C'] = mix((env(osc(sweep(210, 95, .13)), .001, .05), 0, 1.3), (ring(540, .2, WOOD, .04), 0, .7), (ring(980, .3, ANVIL, .06), .13, .45), (ring(1310, .4, ANVIL, .08), .25, .45))
# 5 Unit trained
S['trained', 'A'] = room(mix((horn(N('G4'), .16), 0, .8), (horn(N('C5'), .42), .15, .9), (horn(N('E4'), .42), .15, .5), (boom(.2, 140, 80, .05), .15, .8)), .6, .3)
S['trained', 'B'] = room(mix(*[(env(low(osc(N(n), .3, 'square'), 3200), .003, .07), .075 * i, .5) for i, n in enumerate(['C5', 'G5', 'D6'])], (env(high(noise(.25), 5000), .1, .05), .1, .25), (env(osc(sweep(90, 130, .3)), .01, .1), 0, .7)), .4, .25)
S['trained', 'C'] = mix((env(band(noise(.05), 250, 900), .001, .015), 0, 1.6), (env(band(noise(.05), 250, 900), .001, .015), .12, 1.6), (env(low(osc(sweep(N('G4'), N('C5'), .2, .4), shape='square'), 1800), .01, .09), .22, .55), (ring(N('C6'), .3, WOOD, .06), .24, .3))
# 6 gold earned
S['gold', 'A'] = room(mix((ring(2350, .5, BLADE[:4], .09), 0, .5), (ring(3140, .5, BLADE[:4], .11), .07, .5), (env(high(noise(.02), 5000), .001, .005), 0, .4)), .25, .12, 9000)
S['gold', 'B'] = room(mix((env(fm(N('B5'), .15, 2, 2, .04), .001, .04), 0, .6), (env(fm(N('F#6'), .45, 2, 2, .06), .001, .12), .07, .6), (env(osc(sweep(4000, 7500, .2)), .02, .05), .08, .1)), .3, .2, 9000)
S['gold', 'C'] = mix((env(osc(sweep(500, 1050, .06)), .002, .03), 0, .8), (ring(2093, .35, BELL, .08), .05, .55), (ring(2637, .4, BELL, .1), .12, .5))
# 7 Level-up
S['level', 'A'] = room(mix((horn(N('C4'), .2), 0, .7), (horn(N('E4'), .2), .16, .7), (horn(N('G4'), .2), .32, .8), (horn(N('C5'), .9, 6), .48, .9), (horn(N('E4'), .9), .48, .5), (horn(N('G4'), .9), .48, .5), (env(high(noise(1.0), 6000), .02, .3), .48, .3), (boom(.4, 110, 65, .15), .48, 1)), 1.0, .35)
S['level', 'B'] = room(echo(mix(*[(env(low(osc(N(n), .5, 'saw'), 4200), .004, .13), .08 * i, .45) for i, n in enumerate(['C4', 'G4', 'C5', 'D5', 'G5', 'C6'])], (env(osc(sweep(200, 1800, .5, 1.4)), .3, .1), 0, .2), (env(osc(N('C3'), .9, 'tri'), .01, .3), .4, .8)), .16, 2, .35), .9, .3, 8000)
S['level', 'C'] = mix(*[(ring(N(n), .5, WOOD, .09), .09 * i, .7) for i, n in enumerate(['G4', 'C5', 'E5', 'G5'])], (ring(N('C6'), 1.0, BELL, .28), .45, .7), (ring(N('E6'), .9, BELL, .22), .45, .35), (env(osc(sweep(300, 900, .14)), .01, .06), .38, .4))
# 8 chest opening
def creak(s, a, b): return env(band(osc(sweep(a, b, s) * (1 + .05 * np.sin(2 * np.pi * 7 * T(s))), shape='saw'), 400, 2600), .06, .3) * (.5 + .5 * np.abs(np.sin(2 * np.pi * 19 * T(s))))
def shimmer(notes, gap, fall, kind=BELL): return mix(*[(ring(N(n), fall * 5, kind, fall), gap * i, .5) for i, n in enumerate(notes)])
S['chest', 'A'] = room(mix((ring(700, .15, ANVIL, .03), 0, .7), (boom(.15, 170, 90, .04), 0, .7), (creak(.42, 90, 150), .1, .5), (shimmer(['G5', 'B5', 'D6', 'G6'], .07, .2), .45, .6)), .8, .3, 8000)
S['chest', 'B'] = room(mix((env(high(noise(.5), 2500), .02, .14), 0, .7), (env(low(osc(sweep(60, 240, .5), shape='saw'), 900), .1, .2), 0, .6), (env(osc(N('E5'), .1, 'square'), .002, .03), .38, .15), (mix(*[(env(osc(N(n), 1.0, 'tri'), .12, .3), .06 * i, .35) for i, n in enumerate(['E4', 'B4', 'F#5', 'G#5'])]), .45, 1), (shimmer(['B5', 'E6', 'B6'], .08, .15), .5, .3)), .9, .35, 8000)
S['chest', 'C'] = mix((env(osc(sweep(320, 180, .06)), .001, .03), 0, 1), (env(osc(sweep(180, 760, .28, 1.3), shape='tri'), .02, .15), .08, .6), (ring(N('C6'), .25, WOOD, .06), .38, .5), (shimmer(['E6', 'G6', 'C7'], .06, .12), .44, .7))
# 9 wave warning
S['wave', 'A'] = room(mix((horn(N('D3'), 1.0, 6), 0, 1), (horn(N('A2'), 1.0, 6), 0, .8), (horn(N('Eb3'), 1.1, 6), .95, 1), (horn(N('A2'), 1.1, 6), .95, .8), (boom(.8, 95, 45, .25), 0, 1.4), (boom(.8, 95, 45, .25), .95, 1.4)), 1.2, .4, 3000)
S['wave', 'B'] = room(mix(*[(env(low(osc(sweep(58, 87, .75, .6), shape='saw') + osc(sweep(58.7, 88, .75, .6), shape='saw'), 1100), .08, .3, .25), .8 * i, .9) for i in range(2)], (boom(1.2, 80, 30, .4), 0, 1), (env(band(noise(1.6), 300, 1200), .8, .3), 0, .25)), 1.0, .3, 3000)
S['wave', 'C'] = room(mix(*[(env(low(osc(N('D3') * (1 + .03 * np.sin(2 * np.pi * 6 * T(.34))), shape='square'), 1400), .015, .12, .1), .38 * i, .6) for i in range(2)], (env(low(osc(sweep(N('F3'), N('D3'), .8, 2) * (1 + .03 * np.sin(2 * np.pi * 6 * T(.8))), shape='square'), 1400), .02, .25, .3), .76, .7), *[(boom(.25, 130, 60, .07), .38 * i, 1.3) for i in range(3)]), .5, .2, 3000)
# 10 base under attack
S['attack', 'A'] = room(mix(*[(ring(N('A4'), .7, ANVIL, .22), .21 * i, .7) for i in range(4)], *[(env(high(noise(.02), 3000), .001, .004), .21 * i, .4) for i in range(4)]), .6, .25)
S['attack', 'B'] = room(mix(*[(env(low(osc(np.where((T(.3) % .3) < .15, N('B4'), N('F4')), shape='square'), 2600), .004, .3, .25), .33 * i, .5) for i in range(3)], *[(boom(.2, 110, 60, .06), .33 * i, .9) for i in range(3)]), .5, .2)
S['attack', 'C'] = mix(*[(env(low(osc(sweep(380, 760, .17, .7), shape='tri'), 3000), .01, .12), .2 * i, .8) for i in range(4)], *[(ring(900, .15, WOOD, .03), .2 * i, .45) for i in range(4)])

os.makedirs('out', exist_ok=True)
QUIET = {'arrow': .55, 'gold': .6, 'sword': .8, 'building': .8, 'trained': .8}
for (name, v), x in S.items():
    x = high(x, 28)
    live = np.nonzero(np.abs(x) > np.abs(x).max() * .003)[0][-1]; x = x[:live + 1]
    k = min(len(x), int(.03 * SR)); x[-k:] *= np.linspace(1, 0, k)
    # equally loud where each is loudest, then never over the top
    p = np.sqrt(np.convolve(x ** 2, np.ones(4410) / 4410, 'same').max())
    x = x * (.2 / p); x = np.tanh(x * 1.0) if np.abs(x).max() > .9 else x
    x = x * QUIET.get(name, 1); x = np.clip(x, -.97, .97)
    wavfile.write(f'out/{name}-{v}.wav', SR, (x * 32767).astype(np.int16))
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f'out/{name}-{v}.wav', '-b:a', '128k', f'out/{name}-{v}.mp3'], check=True)
    sp = np.abs(np.fft.rfft(x)) ** 2; fr = np.fft.rfftfreq(len(x), 1 / SR)
    print(f'{name:10}{v} {len(x)/SR:5.2f}s peak {np.abs(x).max():.2f} rms {np.sqrt((x**2).mean()):.3f} middle pitch {(sp*fr).sum()/sp.sum():6.0f} Hz')
