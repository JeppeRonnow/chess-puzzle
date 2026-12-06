"""Synthesize the app's sound effects into assets/sounds/*.wav.

All sounds are generated from scratch here (no samples), so they're free to use.
Tweak the parameters and re-run:  python scripts/generate-sounds.py
"""
import os
import wave

import numpy as np

SR = 44100
OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'sounds')
rng = np.random.default_rng(7)


def t(dur):
    return np.arange(int(SR * dur)) / SR


def env(dur, attack=0.002, decay=0.05):
    x = t(dur)
    a = np.clip(x / attack, 0, 1)
    return a * np.exp(-x / decay)


def tone(freq, dur, decay, attack=0.002, harmonics=((1, 1.0),), glide=0.0):
    """Sine-based tone; `glide` bends pitch down by that fraction over the decay."""
    x = t(dur)
    f = freq * (1 - glide * (1 - np.exp(-x / max(decay, 1e-4))))
    phase = 2 * np.pi * np.cumsum(f) / SR
    sig = sum(amp * np.sin(phase * h) for h, amp in harmonics)
    return sig * env(dur, attack, decay)


def click(dur, decay, cutoff=0.35):
    """Short filtered noise burst for the 'contact' part of a wooden knock."""
    n = rng.standard_normal(int(SR * dur))
    # simple one-pole low-pass to take the hiss off
    out = np.zeros_like(n)
    for i in range(1, len(n)):
        out[i] = out[i - 1] + cutoff * (n[i] - out[i - 1])
    return out * env(dur, 0.0005, decay)


def mix(*parts):
    length = max(int(SR * offset) + len(p) for offset, p in parts)
    out = np.zeros(length)
    for offset, p in parts:
        start = int(SR * offset)
        end = min(length, start + len(p))
        if start < length:
            out[start:end] += p[: end - start]
    return out


def pad(sig, length):
    return np.pad(sig, (0, max(0, length - len(sig))))


def write(name, sig, peak=0.8):
    sig = sig / (np.max(np.abs(sig)) or 1) * peak
    # tiny fade-out to avoid a click at the end
    fade = min(len(sig), int(SR * 0.01))
    sig[-fade:] *= np.linspace(1, 0, fade)
    data = (sig * 32767).astype(np.int16)
    os.makedirs(OUT, exist_ok=True)
    with wave.open(os.path.join(OUT, name + '.wav'), 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(data.tobytes())
    print(f'{name}.wav  {len(sig) / SR * 1000:.0f} ms')


# Wooden "tok": body resonance + contact click.
def knock(freq, dur, body_decay, click_amt):
    body = tone(freq, dur, body_decay, harmonics=((1, 1.0), (2.7, 0.25)), glide=0.12)
    return mix((0, body), (0, click(dur, 0.006) * click_amt))


bell = ((1, 1.0), (2.0, 0.35), (3.0, 0.12), (4.2, 0.06))

sounds = {
    # Regular move: soft, warm knock.
    'move': knock(520, 0.12, 0.035, 0.35),
    # Capture: lower, punchier double hit.
    'capture': mix(
        (0, knock(380, 0.16, 0.045, 0.6)),
        (0.018, knock(640, 0.12, 0.03, 0.4) * 0.7),
    ),
    # Check: the move knock with a bright ping on top.
    'check': mix(
        (0, knock(520, 0.12, 0.035, 0.35)),
        (0.01, tone(1568, 0.35, 0.09, harmonics=bell) * 0.45),
    ),
    # Wrong move: soft descending "bonk-bonk".
    'wrong': mix(
        (0, tone(392, 0.18, 0.07, attack=0.004, harmonics=((1, 1), (2, 0.3), (3, 0.15)), glide=0.06)),
        (0.12, tone(311, 0.28, 0.1, attack=0.004, harmonics=((1, 1), (2, 0.3), (3, 0.15)), glide=0.08)),
    ),
    # Solved: little rising bell arpeggio (C6 E6 G6 C7).
    'solved': mix(*[
        (i * 0.075, tone(f, 0.7, 0.22 if i == 3 else 0.12, harmonics=bell) * (1.0 if i == 3 else 0.75))
        for i, f in enumerate([1047, 1319, 1568, 2093])
    ]),
}

for name, sig in sounds.items():
    write(name, sig, peak=0.55 if name in ('move', 'capture') else 0.5)
