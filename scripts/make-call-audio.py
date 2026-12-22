#!/usr/bin/env python3
"""Make the caller recordings for one phone-call scenario from content/calls/<scenario>.json.

The voice engine and the reference voice are NOT in this public repository. They come
from the team's voice tool (VoxCPM2 + Whisper check, `tts.py`) and a reference
recording with its transcript next to it (`<voice>.wav` + `<voice>.txt`).

  python scripts/make-call-audio.py --tts-dir /path/to/tools/promo \
         --voice /path/to/voices/kadin-a.wav [--lang tr] [--nodes n1,n3] [--asr medium]

For every node with speaker "caller" it reads the text exactly as written in
content/calls/<scenario>.json, makes each sentence separately (each one is checked by Whisper and
retried with another seed if it drifts from the text), joins them with 0.35 s pauses,
normalises loudness to -16 LUFS and writes public/audio/<scenario>/<node>.<lang>.mp3
(mono, 80 kbps). Then it checks every MP3 again: transcript vs text (CER), duration and
peak level, and prints a report. Run it at low priority on a shared machine:
  nice -n 15 python scripts/make-call-audio.py ... --threads 2
"""
import argparse
import json
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
GAP = 0.35


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--tts-dir", required=True, help="folder that holds tts.py")
    ap.add_argument("--voice", required=True, help="reference .wav (with a .txt transcript next to it)")
    ap.add_argument("--scenario", default="call-01", help="scenario id: content/calls/<id>.json")
    ap.add_argument("--lang", default="tr")
    ap.add_argument("--nodes", default="", help="comma-separated node ids (default: all caller nodes)")
    ap.add_argument("--asr", default="medium", help="Whisper size for the check (medium | small)")
    ap.add_argument("--threads", type=int, default=None)
    ap.add_argument("--seed", type=int, default=7)
    ap.add_argument("--bitrate", default="80k")
    ap.add_argument("--check-only", action="store_true", help="only re-check existing MP3s")
    a = ap.parse_args()

    sys.path.insert(0, str(Path(a.tts_dir).resolve()))
    import tts  # noqa: E402  (the team's voice tool, outside this repo)

    voice = Path(a.voice).resolve()
    if not voice.exists() or not voice.with_suffix(".txt").exists():
        sys.exit(f"need {voice} and {voice.with_suffix('.txt')} (reference recording + its transcript)")

    call = json.loads((ROOT / "content" / "calls" / f"{a.scenario}.json").read_text(encoding="utf-8"))
    want = {n for n in a.nodes.split(",") if n}
    lines = [(nid, node["text"][a.lang]) for nid, node in call["nodes"].items()
             if node.get("speaker") == "caller" and (not want or nid in want)]
    outdir = ROOT / "public" / "audio" / call["id"]
    outdir.mkdir(parents=True, exist_ok=True)

    v = tts.Voice(engine="voxcpm", asr=a.asr, threads=a.threads)

    if not a.check_only:
        for nid, text in lines:
            print(f"\n== {nid}: {text}", flush=True)
            parts = []
            for i, sent in enumerate(tts.split_sentences(text)):
                w, e = v.say(sent, voice=str(voice), seed=a.seed + 1000 * i, log=lambda s: print(s, flush=True))
                print(f"  -> sentence {i + 1}: best CER={e:.3f}", flush=True)
                parts += [w, np.zeros(int(GAP * v.sr), dtype=np.float32)]
            w = tts.loudnorm(np.concatenate(parts[:-1]), v.sr, -16.0)
            mp3 = outdir / f"{nid}.{a.lang}.mp3"
            with tempfile.TemporaryDirectory() as td:
                import soundfile as sf
                wav = Path(td) / "x.wav"
                sf.write(wav, w, v.sr, subtype="PCM_16")
                subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(wav), "-ac", "1",
                                "-ar", "44100", "-codec:a", "libmp3lame", "-b:a", a.bitrate,
                                "-map_metadata", "-1", str(mp3)], check=True)
            print(f"  wrote {mp3.relative_to(ROOT)} ({mp3.stat().st_size // 1024} KB)", flush=True)

    # Listening check on the final MP3 files (what the browser will play).
    import librosa
    print("\nnode  CER    seconds  peak_dBFS  KB   transcript")
    worst = 0.0
    for nid, text in lines:
        mp3 = outdir / f"{nid}.{a.lang}.mp3"
        y, _ = librosa.load(mp3, sr=v.sr, mono=True)
        hyp = v.transcribe(y)
        e = tts.cer(tts.speakable(text), hyp)
        worst = max(worst, e)
        peak = 20 * np.log10(max(1e-9, float(np.max(np.abs(y)))))
        print(f"{nid:<5} {e:.3f}  {len(y) / v.sr:7.1f}  {peak:9.1f}  {mp3.stat().st_size // 1024:<4} {hyp}", flush=True)
    print(f"\nworst CER: {worst:.3f}")


if __name__ == "__main__":
    main()
