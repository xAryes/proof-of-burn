# Four more films in the same room as crew.py: wall, deal, close and solo. Same start, same end, a different middle.
# All: light and colour behind the glass, words on 1, everything comes through on 3, sinks back after 10, the name on 13.
#   wall   everybody at once, in rows that slide on the beat; they turn over on 7 and fly past the camera on 9
#   deal   one card thrown on the pile every half beat, then yours
#   close  the back of your card, from very near: a cut on 4, 5, 6 and 6.5
#   solo   your card alone, a new angle and a new number every two beats
import math
from mathutils import Euler, Vector
from motion import BEAT, SEC, NAME, spring, track, ramp
from crew import ALL_WORDS, B, LOW, hits, quat, smooth, wave, word

OUT = B(10.35)
near = lambda s, b, lead=.33: B(b) - lead
def light(s, base=.6):
    """the wall of light: comes up from black, jumps on the beat, goes down for the name"""
    return (1 + .75 * hits(s, 3, 10, 5) * (s < B(11))) * ramp(s, (0, .05), (1.4, 1), (B(3) + .6, base), (OUT - .1, base), (OUT + .6, 1), (NAME + .8, .3), (SEC - 1.1, .3), (SEC - .1, 0))
def studio(s, first=1):
    return (1 + .16 * hits(s, 3, 10, 6) * (s < B(11))) * ramp(s, (.1, 0), (1.3, first), (B(3) - .3, first), (B(3), 1), (OUT + .3, 1), (OUT + 1.35, 0))
def title(s): return track(s, -2.6, (NAME, .5, .5, .9)), ramp(s, (NAME, 0), (NAME + .75, 1), (SEC - 1.2, 1), (SEC - .15, 0))
def shared(s, name, cards, z, **more):
    push = -.16 * hits(s, 3, 7, 7) - .1 * hits(s, 8, 10, 7)
    d = dict(cards=cards, words=[word(w, s) for w in ALL_WORDS[name]], cam=(.1 * wave(s, .13), 0, z + push), tilt=0,
        focus=ramp(s, (0, 0), (.6, .1), (1.2, .35), (B(3) - .3, .35), (B(3), 1.45), (OUT, 1.5), (OUT + .7, 0)), stop=.34, wall=light(s), studio=studio(s), title=title(s), phase=s * .62)
    d.update(more); return d
def sink(s): return (OUT, -3.5, .4, 1), (B(10.9), -7.5, .6, 1)          # back through the glass, then behind the light

# ---------- the wall
ROWS, COLS, SIZE = range(-4, 5), range(7), .44
GX, GY, LONG = 3.2 * SIZE + .075, 2.016 * SIZE + .075, 7 * (3.2 * SIZE + .075)
TILES = [(q, r) for r in ROWS for q in COLS]
EVEN, ODD = (1, 5, 13, 8, 4, 11, 9), (7, 2, 10, 6, 12, 3, 6)             # rows next to each other never hold the same person
WALL_SKIN = [0] + [(ODD if r & 1 else EVEN)[(q + 3 * (r // 2)) % 7] for q, r in TILES]
def wall(s):
    a = math.radians(24); ca, sa = math.cos(a), math.sin(a); cards, hide = [], []
    at = near(s, 9, .36)
    z = track(s, -3.4, (at, 1.45, .8, .74), *sink(s))
    cards.append((Vector((0, track(s, -.8, (at, LOW, .7, .7)), z)), quat(track(s, 12, (at, -5, .6, .6), (OUT, -4, .4, 1)), track(s, -38, (at, 7, .7, .62), (OUT, -10, .4, 1)) + 4 * wave(s, .27), track(s, -14, (at, 3, .6, .6), (OUT, 5, .4, 1))), .88)); hide.append(s < B(8.3))
    slide = .2 * s + sum(spring(s - near(s, b, .14), 1.25, .8) for b in range(4, 9)) * GX * .5
    for q, r in TILES:
        x = (q * GX + (GX / 2 if r & 1 else 0) + (-1 if r & 1 else 1) * slide + LONG / 2) % LONG - LONG / 2; y = r * GY
        px, py = x * ca - y * sa, x * sa + y * ca
        wait = .045 * (px + 2)                                            # it comes through the glass from left to right
        pz = track(s, -2.6, (0, -1.5, .3, 1), (B(3) - .42 + wait, .62, .95, .7)) + .1 * wave(s, .4, q + r * 2)
        h = min(1, max(0, (s - B(6.85) - .055 * (px + 2.5) - .02 * (py + 2.5)) / .55)); hop = math.sin(math.pi * h) ** 2
        go = max(0, s - (B(8.62) + .02 * math.hypot(px, py))); fly = go ** 2 * 30                 # and leaves past the camera
        k = 1 + .32 * fly
        cards.append((Vector((px * k + (.5 if px >= 0 else -.5) * fly * .3, py * k, pz + .35 * hop + fly)), quat(2.5 * wave(s, .3, r), 5 * wave(s, .24, q) + 180 * smooth(h) + (180 if (q + r) & 1 else 0) + 25 * min(go * 3, 1) * (1 if px > 0 else -1), 24), SIZE))
        hide.append(abs(x) > LONG / 2 - .32 or pz + fly > 10 or s > B(9.9))
    return shared(s, 'wall', cards, ramp(s, (0, 11.9), (B(3) - .2, 11.3), (B(3) + .5, 9.6), (B(6.6), 9.3), (B(7.5), 12.2), (B(8.6), 12), (B(9.2), 11.3), (SEC, 11.8)), hide=hide,
        tilt=track(s, 0, (B(3) - .2, 4, .4, .9), (B(7) - .2, -5, .5, .8), (B(9) - .3, 0, .6, .9)), studio=studio(s, .2), stop=.34 + 1.1 * smooth((s - B(3)) / .4) * (1 - smooth((s - B(8.8)) / .3)),
        focus=ramp(s, (0, 0), (B(3) - .4, 0), (B(3), .62), (B(8.7), .62), (B(9), 1.45), (OUT, 1.5), (OUT + .7, 0)))

# ---------- the deal
WHEN = [3 + i * .5 for i in range(8)] + [7 + i * .2 for i in range(5)]
ORDER = [13, 6, 3, 10, 5, 8, 2, 11, 4, 9, 1, 7, 12]                       # who is thrown when
def deal(s):
    cards = [None] * 14; hide = [False] * 14; hit = 0; away = near(s, 7.95, .3)
    at = near(s, 8, .3); z = track(s, -3.4, (at, 1.5, .9, .74), *sink(s))
    cards[0] = Vector((0, track(s, -.8, (at, LOW, .7, .7)), z)), quat(track(s, 14, (at, -6, .6, .6), (B(9) - .2, 3, .6, .6), (OUT, -4, .4, 1)), track(s, -42, (at, 14, .7, .62), (B(9) - .25, -15, .7, .62), (OUT, 8, .4, 1)) + 3 * wave(s, .27), track(s, -16, (at, 4, .6, .6), (B(9) - .2, -3, .6, .6), (OUT, 4, .4, 1))), .9
    hide[0] = s < B(7.3)
    for n, i in enumerate(ORDER):
        h = lambda k: (n * k + .31) % 1
        x, y, a = (h(.7549) - .5) * 1.0, -.62 + (h(.5698) - .5) * .95, (h(.618) - .5) * 46
        if n == 0: x, y, a = 0, -.5, -5
        end = Vector((x, y, .4 + .052 * n)); t = B(WHEN[n]); flip = 180 if n % 3 == 1 else 0
        if n == 0:
            q = spring(s - (t - .36), .95, .74); p = Vector((0, .1, ramp(s, (0, -3.6), (t, -2.5)))).lerp(end, q); r = (12 - 12 * q, -26 + 26 * q, -12 + (a + 12) * q)
        else:
            q = spring(s - (t - .2), 1.9, 1); e = spring(s - (t - .2), 1.6, .72); side = -1 if n % 2 else 1
            p = Vector((side * 1.5, 1.1, 10.2)).lerp(end, q); r = (-50 * (1 - q), flip + side * 35 * (1 - q), a + side * 70 * (1 - e)); hide[i] = s < t - .2
        if n: hit += math.exp(-(s - t) * 11) * (s > t)
        d = max(0, s - away - .012 * (12 - n)); f = spring(d, .75, 1) if d else 0; th = math.atan2(y + .5 + .01 * n, x or .1) + n * .4
        p = p + Vector((5.2 * math.cos(th), 5.2 * math.sin(th), .6)) * f
        cards[i] = p, quat(r[0], r[1], r[2] + 70 * f * (1 if n % 2 else -1)), .7; hide[i] = hide[i] or f > .985
    return shared(s, 'deal', cards, ramp(s, (0, 12.1), (B(3), 11.6), (B(6.5), 11.0), (B(7.9), 10.7), (B(8.4), 11.4), (SEC, 11.8)) - .09 * min(hit, 1.4), hide=hide,
        tilt=track(s, 0, (B(7) - .1, 3, .5, .8), (B(8) - .2, 0, .6, .8)) + .35 * hit * math.sin(s * 40), focus=ramp(s, (0, 0), (.6, .1), (1.2, .35), (B(3) - .3, .35), (B(3), .9), (B(7.8), 1), (B(8), 1.5), (OUT, 1.5), (OUT + .7, 0)), stop=.34 + .5 * smooth((s - B(3)) / .3) * (1 - smooth((s - B(8)) / .4)))

# ---------- from very near. point on the card (0 to 1 across and down) at the start and the end, distance, the side the camera looks from, height, roll
CUTS = [(4, (.16, .43), (.25, .41), 3.3, (-34, -22), (14, 9), 14), (5, (.10, .80), (.42, .80), 2.7, (30, 20), (-26, -18), -10), (6, (.62, .33), (.70, .37), 2.9, (-22, -30), (-14, -10), 16), (6.5, (.80, .78), (.84, .74), 2.7, (26, 34), (18, 12), -14), (7, None)]
def close(s):
    z = track(s, -3.4, (near(s, 3, .36), 1.45, .85, .76), *sink(s)); a = near(s, 9, .4); still = smooth((s - B(3.7)) / .2) * (1 - smooth((s - B(7)) / .3))
    yaw = track(s, 140, (near(s, 3, .36), 187, .7, .66), (B(7) - .05, 170, .7, .6), (a, 548, .62, .8), (OUT, 534, .4, 1)) + 4 * wave(s, .27, .4) * (1 - still)
    pitch = track(s, 14, (near(s, 3, .3), -5, .6, .6), (B(7), 5, .6, .6), (a, -3, .5, .7), (OUT, 4, .4, 1)); roll = track(s, -14, (near(s, 3, .3), 3, .6, .6), (B(7), -4, .6, .6), (a, 3, .5, .7), (OUT, -4, .4, 1))
    y = track(s, -.6, (near(s, 3, .36), 0, .7, .7), (B(7) - .5, LOW, 2, 1)); size = .9
    yaw += (180 - yaw) * still if B(3.9) < s < B(7) else 0; pitch *= 1 - still if s < B(7) else 1; roll *= 1 - still if s < B(7) else 1
    more, card = {}, (Vector((0, y, z)), quat(pitch, yaw, roll), size)
    for (b, p, *c), nxt in zip(CUTS, CUTS[1:]):
        if B(b) <= s < B(nxt[0]):
            q, (to, dist, yw, pt, rl) = (s - B(b)) / (B(nxt[0]) - B(b)), c; e = .35 * q + .65 * (1 - (1 - q) ** 3); m = lambda u: u[0] + (u[1] - u[0]) * e
            u, v = p[0] + (to[0] - p[0]) * e, p[1] + (to[1] - p[1]) * e
            aim = card[0] + card[1] @ Vector((-(u - .5) * 3.2 * size, (.5 - v) * 2.016 * size, 0)); d = dist * (1.1 - .1 * e)
            look = Euler((math.radians(-m(pt)), math.radians(m(yw)), 0), 'YXZ').to_matrix() @ Vector((0, 0, d))
            more = dict(cam=tuple(aim + look), aim=tuple(aim), tilt=rl, stop=1.5, wall=light(s, 1.0))
    return shared(s, 'close', [card], ramp(s, (0, 12), (B(3), 11.4), (B(4), 10.6), (B(7), 10.7), (B(7.6), 11.4), (SEC, 11.8)), **more)
close.cuts = [B(c[0]) for c in CUTS]

# ---------- alone
def solo(s):
    i3, i5, i7, i9 = (near(s, b, .36) for b in (3, 5, 7, 9))
    z = track(s, -3.4, (0, -2.5, .22, 1), (i3, 1.45, .8, .74), (i5, 1.75, .7, .7), (i7, 1.5, .7, .7), (i9, 1.8, .7, .7), *sink(s))
    yaw = track(s, -36, (i3, 22, .62, .6), (i5, -27, .62, .64), (i7, 204, .62, .72), (i9, 157, .62, .66), (OUT, 172, .4, 1)) + 3 * wave(s, .27, .4)
    pitch = track(s, 14, (i3, -10, .55, .6), (i5, 9, .55, .6), (i7, -8, .55, .6), (i9, 9, .55, .6), (OUT, -4, .4, 1)) + 1.2 * wave(s, .2, 1)
    roll = track(s, -14, (i3, 5, .55, .6), (i5, -6, .55, .6), (i7, 5, .55, .6), (i9, -5, .55, .6), (OUT, 5, .4, 1))
    x = track(s, 0, (i3, -.05, .6, .7), (i5, .06, .6, .7), (i7, -.05, .6, .7), (i9, .05, .6, .7), (OUT, 0, .4, 1))
    c = shared(s, 'solo', [(Vector((x, track(s, -.6, (i3, LOW - .04, .7, .7)), z)), quat(pitch, yaw, roll), .92)], ramp(s, (0, 12.1), (B(3), 11.6), (B(10), 11.2), (SEC, 11.8)))
    swing = track(s, 0, (i3, -1.3, .4, .9), (i5, 1.3, .4, .9), (i7, -1.3, .4, .9), (i9, 1.3, .4, .9), (OUT, 0, .4, 1)); c['cam'] = (swing, .1 * wave(s, .2), c['cam'][2]); c['aim'] = (0, 0, .6)
    return c

FILMS = dict(wall=(wall, WALL_SKIN), deal=(deal, list(range(14))), close=(close, [0]), solo=(solo, [0]))
