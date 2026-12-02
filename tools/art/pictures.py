"""
The pictures a child breathes with. Each is drawn on its own 35 x 16 canvas at the right of the front display.

Every picture has one resting look (`rest`), and every breath starts and ends on it: a breath in goes from the rest
to full, a breath out from full back to the rest. So the sections of its animation file can follow each other in any
order without a jump. Each picture draws:

- breath(part, seconds, u): a breath in or out, `u` from 0 to 1 of its seconds;
- settle(part, seconds, u, t): from where a breath stood at `u` back to the rest, `t` seconds after a pause;
- idle(i): the menu's loop, 100 frames, and ready(t): from the menu's look to the rest;
- rest(i): the loop while paused, 100 frames, whose first frame is the rest;
- party(i) and cheer(i): the happy ending, from the rest, then its loop.
"""

import math

from .draw import (
    FPS, H, W, Canvas, clamp, ease, ellipse_cells, lit, mix, noise, rgb, ring_cells, scale, soft_dot, sparkle,
    window,
)

LOOP = 100
WHITE = (1.0, 1.0, 1.0)
AIR = rgb("#9CC8FF")


def tones(light, base, dark):
    return rgb(light), rgb(base), rgb(dark)


def shaded(c, cells, colors, edge=0.92):
    """Fills a round shape in three tones lit from the top right: light on the upper right, dark on the lower left."""
    light, base, dark = colors
    for x, y, nx, ny in cells:
        k = lit(nx, ny)
        if k > 0.42:
            c.put(x, y, light)
        elif k < -0.40 or (nx * nx + ny * ny > edge * edge and k < 0.0):
            c.put(x, y, dark)
        else:
            c.put(x, y, base)


def air_dash(c, x, y, length, amount):
    """A short line of moving air, brightest at its head."""
    for j in range(length):
        c.add(int(round(x)) - j, int(round(y)), AIR, amount * (1 - j / (length + 0.5)))


# ---------------------------------------------------------------- balloon


class Balloon:
    """A red balloon. It fills as the child breathes in, and lets its air out in little puffs on the breath out."""

    name = "balloon"
    X = 13.5
    KNOT = 11
    RED = tones("#FF7A72", "#E8323C", "#8C1428")
    PARTY = (RED, tones("#FFE27A", "#F5B820", "#9A6A08"), tones("#8EC8FF", "#3A86F0", "#1A3C8C"))
    STRING = rgb("#9C9CB0")

    def body(self, c, s, lift=0.0, x=None, colors=None, string=True, sway=0.0, small=False):
        """A balloon of size s (0 a little one, 1 full) whose knot is `lift` px above its resting place."""
        x = self.X if x is None else x
        colors = colors or self.RED
        rx, ry = (1.2 + 2.0 * s, 1.5 + 2.2 * s) if small else (1.6 + 3.3 * s, 1.9 + 3.6 * s)
        knot = self.KNOT - lift
        cy = knot - ry
        shaded(c, ellipse_cells(x, cy, rx, ry, narrow=0.22), colors)
        if s > 0.3 and not small:
            c.put(int(x + 0.38 * rx), int(cy - 0.55 * ry), rgb("#FFD8D2"))
        kx, ky = int(math.floor(x)), int(round(knot))
        c.put(kx, ky, colors[2])
        if string:
            # A string of four pixels: at rest it reaches the bottom of the display.
            for row in range(ky + 1, ky + 5):
                wave = sway * math.sin((row - ky) * 0.9) * min(1.0, (row - ky) / 4)
                c.put(int(round(kx + wave)), row, self.STRING, 0.8)

    def puffs(self, c, t, until, lift=0.0):
        """Little puffs of air leaving the balloon's neck, one every 0.3 s up to `until` seconds."""
        life = 0.6
        for j in range(40):
            born = j * 0.3
            if born > until or born > t:
                break
            a = (t - born) / life
            if 0 <= a < 1:
                y = self.KNOT - lift - 0.5 - 2.0 * a
                air_dash(c, self.X + 2 + 9 * a, y, 2, 0.55 * (1 - a))

    def size(self, part, u):
        return ease(u) if part == "in" else 1 - ease(u)

    def breath(self, part, seconds, u):
        c = Canvas()
        self.body(c, self.size(part, u))
        if part == "out":
            self.puffs(c, u * seconds, 0.8 * seconds)
        return c

    def settle(self, part, seconds, u, t):
        c = Canvas()
        s0 = self.size(part, u)
        self.body(c, s0 * (1 - ease(t / 0.7)))
        if part == "out":
            self.puffs(c, u * seconds + t, 0.8 * seconds * u)
        return c

    def idle(self, i):
        c = Canvas()
        bob = 0.5 - 0.5 * math.cos(2 * math.pi * i / LOOP)
        self.body(c, 0.85, lift=bob, sway=0.6 * math.sin(2 * math.pi * i / LOOP))
        return c

    def ready(self, t):
        c = Canvas()
        self.body(c, 0.85 * (1 - ease(t / 1.0)))
        self.puffs(c, t, 0.8)
        return c

    def rest(self, i):
        c = Canvas()
        self.body(c, 0.0, sway=0.5 * math.sin(2 * math.pi * i / LOOP))
        return c

    def party(self, i):
        """It fills right up and floats away; then the cheer's balloons come up from below."""
        c = Canvas()
        t = i / FPS
        s = ease(t / 0.5)
        lift = 0.0 if t < 0.6 else 24 * ((t - 0.6) / 1.4) ** 2
        self.rising(c, i, start=1.2)
        self.body(c, s, lift=lift)
        return c

    def rising(self, c, i, start=None):
        """Three small balloons that keep coming up from below and float off the top."""
        for j, (x, phase) in enumerate(((5.5, 0.0), (18.5, 0.36), (29.5, 0.7))):
            u = (i / LOOP + phase) % 1.0
            if start is not None:
                t = i / FPS
                if t < start + phase * 1.2:
                    continue
            lift = -8 + 32 * u
            self.body(c, 0.7, lift=lift, x=x, colors=self.PARTY[j], small=True, sway=0.6)

    def cheer(self, i):
        c = Canvas()
        self.rising(c, i)
        return c


# ---------------------------------------------------------------- candles


class Candles:
    """A birthday cake with five candles: they light one by one as the child breathes in, and go out one by one,
    each with a wisp of smoke, on the breath out."""

    name = "candles"
    XS = (7, 12, 17, 22, 27)
    LIGHT_AT = (0.06, 0.24, 0.42, 0.60, 0.78)
    OUT_AT = (0.06, 0.22, 0.38, 0.54, 0.70)
    GROW = 0.12
    SMOKE = 0.9
    WAX = (rgb("#7CC4FF"), rgb("#FFD84A"), rgb("#6CE0A0"), rgb("#FF8CC8"), rgb("#B89CFF"))
    FROSTING = tones("#FFC4E0", "#F07CB4", "#A84078")
    SPONGE = tones("#FFE0A0", "#E0A858", "#8C5C28")
    CREAM = rgb("#FFF4E4")
    PLATE = tones("#E8E8F4", "#B4B4C8", "#6C6C84")
    WICK = rgb("#4C3C30")
    FLAME = {"tip": rgb("#FFB43C"), "outer": rgb("#FF8C1E"), "mid": rgb("#FFD24A"), "core": rgb("#FFF6D2")}
    SMOKE_COLOR = rgb("#B4B4C0")
    SPRINKLES = ((5, rgb("#7CC4FF")), (10, rgb("#FFE14A")), (15, rgb("#7CF0B0")), (20, rgb("#FFFFFF")),
                 (25, rgb("#7CC4FF")), (29, rgb("#FFE14A")))

    def cake(self, c, twinkle=-1):
        """The cake on its plate, its frosting and sprinkles, and the five candles with their wicks."""
        light, base, dark = self.FROSTING
        for x in range(2, 32):
            c.put(x, 10, light if x >= 26 else dark if x <= 3 else base)
            c.put(x, 11, base if x > 3 else dark)
        for x in (4, 9, 14, 19, 24, 29):
            c.put(x, 12, base)
        for x, color in self.SPRINKLES:
            c.put(x, 10, color if x != twinkle else WHITE)
        sl, sb, sd = self.SPONGE
        for x in range(2, 32):
            tone = sl if x >= 29 else sd if x <= 3 else sb
            if c.get(x, 12) == (0.0, 0.0, 0.0):
                c.put(x, 12, tone)
            c.put(x, 13, self.CREAM if 3 < x < 31 else scale(self.CREAM, 0.75))
            c.put(x, 14, tone)
        pl, pb, pd = self.PLATE
        for x in range(0, 34):
            c.put(x, 15, pl if x >= 31 else pd if x <= 2 else pb)
        for k, x in enumerate(self.XS):
            for y in range(6, 10):
                stripe = (y + k) % 2 == 0
                c.put(x, y, self.WAX[k] if stripe else mix(self.WAX[k], WHITE, 0.65))
            c.put(x, 5, self.WICK)

    def flame(self, c, x, size, lean, seed, t):
        """A flame over the candle at column x: `size` from 0 (out) to 1, leaning right by `lean` (0 to 1)."""
        if size <= 0.02:
            return
        f = self.FLAME
        flick = noise(int(t * 12) + seed * 7, seed)
        tip_dx = (1 if lean > 0.3 else 0) + (1 if flick > 0.82 and lean < 0.3 else -1 if flick < 0.12 else 0)
        mid_dx = 1 if lean > 0.6 else 0
        soft_dot(c, x + 0.5 + mid_dx * 0.5, 3.0, 2.6, (1.0, 0.55, 0.15), 0.18 * size)
        if size < 0.35:
            c.put(x, 4, f["outer"], size / 0.35)
            return
        c.put(x, 4, f["outer"])
        c.put(x + mid_dx, 3, f["core"])
        c.put(x - 1 + mid_dx, 3, f["outer"], 0.7)
        c.put(x + 1 + mid_dx, 3, f["outer"], 0.7)
        if size < 0.7:
            return
        c.put(x + mid_dx, 2, f["mid"])
        c.put(x - 1 + mid_dx, 2, f["outer"], 0.35)
        c.put(x + 1 + mid_dx, 2, f["outer"], 0.35)
        c.put(x + tip_dx, 1, f["tip"], 0.85)

    def smoke(self, c, x, age, seed):
        """A wisp of smoke from a candle just blown out, `age` seconds old."""
        a = age / self.SMOKE
        if a < 0 or a >= 1:
            return
        for j in range(4):
            y = 4.5 - a * 5.0 - j * 1.1
            if y < -0.5:
                continue
            dx = 0.9 * math.sin(a * 7 + j * 1.3 + seed) + a * 2.5 + j * 0.3
            c.add(int(round(x + dx)), int(round(y)), self.SMOKE_COLOR, 0.42 * (1 - a) * (1 - 0.2 * j))

    def spark(self, c, x, age):
        if 0 <= age < 0.12:
            sparkle(c, x, 4, 1 - age / 0.12, rgb("#FFF0B0"))

    def state(self, part, seconds, u):
        """Each candle's flame size and, once blown out, when (in seconds from the start of the breath)."""
        sizes, outs = [], []
        for k in range(5):
            if part == "in":
                sizes.append(window(u, self.LIGHT_AT[k], self.LIGHT_AT[k] + self.GROW))
                outs.append(None)
            else:
                at = self.OUT_AT[k]
                sizes.append(1 - window(u, at - 0.08, at))
                outs.append(at * seconds)
        return sizes, outs

    def breath(self, part, seconds, u):
        c = Canvas()
        t = u * seconds
        self.cake(c)
        sizes, outs = self.state(part, seconds, u)
        lean = window(u, 0.0, 0.06) if part == "out" else 0.0
        for k, x in enumerate(self.XS):
            self.flame(c, x, sizes[k], lean, k, t)
            if part == "in":
                self.spark(c, x, t - self.LIGHT_AT[k] * seconds)
            elif outs[k] is not None:
                self.smoke(c, x, t - outs[k], k)
        return c

    def settle(self, part, seconds, u, t):
        """A pause: the flames still burning go out at once, with their smoke; smoke already rising goes on."""
        c = Canvas()
        self.cake(c)
        sizes, outs = self.state(part, seconds, u)
        now = u * seconds
        for k, x in enumerate(self.XS):
            if sizes[k] > 0.02:
                gone = 0.06 * k
                self.flame(c, x, sizes[k] * (1 - window(t, gone, gone + 0.15)), 0.0, k, now + t)
                if t > gone + 0.15:
                    self.smoke(c, x, t - gone - 0.15, k)
            elif outs[k] is not None:
                self.smoke(c, x, now + t - outs[k], k)
        return c

    def idle(self, i):
        c = Canvas()
        self.cake(c, twinkle=self.SPRINKLES[(i // 25) % len(self.SPRINKLES)][0] if i % 25 < 4 else -1)
        for k, x in enumerate(self.XS):
            self.flame(c, x, 1.0, 0.0, k, i / FPS)
        return c

    def ready(self, t):
        c = Canvas()
        self.cake(c)
        for k, x in enumerate(self.XS):
            self.flame(c, x, 1 - window(t, 0.1, 0.5), 0.0, k, t)
        return c

    def rest(self, i):
        c = Canvas()
        self.cake(c)
        return c

    def confetti(self, c, i, start=None):
        colors = (rgb("#FF6C8C"), rgb("#FFE14A"), rgb("#6CB4FF"), rgb("#7CF0A0"), rgb("#FFFFFF"), rgb("#C89CFF"))
        for j in range(14):
            x0 = noise(j, 3) * W
            speed = 1 + j % 2
            phase = noise(j, 5)
            u = (i / LOOP * speed + phase) % 1.0
            if start is not None and i < start + int(phase * 10):
                continue
            y = -2 + u * (H + 3)
            x = x0 + 1.2 * math.sin(u * 2 * math.pi * 2 + j)
            c.put(int(round(x)) % W, int(round(y)), colors[j % len(colors)], 0.9)

    def party(self, i):
        c = Canvas()
        t = i / FPS
        self.cake(c)
        for k, x in enumerate(self.XS):
            self.flame(c, x, window(t, 0.05, 0.25), 0.0, k, t)
            self.spark(c, x, t - 0.05)
        self.confetti(c, i, start=8)
        return c

    def cheer(self, i):
        c = Canvas()
        self.cake(c)
        for k, x in enumerate(self.XS):
            self.flame(c, x, 1.0, 0.0, k, i / FPS)
        self.confetti(c, i)
        return c


# ---------------------------------------------------------------- dandelion


class Dandelion:
    """A dandelion clock. Its seeds grow as the child breathes in, and blow away on the breath out."""

    name = "dandelion"
    HEAD = (12.5, 6.5)
    RX, RY = 5.2, 4.8
    COUNT = 16
    STEM = (rgb("#8CDC64"), rgb("#4CA43C"), rgb("#2C6C28"))
    BUD = (rgb("#C8D45C"), rgb("#8C9C3C"))
    SEED = rgb("#FFFFFF")
    STALK = rgb("#C8D2E0")
    SPROUT = rgb("#A08860")

    def angle(self, i):
        return -math.pi / 2 + (i + 0.5) * 2 * math.pi / self.COUNT

    def tip(self, i, reach=1.0):
        a = self.angle(i)
        hx, hy = self.HEAD
        return hx + math.cos(a) * (1.3 + (self.RX - 1.3) * reach), hy + math.sin(a) * (1.3 + (self.RY - 1.3) * reach)

    def plant(self, c):
        light, base, dark = self.STEM
        for x, y in ((12, 9), (12, 10), (12, 11), (11, 12), (11, 13), (11, 14), (11, 15)):
            c.put(x, y, base)
        # A toothed leaf low on the left, and a smaller one on the right.
        for x, y, tone in ((8, 12, light), (9, 13, base), (10, 14, base), (7, 13, dark), (8, 14, dark),
                           (9, 14, base), (8, 13, base), (14, 13, light), (13, 14, base), (15, 12, light),
                           (12, 15, dark), (10, 15, dark)):
            c.put(x, y, tone)
        c.put(12, 6, self.BUD[0])
        c.put(11, 6, self.BUD[1])
        c.put(13, 6, self.BUD[0])
        c.put(12, 7, self.BUD[1])
        c.put(12, 8, base)

    def seed_on_head(self, c, i, reach, shine=1.0):
        """Seed i on the head, grown out by `reach` (0 to 1)."""
        if reach <= 0.02:
            return
        hx, hy = self.HEAD
        a = self.angle(i)
        tx, ty = self.tip(i, reach)
        steps = 6
        for j in range(1, steps):
            f = j / steps
            px, py = hx + (tx - hx) * f, hy + (ty - hy) * f
            if f > 0.35:
                c.add(int(px), int(py), self.STALK, 0.22 * reach)
        facing = 0.5 + 0.5 * lit(math.cos(a), math.sin(a))
        c.put(int(tx), int(ty), self.SEED, (0.72 + 0.28 * facing) * shine * (0.45 + 0.55 * reach))

    def flying(self, c, i, age, from_reach=1.0, up=False):
        """Seed i, `age` seconds after it left the head, carried off to the right (or up, at the party)."""
        if age < 0:
            return
        tx, ty = self.tip(i, from_reach)
        if up:
            x = tx + 3 * math.sin(age * 2 + i) * min(1.0, age)
            y = ty - 9 * age - 2 * age * age
        else:
            x = tx + 15 * age + 7 * age * age
            y = ty - 2.5 * age + 0.9 * math.sin(age * 5 + i)
        fade = clamp((W - 1 - x) / 4)
        if fade <= 0 or y < -1:
            return
        c.put(int(round(x)), int(round(y)), self.SEED, 0.9 * fade)
        c.add(int(round(x)) - 1, int(round(y)) + 1, self.SPROUT, 0.5 * fade)

    def grown(self, i, u):
        """How far seed i has grown, `u` of the way through a breath in."""
        order = (i * 7) % self.COUNT
        a = order / self.COUNT * 0.78
        return window(u, a, a + 0.16)

    def leaves_at(self, i):
        """When seed i leaves the head on a breath out, as a part of it: those facing away from the wind first."""
        a = self.angle(i)
        away = abs(math.atan2(math.sin(a), math.cos(a))) / math.pi
        return 0.04 + 0.5 * away + 0.02 * noise(i, 9)

    def breath(self, part, seconds, u):
        c = Canvas()
        self.plant(c)
        for i in range(self.COUNT):
            if part == "in":
                self.seed_on_head(c, i, self.grown(i, u))
            else:
                at = self.leaves_at(i)
                if u < at:
                    self.seed_on_head(c, i, 1.0)
                else:
                    self.flying(c, i, (u - at) * seconds)
        return c

    def settle(self, part, seconds, u, t):
        """A pause: the seeds still on the head fold back in; any already flying fly on."""
        c = Canvas()
        self.plant(c)
        fold = 1 - ease(t / 0.6)
        for i in range(self.COUNT):
            if part == "in":
                self.seed_on_head(c, i, self.grown(i, u) * fold)
            else:
                at = self.leaves_at(i)
                if u < at:
                    self.seed_on_head(c, i, fold)
                else:
                    self.flying(c, i, (u - at) * seconds + t)
        return c

    def idle(self, i):
        c = Canvas()
        self.plant(c)
        for j in range(self.COUNT):
            wave = 0.5 + 0.5 * math.cos(2 * math.pi * (i / LOOP - j / self.COUNT))
            self.seed_on_head(c, j, 1.0, shine=0.75 + 0.25 * wave)
        return c

    def ready(self, t):
        c = Canvas()
        self.plant(c)
        for i in range(self.COUNT):
            self.seed_on_head(c, i, 1 - ease(t / 0.9))
        return c

    def rest(self, i):
        c = Canvas()
        self.plant(c)
        return c

    def party(self, i):
        """A whole new clock grows at once, then every seed floats up and turns into a star."""
        c = Canvas()
        t = i / FPS
        self.plant(c)
        for j in range(self.COUNT):
            if t < 0.9:
                self.seed_on_head(c, j, ease(t / 0.5))
            else:
                age = t - 0.9 - 0.03 * (j % 4)
                if age < 0:
                    self.seed_on_head(c, j, 1.0)
                elif age < 0.5:
                    self.flying(c, j, age, up=True)
        self.stars(c, i, start=1.2)
        return c

    def stars(self, c, i, start=None):
        for j in range(9):
            x = 2 + noise(j, 11) * (W - 4)
            y = 1 + noise(j, 13) * 9
            phase = noise(j, 17)
            u = (i / LOOP * 2 + phase) % 1.0
            if start is not None and i / FPS < start + phase * 0.8:
                continue
            twinkle = math.sin(math.pi * u)
            sparkle(c, x, y, twinkle, rgb("#FFF2A0") if j % 3 else rgb("#FFFFFF"))

    def cheer(self, i):
        c = Canvas()
        self.plant(c)
        self.stars(c, i)
        return c


# ---------------------------------------------------------------- pinwheel


class Pinwheel:
    """A paper pinwheel on a stick. It stands still while the child breathes in and spins on the breath out."""

    name = "pinwheel"
    CENTER = (13.5, 7.5)
    R = 6.6
    BLADES = (tones("#FF8C8C", "#E83C3C", "#8C1C1C"), tones("#FFE884", "#F5C320", "#9A7008"),
              tones("#94C8FF", "#3A82F0", "#1C3C8C"), tones("#94F0B4", "#30C068", "#186C38"))
    STICK = (rgb("#D8B484"), rgb("#9C7448"))
    PIN = rgb("#FFFFFF")

    def turns(self, seconds):
        return 3 if seconds >= 5 else 2

    def draw(self, c, angle):
        """The pinwheel turned `angle` degrees clockwise."""
        cx, cy = self.CENTER
        for y in range(9, H):
            c.put(13, y, self.STICK[1] if y > 12 else self.STICK[0])
        for y in range(int(cy - self.R) - 1, int(cy + self.R) + 2):
            for x in range(int(cx - self.R) - 1, int(cx + self.R) + 2):
                dx, dy = x + 0.5 - cx, y + 0.5 - cy
                r = math.hypot(dx, dy)
                if r > self.R + 0.5:
                    continue
                phi = (math.degrees(math.atan2(dy, dx)) - angle) % 360
                blade, rel = int(phi // 90) % 4, (phi % 90) / 90
                limit = self.R * (1 - 0.52 * rel)
                if r > limit:
                    continue
                light, base, dark = self.BLADES[blade]
                tone = light if rel < 0.42 else base
                if r > limit - 0.9 and rel > 0.5:
                    tone = dark
                c.put(x, y, tone)
        c.put(13, 7, self.PIN)

    def angle(self, part, seconds, u):
        if part == "in":
            return 7 * math.sin(2 * math.pi * u)
        return 360 * self.turns(seconds) * (1 - (1 - u) ** 2)

    def speed(self, part, seconds, u):
        """Degrees a second."""
        if part == "in":
            return 7 * 2 * math.pi * math.cos(2 * math.pi * u) / seconds
        return 360 * self.turns(seconds) * 2 * (1 - u) / seconds

    def wind(self, c, t, strength):
        """Air from the child's side streaming into the pinwheel."""
        for j, row in enumerate((3, 7, 11)):
            head = ((t * 34 + j * 9) % 16) - 2
            fade = strength * clamp((7 - head) / 3)
            if fade > 0:
                air_dash(c, head, row, 3, 0.55 * fade)

    def breath(self, part, seconds, u):
        c = Canvas()
        if part == "out":
            self.wind(c, u * seconds, 1 - window(u, 0.6, 0.8))
        self.draw(c, self.angle(part, seconds, u))
        return c

    def settle(self, part, seconds, u, t):
        """A pause: the pinwheel slows from the speed it had to a stop at its resting angle."""
        a0 = self.angle(part, seconds, u)
        w0 = self.speed(part, seconds, u)
        stop = 0.8
        end = 360 * math.ceil((a0 + max(0.0, w0) * stop * 0.5) / 360 - 1e-9) if part == "out" else 0.0
        s = clamp(t / stop)
        # Hermite: from (a0, w0) to (end, 0) over `stop` seconds.
        h00, h10, h01 = 2 * s ** 3 - 3 * s ** 2 + 1, s ** 3 - 2 * s ** 2 + s, -2 * s ** 3 + 3 * s ** 2
        c = Canvas()
        self.draw(c, h00 * a0 + h10 * stop * w0 + h01 * end)
        return c

    def idle(self, i):
        c = Canvas()
        self.draw(c, 12 * math.sin(2 * math.pi * i / LOOP))
        return c

    def ready(self, t):
        c = Canvas()
        self.draw(c, 0.0)
        return c

    def rest(self, i):
        c = Canvas()
        self.draw(c, 0.0)
        return c

    def sparks(self, c, i, angle, strength):
        for j in range(4):
            for k in range(3):
                age = ((i + k * 8 + j * 3) % 24) / 24
                a = math.radians(angle + j * 90 + 20 - 40 * age)
                r = self.R + 1 + 9 * age
                x, y = self.CENTER[0] + math.cos(a) * r, self.CENTER[1] + math.sin(a) * r
                c.add(int(x), int(y), self.BLADES[j][0], strength * 0.8 * (1 - age))

    def party(self, i):
        """It spins up from still to the cheer's speed in 100 frames, ending where the cheer begins."""
        c = Canvas()
        angle = 3.6 * i * i / LOOP
        self.sparks(c, i, angle, window(i, 30, 60))
        self.draw(c, angle)
        return c

    def cheer(self, i):
        c = Canvas()
        angle = 7.2 * i
        self.sparks(c, i, angle, 1.0)
        self.draw(c, angle)
        return c


# ---------------------------------------------------------------- bubbles


class Bubbles:
    """A bubble wand. A film fills its ring as the child breathes in; on the breath out a bubble grows from it,
    floats away and pops."""

    name = "bubbles"
    RING = (7.5, 7.5)
    WAND = tones("#E0A0FF", "#B060E8", "#6C2C9C")
    TINTS = (rgb("#FFB4E0"), rgb("#B4F0FF"), rgb("#FFF0A0"), rgb("#C8B4FF"))

    def wand(self, c):
        light, base, dark = self.WAND
        cx, cy = self.RING
        for x, y, nx, ny in ring_cells(cx, cy, 3.0):
            k = lit(nx, ny)
            c.put(x, y, light if k > 0.4 else dark if k < -0.4 else base)
        for x, y in ((5, 11), (4, 12), (4, 13), (3, 14), (3, 15)):
            c.put(x, y, base if y < 13 else dark)

    def film(self, c, amount, t):
        cx, cy = self.RING
        for y in range(5, 11):
            for x in range(5, 11):
                d = math.hypot(x + 0.5 - cx, y + 0.5 - cy)
                if d < 2.4:
                    level = clamp((amount * 6.5) - (10 - y)) if amount < 1 else 1.0
                    tint = self.TINTS[int(t * 3 + x * 0.5 + y * 0.3) % 4]
                    c.add(x, y, tint, 0.26 * level)

    def bubble(self, c, cx, cy, r, amount=1.0):
        for x, y, nx, ny in ring_cells(cx, cy, r):
            k = lit(nx, ny)
            hue = self.TINTS[int((math.atan2(ny, nx) + math.pi) / (2 * math.pi) * 4 + 0.5) % 4]
            c.put(x, y, mix(hue, WHITE, 0.35 if k > 0.3 else 0.0), amount * (0.95 if k > 0.3 else 0.62))
        if r >= 2.5:
            c.put(int(cx + 0.45 * r), int(cy - 0.5 * r), WHITE, amount)
            for y in range(int(cy - r), int(cy + r) + 1):
                for x in range(int(cx - r), int(cx + r) + 1):
                    if math.hypot(x + 0.5 - cx, y + 0.5 - cy) < r - 0.8:
                        c.add(x, y, self.TINTS[1], 0.05 * amount)

    def pop(self, c, cx, cy, r, a):
        """Drops flying out from where a bubble was, a part `a` of the way through."""
        if a < 0 or a >= 1:
            return
        for j in range(8):
            ang = j * math.pi / 4 + 0.3
            d = r * (0.8 + 0.9 * a)
            c.add(int(round(cx + math.cos(ang) * d)), int(round(cy + math.sin(ang) * d)), self.TINTS[j % 4],
                  0.8 * (1 - a))

    def big(self, u):
        """Where the big bubble is on a breath out: (x, y, r), or None once it has popped."""
        cx, cy = self.RING
        if u < 0.45:
            e = ease(u / 0.45)
            return cx + 8.5 * e, cy - 0.3 * e, 3 + 3.2 * e
        if u < 0.86:
            v = (u - 0.45) / 0.41
            return cx + 8.5 + 14 * v, cy - 0.3 - 3.2 * v + 0.6 * math.sin(v * 9), 6.2 - 1.2 * v
        return None

    def small(self, u):
        if 0.5 <= u < 0.93:
            v = (u - 0.5) / 0.43
            return self.RING[0] + 3 + 10 * v, self.RING[1] - 1 - 5 * v, 1.5
        return None

    def breath(self, part, seconds, u):
        c = Canvas()
        t = u * seconds
        self.wand(c)
        if part == "in":
            self.film(c, u, t)
            return c
        if u < 0.45:
            self.film(c, 1 - u / 0.45, t)
        b = self.big(u)
        if b:
            self.bubble(c, *b)
        else:
            x, y, r = self.big(0.859)
            self.pop(c, x, y, r, (u - 0.86) / 0.12)
        s = self.small(u)
        if s:
            self.bubble(c, *s, amount=0.8)
        elif u >= 0.93:
            x, y, r = self.small(0.929)
            self.pop(c, x, y, 1.0, (u - 0.93) / 0.07)
        return c

    def settle(self, part, seconds, u, t):
        """A pause: the film fades and any bubble pops."""
        c = Canvas()
        self.wand(c)
        if part == "in":
            self.film(c, u * (1 - ease(t / 0.4)), u * seconds + t)
            return c
        b = self.big(u)
        if b:
            self.pop(c, *b, t / 0.4)
        s = self.small(u)
        if s:
            self.pop(c, s[0], s[1], 1.0, t / 0.3)
        return c

    def idle(self, i):
        c = Canvas()
        self.wand(c)
        w = math.sin(2 * math.pi * i / LOOP)
        self.bubble(c, self.RING[0] + 5.5, self.RING[1] - 0.2, 4.4 + 0.3 * w)
        return c

    def ready(self, t):
        c = Canvas()
        self.wand(c)
        x, y, r = self.RING[0] + 5.5, self.RING[1] - 0.2, 4.4
        if t < 0.5:
            v = t / 0.5
            self.bubble(c, x + 6 * v, y - 2 * v, r)
        else:
            self.pop(c, x + 6, y - 2, r, (t - 0.5) / 0.4)
        return c

    def rest(self, i):
        c = Canvas()
        self.wand(c)
        return c

    def stream(self, c, i, start=None):
        for j, (r, phase, drift) in enumerate(((3.5, 0.0, 1.0), (2.0, 0.22, 0.6), (4.5, 0.45, 1.3),
                                               (1.5, 0.63, 0.4), (3.0, 0.8, 0.9))):
            u = (i / LOOP + phase) % 1.0
            if start is not None and i < start + phase * 40:
                continue
            x = self.RING[0] + 4 + 26 * u * drift + 2 * math.sin(u * 6 + j)
            y = self.RING[1] + 2 - 18 * u
            self.bubble(c, x, y, r, 0.9)

    def party(self, i):
        c = Canvas()
        self.wand(c)
        self.stream(c, i, start=0)
        return c

    def cheer(self, i):
        c = Canvas()
        self.wand(c)
        self.stream(c, i)
        return c


# ---------------------------------------------------------------- volcano


class Volcano:
    """A volcano, for volcano breaths: it rumbles and its crater glows brighter on a big breath in, and it erupts on the
    breath out, the loud "Ahhh": lava shoots up and falls back, glowing streams run down its sides and cool, and a
    cloud of ash rises."""

    name = "volcano"
    CX = 16.5
    TOP, BASE = 6, 15
    ROCK = tones("#A08068", "#664A3A", "#342822")
    SPOTS = ((12, 11), (21, 12), (9, 14), (24, 14), (16, 13), (19, 9))
    CRATER_REST = rgb("#701808")
    LAVA = (rgb("#FFF0A0"), rgb("#FFB028"), rgb("#F05010"), rgb("#901C08"))
    ASH = rgb("#A8A0A0")
    # The eruption: launches over the first half of the breath out, each piece of lava flying until it lands.
    PIECES = 44
    GRAVITY = 34.0

    def half_width(self, y):
        """Half the cone's width on row y: narrow at the crater, wide at the foot, the sides a little concave."""
        t = (y - self.TOP) / (self.BASE - self.TOP)
        return 4.0 + 11.6 * t ** 1.35

    def top_at(self, x, cx):
        """The first row of rock at column x, or None where the cone is not."""
        for y in range(self.TOP, self.BASE + 1):
            if abs(x + 0.5 - cx) <= self.half_width(y):
                return y
        return None

    def cone(self, c, glow, dx=0, streams=0.0, cool=0.0):
        """
        The volcano shifted dx px (a rumble), its crater lit by `glow` (0 at rest, 1 full), and lava streams down its
        sides reaching `streams` of the way to the foot, cooled by `cool` (0 hot, 1 back to rock).
        """
        cx = self.CX + dx
        light, base, dark = self.ROCK
        for y in range(self.TOP, self.BASE + 1):
            hw = self.half_width(y)
            for x in range(int(cx - hw - 1), int(cx + hw + 2)):
                off = x + 0.5 - cx
                if abs(off) > hw:
                    continue
                tone = light if off > hw * 0.35 else dark if off < -hw * 0.45 else base
                c.put(x, y, tone)
        for x, y in self.SPOTS:
            c.put(x + dx, y, scale(self.ROCK[2], 0.9))
        # The crater: a notch in the top row, glowing.
        hot = mix(self.CRATER_REST, self.LAVA[1], glow)
        for x in range(int(cx - 2.5), int(cx + 2.5) + 1):
            c.put(x, self.TOP, hot)
        c.put(int(cx - 0.5), self.TOP + 1, mix(self.ROCK[2], self.LAVA[2], glow * 0.8))
        c.put(int(cx + 0.5), self.TOP + 1, mix(self.ROCK[2], self.LAVA[2], glow * 0.8))
        if glow > 0.02:
            soft_dot(c, cx, self.TOP - 0.5, 4.5, (1.0, 0.42, 0.10), 0.32 * glow)
        if streams > 0:
            head = self.TOP + 1 + (self.BASE - self.TOP - 1) * streams
            for y in range(self.TOP + 1, int(head) + 1):
                hw = self.half_width(y)
                color = mix(self.LAVA[1] if y > head - 2 else self.LAVA[2], self.ROCK[1], cool)
                for x in (int(cx - hw + 0.8), int(cx + hw - 0.8)):
                    c.put(x, y, color)

    def shake(self, frame, amount):
        """A 1 px rumble, more often as `amount` grows from 0 to 1."""
        return 1 if noise(frame, 21) < amount * 0.7 else 0

    def piece(self, j):
        """Piece of lava j: when it leaves (a part of the first half of the breath out) and how fast."""
        launch = 0.5 * (j / self.PIECES) ** 1.25
        vx = (noise(j, 31) - 0.5) * 14
        vy = -(13 + 10 * noise(j, 37))
        return launch, vx, vy

    def lava(self, c, j, age, cx=None):
        """Piece of lava j, `age` seconds after it left the crater: hot white-yellow, then orange, then red, until it
        lands on the rock or leaves the display."""
        if age < 0:
            return
        cx = self.CX if cx is None else cx
        _, vx, vy = self.piece(j)
        x = cx + vx * age
        y = self.TOP - 0.5 + vy * age + 0.5 * self.GRAVITY * age * age
        if y > H or age > 1.6:
            return
        ground = self.top_at(int(x), cx)
        if vy + self.GRAVITY * age > 0 and ground is not None and y >= ground:
            return
        heat = clamp(age / 1.1)
        color = mix(self.LAVA[0], self.LAVA[1], clamp(heat * 2)) if heat < 0.5 else mix(self.LAVA[1], self.LAVA[3], heat * 2 - 1)
        c.add(int(round(x)), int(round(y)), color, 1.0)

    def ash(self, c, born, t):
        """A puff of ash `t` seconds into the breath out, born at `born` seconds: it rises, spreads and fades."""
        a = (t - born) / 1.4
        if a < 0 or a >= 1:
            return
        x, y = self.CX + 3 * a, self.TOP - 2 - 9 * a
        r = 1.6 + 2.2 * a
        for yy in range(int(y - r) - 1, int(y + r) + 2):
            for xx in range(int(x - r) - 1, int(x + r) + 2):
                d = math.hypot(xx + 0.5 - x, yy + 0.5 - y) / r
                if d < 1:
                    c.add(xx, yy, self.ASH, 0.30 * (1 - a) * (1 - d * d))

    def erupting(self, c, part_t, seconds, launched_until):
        """The eruption's flying lava and ash, `part_t` seconds into the breath out; no piece leaves after
        `launched_until` (a part of the breath)."""
        for born in (0.05, 0.22, 0.4):
            self.ash(c, born * seconds, part_t)
        for j in range(self.PIECES):
            launch = self.piece(j)[0]
            if launch <= launched_until:
                self.lava(c, j, part_t - launch * seconds)

    def breath(self, part, seconds, u):
        c = Canvas()
        frame = int(round(u * seconds * FPS))
        if part == "in":
            # It rumbles more and more, its crater glowing brighter, and sparks hop out near the top of the breath.
            g = ease(u)
            self.cone(c, g, self.shake(frame, u * u))
            for k in range(3):
                hop = (u - 0.62 - 0.1 * k) / 0.14
                if 0 <= hop < 1:
                    c.add(int(self.CX + (k - 1) * 1.5), int(self.TOP - 1 - 3 * math.sin(math.pi * hop)), self.LAVA[0], 0.9)
            return c
        t = u * seconds
        glow = 1 - window(u, 0.45, 0.98)
        self.cone(c, glow, self.shake(frame, 1 - window(u, 0.0, 0.3)), window(u, 0.06, 0.5), window(u, 0.55, 0.96))
        self.erupting(c, t, seconds, u)
        return c

    def settle(self, part, seconds, u, t):
        """A pause: the glow sinks back and the rumble stops; lava already flying flies on, and the streams cool."""
        c = Canvas()
        k = ease(t / 0.8)
        if part == "in":
            self.cone(c, ease(u) * (1 - k))
            return c
        glow = (1 - window(u, 0.45, 0.98)) * (1 - k)
        streams = window(u, 0.06, 0.5)
        cool = max(window(u, 0.55, 0.96), k)
        self.cone(c, glow, 0, streams if cool < 0.99 else 0.0, cool)
        self.erupting(c, u * seconds + t, seconds, u)
        return c

    def idle(self, i):
        """The menu: a calm volcano breathing out a little smoke, its crater glowing softly."""
        c = Canvas()
        pulse = 0.5 - 0.5 * math.cos(2 * math.pi * i / LOOP)
        self.cone(c, 0.25 * pulse)
        self.ash(c, 0.0, 1.4 * ((i / LOOP + 0.5) % 1.0))
        return c

    def ready(self, t):
        c = Canvas()
        self.cone(c, 0.0)
        return c

    def rest(self, i):
        c = Canvas()
        self.cone(c, 0.0)
        return c

    def fountain(self, c, i, start=None):
        """A gentle fountain of golden sparks that never stops: one leaves every 5 frames and lives 35."""
        for k in range(0, LOOP, 5):
            if start is not None and k < start:
                continue
            age = ((i - k) % LOOP) / FPS
            if age >= 35 / FPS:
                continue
            vx = (noise(k, 41) - 0.5) * 10
            x = self.CX + vx * age
            y = self.TOP - 0.5 - 15 * age + 0.5 * 30 * age * age
            if y < self.TOP + 0.5:
                c.add(int(round(x)), int(round(y)), mix(self.LAVA[0], rgb("#FFE060"), noise(k, 43)), 1.0 - age)

    def stars(self, c, i):
        for j in range(7):
            x = 3 + noise(j, 51) * (W - 7)
            y = 1 + noise(j, 53) * 4
            u = (i / LOOP * 2 + noise(j, 57)) % 1.0
            if abs(x - self.CX) > 4:
                sparkle(c, x, y, math.sin(math.pi * u), rgb("#FFF2A0") if j % 2 else WHITE)

    def party(self, i):
        """It rumbles, then bursts into a fountain of coloured sparks, then settles into the cheer's golden fountain."""
        c = Canvas()
        t = i / FPS
        glow = window(t, 0.0, 0.8) * (1 - 0.4 * window(t, 2.0, 3.0))
        self.cone(c, 0.6 + 0.4 * glow if t > 0.8 else glow, self.shake(i, 1 - window(t, 0.8, 1.0)) if t < 1.0 else 0)
        colors = (rgb("#FF6C8C"), rgb("#FFE14A"), rgb("#6CB4FF"), rgb("#7CF0A0"), rgb("#FFFFFF"), rgb("#C89CFF"))
        for j in range(30):
            age = t - 0.8 - 0.6 * noise(j, 69)
            if 0 <= age < 1.4:
                vx = (noise(j, 61) - 0.5) * 22
                vy = -(11 + 6 * noise(j, 67))
                x, y = self.CX + vx * age, self.TOP - 0.5 + vy * age + 0.5 * 26 * age * age
                c.add(int(round(x)), int(round(y)), colors[j % len(colors)], 1.0 - age / 1.4)
        if i >= 60:
            self.fountain(c, i, start=60)
        if i >= 50:
            self.stars(c, i)
        return c

    def cheer(self, i):
        c = Canvas()
        self.cone(c, 0.6)
        self.fountain(c, i)
        self.stars(c, i)
        return c


PICTURES = (Dandelion(), Balloon(), Volcano(), Candles(), Pinwheel(), Bubbles())
