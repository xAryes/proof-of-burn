# The film with everybody in it: 14 cards, 17 beats. pose(t), t in 0..1.
# Colours move behind the glass. From beat 3 one person comes through on every beat and flies past the camera.
# The main card comes on 6. On 7 the other 13 turn around it, half of the ring behind the glass.
# The words (words.json) come through the glass too, each on its beat. Light and camera jump a little on every beat.
# It turns over on 9, everyone sinks back, and the name comes out on 13.
import json, math, os
from mathutils import Euler, Vector
from motion import BEAT, SEC, FPS, LEN, NAME, spring, track, ramp
N = 14
SOLO, BACK = [5, 13, 2], 2                 # who comes through alone, on beats 3, 4 and 5 (order of components/people.js), and who shows the back
B = lambda b: b * BEAT
ALL_WORDS = json.load(open(os.path.join(os.path.dirname(__file__), 'words.json'))); WORDS = ALL_WORDS['crew']
MAIN_IN, MAIN_TURN, RING_OUT, MAIN_OUT = B(6) - .36, B(8.9) - .42, B(9.95), B(10.35)
wave = lambda s, hz, o=0: math.sin(math.tau * hz * s + o)
quat = lambda p, y, r: Euler((math.radians(p), math.radians(y), math.radians(r)), 'XYZ').to_quaternion()
smooth = lambda v: (lambda k: k * k * (3 - 2 * k))(min(1, max(0, v)))

LOW = -.36                                 # the cards sit a little low while there are words above them
hits = lambda s, first, last, fall: sum(math.exp(-(s - B(b)) * fall) * min(1, (s - B(b) + .03) / .03) for b in range(first, last + 1) if s > B(b) - .03)

def main(s):
    z = track(s, -3.4, (MAIN_IN, 1.5, .8, .74), (B(7) - .2, 1.75, .8, .7), (MAIN_OUT, -3.5, .4, 1), (B(10.9), -7.5, .6, 1))              # far enough to end up behind the light
    yaw = track(s, -40, (MAIN_IN, 8, .75, .64), (MAIN_TURN, 188, .62, .72), (MAIN_OUT, 172, .4, 1)) + 4 * wave(s, .27, .4)
    pitch = track(s, 14, (MAIN_IN, -5, .6, .6), (MAIN_TURN, 4, .5, .6), (MAIN_OUT, -4, .4, 1)) + 1.2 * wave(s, .2, 1)
    roll = track(s, -14, (MAIN_IN, 3, .6, .6), (MAIN_TURN, -3, .5, .6), (MAIN_OUT, 5, .4, 1))
    size = track(s, .88, (B(7) - .15, .72, 1.1, .6), (B(9.6), .94, .55, .9))
    return Vector((0, track(s, -.6, (MAIN_IN, LOW, .7, .7), (B(7) - .15, 0, .9, .7)), z)), quat(pitch, yaw, roll), size

def ring(s, i):
    """the place of card i (1..13) on the ring, which moves one place on every beat"""
    turn = sum(spring(s - (B(b) - .12), 1.5, .72) for b in range(7, 13)) * math.tau / 13 + .16 * (s - B(7))
    a = math.tau * (i * 5 % 13) / 13 - turn
    c, n = math.cos(a), math.sin(a)
    # all face the same way and neighbours sit at different depths, so they never cut through each other
    slot = i * 5 % 13; step = -.42 if slot == 12 else .42 if slot % 2 else 0
    h = min(1, max(0, (s - B(7.9) - slot * B(.13)) / .5)); hop = math.sin(math.pi * h) ** 2     # it turns over, one after another, with a small jump
    p = Vector((1.52 * c, (1.92 if n > 0 else 1.78) * n + .04, .45 - 1.3 * n + .25 * c + step + .55 * hop))
    return p, (-3, 7 * wave(s, .3) + 180 * smooth(h) + (180 if i % 2 else 0), -8 * c), 1 - .12 * hop

def other(s, i):
    k = i * 2.399
    home = Vector((3.9 * math.cos(k), 4.2 * math.sin(k), -3.2 - .4 * (i % 3)))                 # where it waits, behind the glass and out of sight
    p, (px, py, pz), size, late = home, (10 * wave(s, .15, k), 25 * wave(s, .12, k), 14 * wave(s, .1, k * 3)), .6, .012 * i
    if i in SOLO:
        n = SOLO.index(i); at = B(3 + n) - .33; go = B(4 + n) - .27; side = -1 if n % 2 else 1
        if n > 1: late = .3                                                                  # still flying past the camera on 7
        if n > 1 or s < go + 1:                                                             # after that it is far out of the picture, and waits with the others
            q = spring(s - at, .95, .72)
            wait = Vector((.25 * wave(s, .2), .1 + .2 * wave(s, .16, 1), ramp(s, (0, -3.6), (B(3), -2.5)))) if n == 0 else Vector((-1.2 * side, -.9 * side, -4.6))
            p = wait.lerp(Vector((0, LOW + .03 * side, 1.5)), q); size = .88 if n == 0 else .72 + .16 * min(1, q)
            px, py, pz = 9 - 14 * q, track(s, (-28 if n == 0 else -75) * side, (at, 9 * side, .9, .66)) + (180 if n == BACK else 0), track(s, (-10 if n == 0 else 20 * side), (at, -4 * side, .9, .62))
            x = spring(s - go, .72, .95); p = p + Vector((3.9 * side, -.9 * side, 3.4)) * x; py += 62 * side * x; pz -= 22 * side * x
    r = spring(s - (B(7) - .3 + late), .72, .8); q, (rx, ry, rz), k = ring(s, i)
    p = p.lerp(q, r); size += (.345 * k - size) * r; px += (rx - px) * r; py += (ry - py) * r; pz += (rz - pz) * r
    d = spring(s - (RING_OUT + .02 * (i * 5 % 13)), .5, 1)
    p = p.lerp(Vector((q.x * .8, q.y * .8, -7.5)), d)
    return p, quat(px, py, pz), size

def word(w, s):
    at, out = B(w['at']) - .3, B(w['out']) - .34
    near = track(s, .3, (B(3) - .3, 1.35, .9, .7))                                            # a step closer on the first big beat
    z = track(s, -2, (at, 0, 1.05, .8), (out, -2.4, .95, 1)) + near
    return z, ramp(s, (at, 0), (at + .3, 1), (out + .02, 1), (out + .2, 0)) * w['level']

def pose(t):
    s = t * SEC
    cards = [main(s)] + [other(s, i) for i in range(1, N)]
    deep = 1 - smooth((s - B(6.6)) / .3) * (1 - smooth((s - B(10.2)) / .5))                    # 1: very shallow focus, 0: the ring is all in focus
    return dict(cards=cards, words=[word(w, s) for w in WORDS], cam=(.1 * wave(s, .13), 0, -.16 * hits(s, 3, 7, 7) - .1 * hits(s, 8, 10, 7) + ramp(s, (0, 12.1), (B(3), 11.6), (B(6.5), 11.3), (B(7.6), 12.1), (B(10.4), 11.5), (SEC, 11.8))),
        tilt=track(s, 0, (B(7) - .2, -5, .5, .8), (B(9), 3, .35, 1), (MAIN_OUT, 0, .4, 1)),
        focus=ramp(s, (0, 0), (.6, .1), (1.2, .35), (B(3) - .3, .35), (B(3), 1.45), (B(6.6), 1.5), (B(7), 1.6), (MAIN_OUT, 1.6), (MAIN_OUT + .7, 0)), stop=.34 + .75 * (1 - deep),
        wall=(1 + .75 * hits(s, 3, 10, 5) * (s < B(11))) * ramp(s, (0, .05), (1.4, 1), (B(3) + .6, .6), (MAIN_OUT - .1, .6), (MAIN_OUT + .6, 1), (NAME + .8, .3), (SEC - 1.1, .3), (SEC - .1, 0)),
        studio=(1 + .16 * hits(s, 3, 10, 6) * (s < B(11))) * ramp(s, (.1, 0), (1.3, 1), (MAIN_OUT + .3, 1), (MAIN_OUT + 1.35, 0)),
        title=(track(s, -2.6, (NAME, .5, .5, .9)), ramp(s, (NAME, 0), (NAME + .75, 1), (SEC - 1.2, 1), (SEC - .15, 0))),
        phase=s * .62)
