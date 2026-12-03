"""Makes the wave data for the dispatcher call player.

It measures how loud the call is 20 times a second and saves those numbers
(0 = silent, 100 = loudest) in audio/dispatcher-call-wave.json. The page draws
one bar per number, so the bars you see are the real recording.

How the call file was made (Task 3e, with ffmpeg):
  1. Put a short 1 kHz beep over the client's company name, at 0:01.06-0:01.72
     and 2:15.29-2:15.90. Nothing else was cut.
  2. Raised the volume to a normal web level (-18 LUFS).
  3. Saved it as a small MP3 (mono, 48 kbps): audio/dispatcher-call.mp3.

Run it (needs ffmpeg and Python, no extra packages):
  ffmpeg -i audio/dispatcher-call.mp3 -ar 16000 -ac 1 call.wav
  python3 tools/make-call-wave.py call.wav audio/dispatcher-call-wave.json
"""
import array
import json
import math
import sys
import wave

PER_SECOND = 20          # bars per second of audio
QUIET_DB, LOUD_DB = -45, -10  # loudness range that maps to 0..100
CURVE = 1.5  # above 1 spreads out the loud parts, so the wave has more shape

source, target = sys.argv[1], sys.argv[2]
recording = wave.open(source)
rate = recording.getframerate()
samples = array.array("h", recording.readframes(recording.getnframes()))
window = rate // PER_SECOND

peaks = []
for start in range(0, len(samples), window):
    chunk = samples[start:start + window]
    rms = math.sqrt(sum(s * s for s in chunk) / len(chunk))  # average loudness
    db = 20 * math.log10(rms / 32768 + 1e-9)
    level = (db - QUIET_DB) / (LOUD_DB - QUIET_DB)
    peaks.append(round(min(max(level, 0), 1) ** CURVE * 100))

with open(target, "w") as out:
    json.dump({"perSecond": PER_SECOND, "seconds": round(len(samples) / rate, 2), "peaks": peaks},
              out, separators=(",", ":"))
print(f"{len(peaks)} bars, {len(samples) / rate:.2f} s")
