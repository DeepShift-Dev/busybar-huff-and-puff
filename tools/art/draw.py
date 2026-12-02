"""
Drawing helpers shared by the pictures: a canvas of light, a few curves, and pixel shapes.

A frame is drawn as light on black: each pixel holds red, green and blue from 0 to 1. `put` paints a pixel over
what is there, `add` adds light (for glows, smoke and sparkles). `image()` turns it into a picture, where black stays
clear so the BUSY Bar's own black shows through.
"""

import math

from PIL import Image

FPS = 25
# The picture's place on the front display: it fills the right of the display (x 37 to 71), the words stand on the
# left (x 1 to 35). Pictures keep to x 0 to 33 of their canvas while still, for the display's 1 px margin.
W, H = 35, 16
PICTURE_X = 37


def clamp(v, lo=0.0, hi=1.0):
    return lo if v < lo else hi if v > hi else v


def lerp(a, b, t):
    return a + (b - a) * t


def mix(a, b, t):
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))


def scale(color, k):
    return tuple(v * k for v in color)


def ease(u):
    """Slow, fast, slow."""
    return (1 - math.cos(math.pi * clamp(u))) / 2


def smooth(u):
    u = clamp(u)
    return u * u * (3 - 2 * u)


def window(u, a, b):
    """0 before a, 1 after b, smooth between."""
    if b <= a:
        return 1.0 if u >= b else 0.0
    return smooth((u - a) / (b - a))


def rgb(hex_color):
    """'#RRGGBB' as light from 0 to 1."""
    h = hex_color.lstrip("#")
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))


def noise(i, seed=0):
    """A repeatable number from 0 to 1 for a whole number: flicker and scatter that are the same every run."""
    x = math.sin(i * 12.9898 + seed * 78.233) * 43758.5453
    return x - math.floor(x)


class Canvas:
    def __init__(self, width=W, height=H):
        self.width, self.height = width, height
        self.px = [[0.0, 0.0, 0.0] for _ in range(width * height)]

    def inside(self, x, y):
        return 0 <= x < self.width and 0 <= y < self.height

    def put(self, x, y, color, amount=1.0):
        """Covers the pixel by `amount` (1 paints it outright)."""
        x, y = int(x), int(y)
        if self.inside(x, y) and amount > 0:
            p = self.px[y * self.width + x]
            a = clamp(amount)
            for i in range(3):
                p[i] = p[i] * (1 - a) + color[i] * a

    def add(self, x, y, color, amount=1.0):
        x, y = int(x), int(y)
        if self.inside(x, y) and amount > 0:
            p = self.px[y * self.width + x]
            for i in range(3):
                p[i] += color[i] * amount

    def get(self, x, y):
        return tuple(self.px[y * self.width + x]) if self.inside(x, y) else (0.0, 0.0, 0.0)

    def image(self):
        im = Image.new("RGBA", (self.width, self.height), (0, 0, 0, 0))
        data = []
        for p in self.px:
            # Steps of four keep the files small and are finer than the eye sees on the LEDs.
            r, g, b = (min(252, int(round(clamp(c) * 63)) * 4) for c in p)
            data.append((r, g, b, 255) if r + g + b >= 16 else (0, 0, 0, 0))
        im.putdata(data)
        return im


def ellipse_cells(cx, cy, rx, ry, narrow=0.0):
    """
    The pixels whose centres lie inside an ellipse, and for each where it sits in it: (x, y, nx, ny), with nx and
    ny from -1 to 1. `narrow` tapers the lower half, as a balloon does toward its knot.
    """
    cells = []
    for y in range(int(math.floor(cy - ry)) - 1, int(math.ceil(cy + ry)) + 2):
        for x in range(int(math.floor(cx - rx)) - 1, int(math.ceil(cx + rx)) + 2):
            ny = (y + 0.5 - cy) / ry
            r = rx * (1 - narrow * max(0.0, ny) ** 1.5)
            nx = (x + 0.5 - cx) / r
            if nx * nx + ny * ny <= 1.0:
                cells.append((x, y, nx, ny))
    return cells


def lit(nx, ny):
    """How much a point of a round shape faces the light, which comes from the top right: -1 to 1."""
    return 0.55 * nx - 0.83 * ny


def ring_cells(cx, cy, r):
    """A one-pixel ring of radius r: the pixels whose centres lie within half a pixel of the circle."""
    cells = []
    for y in range(int(cy - r) - 2, int(cy + r) + 3):
        for x in range(int(cx - r) - 2, int(cx + r) + 3):
            d = math.hypot(x + 0.5 - cx, y + 0.5 - cy)
            if abs(d - r) <= 0.5:
                cells.append((x, y, (x + 0.5 - cx) / max(r, 0.01), (y + 0.5 - cy) / max(r, 0.01)))
    return cells


def soft_dot(c, x0, y0, radius, color, strength):
    """A soft point of light around (x0, y0)."""
    for y in range(int(y0 - radius) - 1, int(y0 + radius) + 2):
        for x in range(int(x0 - radius) - 1, int(x0 + radius) + 2):
            near = clamp(1 - math.hypot(x + 0.5 - x0, y + 0.5 - y0) / radius)
            c.add(x, y, color, near * near * strength)


def sparkle(c, x, y, size, color):
    """A four-pointed twinkle: the centre and, as `size` grows from 0 to 1, its four rays."""
    if size <= 0:
        return
    x, y = int(round(x)), int(round(y))
    c.add(x, y, color, min(1.0, 0.5 + size))
    arm = scale(color, 0.55 * size)
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        c.add(x + dx, y + dy, arm)
    if size > 0.7:
        far = scale(color, 0.35 * (size - 0.7) / 0.3)
        for dx, dy in ((2, 0), (-2, 0), (0, 2), (0, -2)):
            c.add(x + dx, y + dy, far)
