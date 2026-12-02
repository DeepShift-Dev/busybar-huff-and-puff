#!/usr/bin/env python3
"""
Draws Huff and Puff's two app icons: a dandelion clock, the app's first picture.

    python3 tools/make_icon.py [--preview <folder>]

Writes src/appmeta/icon_front_8x8.png (colour) and src/appmeta/icon_back_11x11.png (#888888 only), every pixel fully
opaque or fully clear; with --preview, enlarged copies to look at as well. Needs Pillow.

Both follow the BUSY Bar's icon rules. The front clock is a white puff of seeds with tufts along its top, in three tones
lit from the top right (white on the upper right, grey on the lower left), on a green stem with a leaf, also in three
tones. The back icon is the same clock in one grey with no shading: a filled puff ringed with seeds, its stem and leaf
drawn as lines.
"""

import sys
from pathlib import Path

from PIL import Image

CLEAR = (0, 0, 0, 0)
COLORS = {
    # The puff of seeds: lit, base, shaded.
    "W": (0xFF, 0xFF, 0xFF, 255),
    "G": (0xC4, 0xCA, 0xD8, 255),
    "g": (0x74, 0x7C, 0x8E, 255),
    # Stem and leaf: lit, base, shaded.
    "L": (0x96, 0xE0, 0x64, 255),
    "M": (0x4C, 0xA4, 0x3C, 255),
    "D": (0x28, 0x68, 0x28, 255),
    # The back icon's one grey.
    "#": (0x88, 0x88, 0x88, 255),
}

FRONT = (
    ".G.W.W..",
    "gGGWWWW.",
    ".GGGWWW.",
    "ggGGGWWW",
    ".gGGGWW.",
    "..gGM...",
    "LM..M...",
    ".DD.M...",
)

BACK = (
    "..#.#.#.#..",
    ".#.#####.#.",
    "..#######..",
    ".#########.",
    "..#######..",
    ".#.#####.#.",
    "..#.#.#.#..",
    ".....#.....",
    ".##..#.....",
    "..##.#.....",
    "....##.....",
)


def draw(rows):
    im = Image.new("RGBA", (len(rows[0]), len(rows)), CLEAR)
    for y, row in enumerate(rows):
        for x, mark in enumerate(row):
            if mark in COLORS:
                im.putpixel((x, y), COLORS[mark])
    return im


APPMETA = Path(__file__).resolve().parent.parent / "src/appmeta"


def main():
    front, back = draw(FRONT), draw(BACK)
    front.save(APPMETA / "icon_front_8x8.png")
    back.save(APPMETA / "icon_back_11x11.png")
    if len(sys.argv) == 3 and sys.argv[1] == "--preview":
        out = Path(sys.argv[2])
        out.mkdir(parents=True, exist_ok=True)
        for name, im, size in (("front", front, 192), ("back", back, 176)):
            on_black = Image.new("RGBA", im.size, (0, 0, 0, 255))
            on_black.alpha_composite(im)
            on_black.resize((size, size), Image.NEAREST).save(out / f"icon-{name}.png")


if __name__ == "__main__":
    main()
