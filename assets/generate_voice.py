"""Synthesises the robotic "SEEEGAAA" boot voice into assets/audio/sega.wav. Run: python3 assets/generate_voice.py

A formant synthesiser: sawtooth voices held on one chord, shaped by the resonances of each vowel,
then crushed to the eight-bit PCM a Mega Drive would have streamed.
"""
import wave
from pathlib import Path

import numpy as np
from scipy.signal import butter, lfilter, sosfilt

OUT = Path(__file__).resolve().parent / 'audio' / 'sega.wav'
RATE, SAMPLED = 44100, 14700
LENGTH = 2.3
# Time, then centre frequencies of the first four formants.
FORMANTS = np.array([
    [0.00, 430, 2000, 2650, 3500],
    [0.24, 480, 1950, 2600, 3500],
    [1.02, 460, 2020, 2620, 3500],
    [1.13, 280, 2150, 2400, 3400],
    [1.19, 280, 1950, 2250, 3400],
    [1.29, 720, 1220, 2550, 3450],
    [2.30, 760, 1180, 2550, 3450],
])
WIDTHS = [80, 110, 150, 220]
GAINS = [1, .75, .4, .22]
# Voicing level: the sibilant is unvoiced and the G closes the mouth almost completely.
VOICED = np.array([[0, 0], [.17, 0], [.23, 1], [1.07, 1], [1.13, .1], [1.185, .07], [1.22, 1], [1.85, .9], [2.28, 0], [2.3, 0]])
# B flat, F and B flat: an open chord, so the robots sound like a choir.
CHORD = [(116.5, 1), (174.6, .8), (233.1, .45)]


def saw(f):
    phase = np.cumsum(f) / RATE
    return 2 * (phase % 1) - 1


def resonate(x, centres, width):
    """A two-pole resonator whose centre moves in short blocks."""
    out, block, zi = np.zeros_like(x), 128, np.zeros(2)
    r = np.exp(-np.pi * width / RATE)
    for i in range(0, len(x), block):
        w = 2 * np.pi * centres[min(i + block // 2, len(x) - 1)] / RATE
        a = [1, -2 * r * np.cos(w), r * r]
        gain = (1 - r) * np.sqrt(1 - 2 * r * np.cos(2 * w) + r * r)
        out[i:i + block], zi = lfilter([gain], a, x[i:i + block], zi=zi)
    return out


def noise(n, low, high, seed):
    sos = butter(4, [low, high], 'bandpass', fs=RATE, output='sos')
    return sosfilt(sos, np.random.default_rng(seed).uniform(-1, 1, n))


def build():
    t = np.arange(int(LENGTH * RATE)) / RATE
    # The pitch is flat apart from one step down on the second syllable, as a machine would sing it.
    glide = np.interp(t, [0, 1.12, 1.2, LENGTH], [1.122, 1.122, 1, 1])
    source = np.zeros_like(t)
    for f, level in CHORD:
        for cents in (-2, 2):
            source += level * saw(f * glide * 2 ** (cents / 1200))
    source *= np.interp(t, *VOICED.T)
    voice = sum(g * resonate(source, np.interp(t, FORMANTS[:, 0], FORMANTS[:, i + 1]), WIDTHS[i]) for i, g in enumerate(GAINS))
    voice /= np.abs(voice).max()
    # Ring modulation gives the metallic edge.
    voice *= .72 + .28 * np.sign(np.sin(2 * np.pi * 58.27 * t))

    hiss = noise(len(t), 4300, 7000, 1) * np.interp(t, [0, .03, .15, .22], [0, 1, 1, 0])
    burst = noise(len(t), 1400, 2600, 2) * np.interp(t, [1.178, 1.182, 1.2, 1.23], [0, 1, .5, 0])
    mix = voice + .5 * hiss / np.abs(hiss).max() + .35 * burst / np.abs(burst).max()

    delay = int(.09 * RATE)
    for n in range(delay, len(mix), delay):
        mix[n:n + delay] += .22 * mix[n - delay:n][:len(mix[n:n + delay])]
    mix *= np.interp(t, [0, LENGTH - .12, LENGTH], [1, 1, 0])
    mix = np.tanh(1.5 * mix / np.abs(mix).max())
    low = mix[::RATE // SAMPLED]
    return np.uint8(np.round(low / np.abs(low).max() * 120 + 128))


if __name__ == '__main__':
    OUT.parent.mkdir(exist_ok=True)
    with wave.open(str(OUT), 'wb') as f:
        f.setnchannels(1)
        f.setsampwidth(1)
        f.setframerate(SAMPLED)
        f.writeframes(build().tobytes())
