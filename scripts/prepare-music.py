"""Makes the web versions of the music (public/audio/) from the originals in music-src/ (gitignored).

    python scripts/prepare-music.py      needs ffmpeg, numpy, scipy

Sources, all Kevin MacLeod, CC BY 4.0: https://incompetech.com/music/royalty-free/mp3-royaltyfree/<Title>.mp3
What is changed is stated on /credits, as the licence asks (src/content/credits.ts).
"""
import subprocess
from pathlib import Path

import numpy as np
from scipy.signal import butter, sosfilt

ROOT = Path(__file__).resolve().parent.parent
SRC, OUT, RATE = ROOT / 'music-src', ROOT / 'public' / 'audio', 44100


def read(name, *filters):
    chain = ['-af', ','.join(filters)] if filters else []
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(SRC / name), *chain, '-ac', '2', '-ar', str(RATE), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).astype(np.float64)


def write(audio, name, title, kbps):
    # Constant bit rate: a browser can then jump to an exact place, which the opening relies on.
    tags = ['-metadata', f'title={title}', '-metadata', 'artist=Kevin MacLeod (incompetech.com)', '-metadata', 'copyright=CC BY 4.0, https://creativecommons.org/licenses/by/4.0/']
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '2', '-i', '-', '-c:a', 'libmp3lame', '-b:a', f'{kbps}k', *tags, str(OUT / name)], input=np.clip(audio, -1, 1).astype(np.float32).tobytes(), check=True)
    print(f'{name}: {len(audio) / RATE:.2f} s, {(OUT / name).stat().st_size / 1e6:.2f} MB')


def ramp(n):
    return np.linspace(0, 1, max(1, n))[:, None]


# Opening. 89.005 BPM, first beat at 0.006 s; the film's bars are 2.6533 s (INTRO in components/three/config.ts).
# Bar 28 (one bar of build) and bar 29, where the full riff comes back: it lands on INTRO.hit.
BAR, HIT, LENGTH = 4 * 60 / 89.005, 2.65, 27.0
speed = BAR / 2.6533
drop = 0.006 + 28 * BAR
cut = drop - HIT * speed
film = read('Organic Grunge.mp3', f'atrim=start={cut:.5f}:duration={LENGTH * speed:.5f}', 'asetpts=PTS-STARTPTS', f'asetrate={RATE * speed:.3f}', f'aresample={RATE}')
# The build plays through the speaker of the phone in the first shot, then the room opens up.
phone = sosfilt(butter(4, [420, 3000], 'bandpass', fs=RATE, output='sos'), film.mean(axis=1))
phone = np.repeat(np.tanh(phone * 5)[:, None] * 0.17, 2, axis=1)
at, soft = int(HIT * RATE), int(0.012 * RATE)
mix = np.zeros((len(film), 1)); mix[at - soft:at] = ramp(soft); mix[at:] = 1
film = phone * (1 - mix) + film * mix
film[:int(0.5 * RATE)] *= ramp(int(0.5 * RATE)) ** 1.5
film[-RATE:] *= ramp(RATE)[::-1]
write(film, 'organic-grunge-film.mp3', 'Organic Grunge (film cut)', 160)

write(read('Neo Western.mp3'), 'neo-western.mp3', 'Neo Western', 128)
write(read('ZigZag.mp3'), 'zigzag.mp3', 'ZigZag', 128)
