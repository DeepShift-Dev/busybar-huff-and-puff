#!/usr/bin/env python3
"""
Makes Huff and Puff's sounds: every .snd under src/sounds.

    python3 tools/make_sounds.py

A .snd file is plain sound samples with no header: 16-bit, little-endian, one channel, 44100 a second (what the
BUSY Bar firmware's own converter, scripts/audio.py, writes). The sounds are computed outright; nothing else is
needed. Each is scaled so that its loudest tenth of a second sits at a set level (LEVELS, in dB below full scale),
the levels this author's apps share: soft sounds that come often, a clearer one for the ending.

    in    a soft rising "whoo" as a breath in begins: a round note that slides up
    out   the same note sliding down, a little longer, as a breath out begins
    tick  a small wooden tick on Ready's 3, 2 and 1
    done  a happy tune of five bell-like notes for the ending
"""

import math
import struct
from pathlib import Path

RATE = 44100
OUT = Path(__file__).resolve().parent.parent / "src/sounds"

# The loudest 100 ms of each sound, in dBFS: soft (-24 to -17) for the frequent ones, cue (-16 to -11) for the end.
LEVELS = {"in": -20.0, "out": -20.0, "tick": -22.0, "done": -14.0}


def glide(start_hz, end_hz, seconds):
    """A round note sliding from one pitch to another, with a slow vibrato, rising in and dying away smoothly."""
    count = int(RATE * seconds)
    out, phase = [], 0.0
    for i in range(count):
        t = i / count
        hz = start_hz * (end_hz / start_hz) ** (t * t * (3 - 2 * t))
        hz *= 1 + 0.012 * math.sin(2 * math.pi * 5.5 * i / RATE)
        phase += 2 * math.pi * hz / RATE
        envelope = min(1.0, i / (RATE * 0.08)) * (1 - t) ** 1.3
        out.append(envelope * (math.sin(phase) + 0.22 * math.sin(2 * phase) + 0.06 * math.sin(3 * phase)))
    return out


def bell(hz, seconds, strength=1.0):
    """A bell-like note: a quick strike that rings away, with a bright partial that fades first."""
    count = int(RATE * seconds)
    out = []
    for i in range(count):
        t = i / RATE
        strike = min(1.0, i / (RATE * 0.004))
        tail = min(1.0, (count - i) / (RATE * 0.02))
        body = math.exp(-4.0 * t) * math.sin(2 * math.pi * hz * t)
        shine = 0.35 * math.exp(-11.0 * t) * math.sin(2 * math.pi * hz * 4.0 * t)
        out.append(strength * strike * tail * (body + shine))
    return out


def tick():
    count = int(RATE * 0.09)
    return [math.exp(-60.0 * i / RATE) * (math.sin(2 * math.pi * 1250 * i / RATE)
            + 0.4 * math.sin(2 * math.pi * 2630 * i / RATE)) * min(1.0, (count - i) / (RATE * 0.01))
            for i in range(count)]


def at(parts):
    """Lays sounds on a timeline: parts are (start in seconds, samples)."""
    length = max(int(RATE * start) + len(samples) for start, samples in parts)
    out = [0.0] * length
    for start, samples in parts:
        offset = int(RATE * start)
        for i, value in enumerate(samples):
            out[offset + i] += value
    return out


C5, E5, G5, C6, E6 = 523.25, 659.25, 783.99, 1046.5, 1318.5

SOUNDS = {
    "in": glide(330, 523, 0.62),
    "out": glide(523, 300, 0.76),
    "tick": tick(),
    "done": at([(0.00, bell(C5, 0.6)), (0.14, bell(E5, 0.6)), (0.28, bell(G5, 0.6)), (0.42, bell(C6, 0.9)),
                (0.72, bell(E6, 0.98, 0.7))]),
}


def loudest(samples):
    """The highest RMS over any 100 ms window (in steps of 10 ms), as a fraction of full scale."""
    window, step, best = int(RATE * 0.1), int(RATE * 0.01), 0.0
    for start in range(0, max(1, len(samples) - window + 1), step):
        part = samples[start:start + window]
        best = max(best, math.sqrt(sum(v * v for v in part) / len(part)))
    return best


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for name, samples in SOUNDS.items():
        gain = 10 ** (LEVELS[name] / 20) / loudest(samples)
        scaled = [v * gain for v in samples]
        peak = max(abs(v) for v in scaled)
        if peak > 10 ** (-1 / 20):
            raise SystemExit(f"{name}: its peak would pass -1 dBFS")
        data = b"".join(struct.pack("<h", int(round(max(-1.0, min(1.0, v)) * 32767))) for v in scaled)
        (OUT / f"{name}.snd").write_bytes(data)
        print(f"  src/sounds/{name}.snd: {round(len(samples) / RATE * 1000)} ms, {len(data)} bytes")


if __name__ == "__main__":
    main()
