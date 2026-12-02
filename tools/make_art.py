#!/usr/bin/env python3
"""
Draws Huff and Puff's animations: one .anim per picture under src/animations.

    python3 tools/make_art.py [--sheets <folder>] [--only <picture>]

Everything is drawn by the code in tools/art. The frames are packed by the BUSY Bar firmware's own encoder
(scripts/seq2anim.py of github.com/busy-app/busybar-firmware), so the script needs those scripts and Pillow:

    BUSY_FIRMWARE_SCRIPTS=<path to busybar-firmware/scripts> python3 tools/make_art.py

--sheets also writes enlarged strips of the frames, to look at without a BUSY Bar; --only draws one picture.

Why animation files: the firmware plays a .anim by itself at 25 frames a second, while the app only names the file
and the section to play. Drawn from the app's JavaScript, a balloon would move three or four times a second.

Each picture's file holds a named section for every moment the app shows:

    idle            the menu's loop
    ready           from the menu's look to the resting picture, before the first breath
    rest            the resting picture's loop, while paused and while "Ready" counts after a pause
    in2 in3 in4     a breath in of 2, 3 or 4 seconds (the three paces), from the rest to full
    out3 out4 out5  a breath out, from full back to the rest
    si3_4, so4_2    a pause: from where a breath in (si) or out (so) of that many seconds stood, at that eighth of
                    it, back to the rest
    party, cheer    the happy ending, from the rest, then its loop

Two things the firmware does shape the file (measured in BUSY Bar Emulator):

- An animation that has played to its end does not take a new section. So every section that plays once ends with
  PAD frames of its last picture: it is still playing when the app names the next one, even if a little late.
- A section starts on the picture the one before it ended on, so nothing jumps where they meet: every breath starts
  and ends on the resting picture.
"""

import math
import os
import sys
import types
from pathlib import Path

from PIL import Image

from art.draw import FPS, H, W
from art.pictures import LOOP, PICTURES

HERE = Path(__file__).resolve().parent
APP = HERE.parent
ENCODER = Path(os.environ.get("BUSY_FIRMWARE_SCRIPTS", APP.parent / ".tools/firmware-encoder/scripts"))
OUT = APP / "src/animations"

# The paces' seconds (src/pace.ts): a new length needs its sections here first; a test checks that none is missing.
IN_SECONDS = (3, 4, 5)
OUT_SECONDS = (4, 5, 6)
# A pause settles from the nearest eighth of the breath it cut short (SETTLE_STEPS in src/pictures.ts), in a second.
SETTLE_STEPS = 8
SETTLE_FRAMES = 25
# The frames of its last picture that every play-once section ends with: two seconds of grace for the app.
PAD = 50
# "Ready" stands for up to four and a half seconds while its section reaches the rest in one.
READY_FRAMES = 25
READY_PAD = 100
# The party lasts exactly as long as one pass of the cheer's loop, and ends where the cheer begins.
PARTY_FRAMES = LOOP


def sections_of(picture):
    """Every section of a picture: the play-once ones in order, and the loops."""
    once = {"ready": [picture.ready(i / FPS) for i in range(READY_FRAMES + 1)]}
    for seconds in IN_SECONDS:
        count = seconds * FPS
        once[f"in{seconds}"] = [picture.breath("in", seconds, i / count) for i in range(count + 1)]
    for seconds in OUT_SECONDS:
        count = seconds * FPS
        once[f"out{seconds}"] = [picture.breath("out", seconds, i / count) for i in range(count + 1)]
    for part, lengths, steps in (("in", IN_SECONDS, range(1, SETTLE_STEPS + 1)),
                                 ("out", OUT_SECONDS, range(0, SETTLE_STEPS))):
        for seconds in lengths:
            for step in steps:
                u = step / SETTLE_STEPS
                frames = [picture.settle(part, seconds, u, i / FPS) for i in range(SETTLE_FRAMES + 1)]
                once[f"s{part[0]}{seconds}_{step}"] = frames
    once["party"] = [picture.party(i) for i in range(PARTY_FRAMES)]
    loops = {
        "idle": [picture.idle(i) for i in range(LOOP)],
        "rest": [picture.rest(i) for i in range(LOOP)],
        "cheer": [picture.cheer(i) for i in range(LOOP)],
    }
    return once, loops


def lay_out(once, loops):
    """Puts the sections one after another, each play-once one with frames of its last picture after it."""
    frames, sections = [], []
    for name, part in once.items():
        pad = READY_PAD if name == "ready" else PAD
        sections.append((name, len(frames), len(frames) + len(part) + pad - 1))
        frames += part + [part[-1]] * pad
    for name, part in loops.items():
        sections.append((name, len(frames), len(frames) + len(part) - 1))
        frames += part
    return frames, sections


def encoder():
    """The firmware's converter, handed pictures instead of files. Its command line wants colorlog, unused here."""
    sys.modules.setdefault("colorlog", types.ModuleType("colorlog"))
    sys.path.insert(0, str(ENCODER))
    try:
        import seq2anim
    except ImportError as e:
        raise SystemExit(f"The firmware's encoder was not found in {ENCODER} ({e}). Set BUSY_FIRMWARE_SCRIPTS.")

    class Direct:
        @staticmethod
        def open(picture):
            return picture.copy()

    seq2anim.Image = Direct
    return seq2anim.BSBAnimConverter()


def save_anim(convert, name, frames, sections):
    """Packs the frames (canvases) into src/animations/<name>.anim. Repeated canvases are turned into pictures once."""
    images, made = [], {}
    for frame in frames:
        if id(frame) not in made:
            made[id(frame)] = frame.image()
        images.append(made[id(frame)])
    OUT.mkdir(parents=True, exist_ok=True)
    path = OUT / f"{name}.anim"
    meta = {"fps": FPS, "color_mode": "argb8888", "sections": [{"name": n, "start": a, "end": b} for n, a, b in sections]}
    with open(path, "wb") as out:
        convert._do_convert(meta, images, out)
    print(f"  {path.relative_to(APP)}: {len(frames)} frames, {len(sections)} sections, {path.stat().st_size // 1024} KiB")


def save_strip(folder, name, frames, scale=6, step=3, per_row=6):
    """Every `step`-th frame of a section, enlarged, on black."""
    shown = frames[::step] + ([frames[-1]] if (len(frames) - 1) % step else [])
    rows = math.ceil(len(shown) / per_row)
    sheet = Image.new("RGBA", (per_row * (W + 1) * scale, rows * (H + 1) * scale), (40, 40, 40, 255))
    for i, frame in enumerate(shown):
        im = Image.new("RGBA", (W, H), (0, 0, 0, 255))
        im.alpha_composite(frame.image())
        sheet.paste(im.resize((W * scale, H * scale), Image.NEAREST),
                    ((i % per_row) * (W + 1) * scale, (i // per_row) * (H + 1) * scale))
    folder.mkdir(parents=True, exist_ok=True)
    sheet.save(folder / f"{name}.png")


def main():
    args = sys.argv[1:]
    sheets = Path(args[args.index("--sheets") + 1]) if "--sheets" in args else None
    only = args[args.index("--only") + 1] if "--only" in args else None
    convert = encoder()

    # Animations this script no longer draws must not stay in the app's package.
    wanted = {p.name for p in PICTURES}
    for old in OUT.glob("*.anim"):
        if old.stem not in wanted:
            old.unlink()
            print(f"  removed {old.relative_to(APP)}")

    for picture in PICTURES:
        if only and picture.name != only:
            continue
        once, loops = sections_of(picture)
        frames, sections = lay_out(once, loops)
        save_anim(convert, picture.name, frames, sections)
        if sheets:
            for section in ("idle", "ready", "in3", "out4", "si3_4", "so4_3", "party", "cheer"):
                part = once.get(section) or loops.get(section)
                save_strip(sheets, f"{picture.name}-{section}", part)


if __name__ == "__main__":
    main()
