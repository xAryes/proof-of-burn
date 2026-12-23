# The film's sound: your song, muffled while the card is behind the glass, open while it is in front.
#   uv run --with numpy,scipy,soundfile,pyloudnorm render/sound.py <song.wav> <second where the drop lands> <out.wav> [open]
# 'open': the glass leaves on beat 3 for good, as in scripts/films.mjs.
# The song file stays on your machine. Check that you may use it before you post.
import sys, numpy as np, soundfile as sf, pyloudnorm
from scipy.signal import butter, sosfiltfilt
song, drop, out = sys.argv[1], float(sys.argv[2]), sys.argv[3]
STAYS = 'open' in sys.argv[4:]
BEAT, SEC = 60 / 87.4, 700 / 60
x, sr = sf.read(song, always_2d=True)
n, pad = int(SEC * sr), sr
a = int((drop - 3 * BEAT) * sr)
if a < pad or a + n + pad > len(x): sys.exit('The drop is too close to the start or the end of the song.')
x = x[a - pad:a + n + pad]
low = lambda hz: sosfiltfilt(butter(2, hz, fs=sr, output='sos'), x, axis=0)[pad:pad + n]
deep, open_ = low(260) * 1.25, x[pad:pad + n]
t = np.arange(n) / sr
def ramp(*k): return np.interp(t, [p[0] for p in k], [p[1] for p in k])
ease = lambda v: v * v * (3 - 2 * v)
# 0 behind the glass, 1 in front: opens on beat 3, closes on 11, opens again with the name on 13
g = ease(ramp((3 * BEAT - .16, 0), (3 * BEAT - .01, 1)) if STAYS else ramp((3 * BEAT - .16, 0), (3 * BEAT - .01, 1), (11 * BEAT - .15, 1), (11 * BEAT + .35, 0), (12 * BEAT + .2, 0), (13 * BEAT, .8)))[:, None]
y = deep * (1 - g) + open_ * g
y *= ease(ramp((0, 0), (.9, 1), (SEC - 1.5, 1), (SEC - .05, 0)))[:, None]
y *= 10 ** ((-14.5 - pyloudnorm.Meter(sr).integrated_loudness(y)) / 20)
y *= min(1, .79 / np.abs(y).max())   # -14.5 LUFS, peaks under -2 dB
sf.write(out, y, sr, subtype='PCM_24')
