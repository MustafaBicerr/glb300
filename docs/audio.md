# Caller voice ("Ceyda")

Each caller line in the phone-call module is played as a recording. The text always stays on screen.

## Source and licence

- **Engine:** [VoxCPM2](https://github.com/OpenBMB/VoxCPM) by OpenBMB, **Apache-2.0 for both code and model weights**. Pinned code revision `300e4260b509066151d623dc9c0aa922cf82232b`; model `openbmb/VoxCPM2` from Hugging Face.
- **Voice:** "kadın-a" (called "Ceyda" in the team). It is **not a real person**: it was made with VoxCPM2's voice-design feature from a written description. A 9 s reference clip of that designed voice plus its transcript is used to keep the same timbre for every line. The user approved this voice.
- **Where the reference and the tool live:** the user's private repository (voice tool `tools/promo/tts.py`, `voices/kadin-a.wav` + `kadin-a.txt`). They are **not** copied into this public repository; only the generated MP3s are.
- **Check:** [faster-whisper](https://github.com/SYSTRAN/faster-whisper) `medium` (MIT) listens to every sentence and to every finished file.
- The recordings play a fictional caller from the fictional "Örnek Bank". They do not imitate a real bank or a real person.

## Files

- `public/audio/call-01/<node>.tr.mp3` for every caller node in `content/call.json` (now `n1`…`n5`). `npm run audio:list` shows every line with its exact file name and whether the file exists.
- Format: mono, 44.1 kHz, 80 kbps MP3, loudness normalised to −16 LUFS, 0.35 s pause between sentences.
- **English:** no recordings. In English the page uses the browser's own English voice if the device has one, otherwise text only. The text is always visible.
- If a file is missing, the page falls back to the browser's Turkish voice, otherwise text only. Nothing breaks.

## Measured result (2026-12-21)

| Node | Seconds | Size | Peak | Whisper CER vs text |
|---|---|---|---|---|
| n1 | 8.9 | 87 KB | −1.2 dBFS | 0.000 |
| n2 | 9.1 | 89 KB | −1.9 dBFS | 0.000 |
| n3 | 8.7 | 85 KB | −0.7 dBFS | 0.000 |
| n4 | 8.4 | 82 KB | −1.1 dBFS | 0.009 (Whisper wrote "hattanda" for "hattan da") |
| n5 | 5.0 | 49 KB | −2.1 dBFS | 0.000 |

CER = character error rate of the Whisper transcript of the final MP3 against the text in `content/call.json` (target ≤ 0.02). These numbers say the words are all there and nothing was invented or cut; they do **not** say the voice sounds natural or calm. A person must listen to the five files and approve them.

## Making or remaking the recordings

Text changes in `content/call.json` need new recordings.

```bash
# once: install the voice tool from the private repo (about 7 GB, CPU is enough)
bash /path/to/tools/promo/setup.sh            # if a newer torch breaks it: pip install torch==2.9.1 torchaudio==2.9.1 torchcodec==0.8.1 --index-url https://download.pytorch.org/whl/cpu
. ~/promo-stack/.venv-vox/bin/activate
# make all caller lines (or --nodes n2,n4), then the report prints CER, seconds and peak per file
python scripts/make-call-audio.py --tts-dir /path/to/tools/promo --voice /path/to/voices/kadin-a.wav
npm run audio:list
```

On a shared server run it at low priority (`nice -n 15 … --threads 2`); one line takes about 1–2 minutes on 4 CPU cores. The 2026-12-21 files were made in the build environment, not on the live server, so the live sites were not slowed down.

After adding files: commit them, then `deploy/update.sh` on the server.

## Rules for the recordings

Calm, clear, normal speed, no background noise, mono MP3 under ~300 KB each. The caller may sound persuasive and a little hurried, never threatening or frightening.
