# The film, second by second. pose(t), t in 0..1.
# Black. Light rises behind frosted ribbed glass, a card comes up to it out of the blur, goes through
# in one piece, shows its front, turns, sinks back until it is only a glow, and the name comes out last.
# Every move is a spring given a new target, so the card has weight.
import math
from mathutils import Euler
# Cut to music: 17 beats at 87.4 a minute.
BEAT = 60 / 87.4
FPS, SEC = 60, 17 * BEAT
# when each move starts, so that it lands on its beat: through the glass on 3, edge on at 7, back in on 11, the name out on 13
IN, TURN, OUT, NAME = 1.437, 4.435, 7.075, 7.956
LEN = int(FPS * SEC)

def spring(s, f, z):
    if s <= 0: return 0.0
    w = math.tau * f
    if z >= .999: return 1 - math.exp(-w * s) * (1 + w * s)
    wd = w * math.sqrt(1 - z * z)
    return 1 - math.exp(-z * w * s) * (math.cos(wd * s) + z * w / wd * math.sin(wd * s))

def track(s, start, *steps):
    """steps: (time, target, frequency in Hz, damping)"""
    v = prev = start
    for at, to, f, z in steps: v += (to - prev) * spring(s - at, f, z); prev = to
    return v

def ramp(s, *keys):
    """eased straight lines between (time, value)"""
    if s <= keys[0][0]: return keys[0][1]
    for (a, x), (b, y) in zip(keys, keys[1:]):
        if s <= b: k = (s - a) / (b - a); return x + (y - x) * k * k * (3 - 2 * k)
    return keys[-1][1]

def pose(t):
    s = t * SEC
    w = lambda hz, o=0: math.sin(math.tau * hz * s + o)
    z     = track(s, -3.5, (.0, -2.5, .22, 1), (IN, 1.45, .5, .74), (OUT, -3.5, .36, 1))
    yaw   = track(s, -30, (.3, -8, .3, 1), (IN + .25, 9, .5, .62), (TURN, 189, .56, .74), (OUT - .05, 172, .4, 1)) + 4 * w(.27, .4)
    pitch = track(s, 10, (IN + .1, -8, .5, .6), (IN + 1.5, -3, .4, .8), (TURN + .05, 4, .5, .6), (OUT - .05, -4, .4, 1)) + 1.2 * w(.2, 1)
    roll  = track(s, -10, (IN + .1, 2.5, .5, .65), (TURN + .05, -2.5, .5, .6), (OUT - .05, 5, .4, 1)) + .7 * w(.3)
    y     = track(s, -.25, (IN, .02, .5, .65), (OUT, .1, .4, 1))
    rot = Euler((math.radians(pitch), math.radians(yaw), math.radians(roll)), 'XYZ').to_quaternion()
    return dict(loc=(0, y, z), rot=rot, cam=(0, 0, ramp(s, (0, 11.9), (5.5, 11.25), (SEC, 11.7))), focus=max(0, z),
        wall=ramp(s, (0, .05), (1.4, 1), (2.8, .6), (OUT - .2, .6), (OUT + .7, 1), (NAME + .8, .3), (SEC - 1.1, .3), (SEC - .1, 0)),   # the light behind the glass
        studio=ramp(s, (.1, .0), (1.4, 1), (OUT + .35, 1), (OUT + 1.5, 0)),                                                           # the light on the card
        title=(track(s, -2.6, (NAME, .5, .5, .9)), ramp(s, (NAME, 0), (NAME + .75, 1), (SEC - 1.2, 1), (SEC - .15, 0))),               # depth, brightness
        phase=s * .62)
