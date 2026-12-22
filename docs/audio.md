# Caller voices

Each caller line in the phone-call module is played as a recording. The text always stays on screen.

## Source and licence

- **Engine:** [VoxCPM2](https://github.com/OpenBMB/VoxCPM) by OpenBMB, **Apache-2.0 for both code and model weights**. Pinned code revision `300e4260b509066151d623dc9c0aa922cf82232b`; model `openbmb/VoxCPM2` from Hugging Face.
- **Voices:** two designed voices, **neither is a real person**. Both were made with VoxCPM2's voice-design feature from a written description; a short reference clip of the designed voice plus its transcript then keeps the same timbre for every line.
  - "kadın-a" (called "Ceyda" in the team; approved by the user): calls `call-01` (bank, "Selin"), `call-03` (hospital, "hemşire Derya") and `call-05` (phone line, "Burcu").
  - "erkek-a" (2026-12-22): calls `call-02` (fake police, "Komiser Murat") and `call-04` (prize, "Mehmet"). Made from the description `(A middle-aged man, deep and calm voice, speaking clearly)` with seed 11 (VoxCPM2 pinned revision below), reference sentence "Merhaba, iyi günler. Size kısa bir bilgi vermek için arıyorum. Lütfen beni dikkatle dinleyin, birkaç dakikanızı alacağım." Whisper CER of the reference 0.000, median pitch 110 Hz (male range). The same description and seed give the same reference again.
- **Where the reference and the tool live:** the user's private repository (voice tool `tools/promo/tts.py`, `voices/kadin-a.wav` + `kadin-a.txt`). They are **not** copied into this public repository; only the generated MP3s are.
- **Check:** [faster-whisper](https://github.com/SYSTRAN/faster-whisper) `medium` (MIT) listens to every sentence and to every finished file.
- The recordings play a fictional caller from the fictional "Örnek Bank". They do not imitate a real bank or a real person.

## Files

- `public/audio/<call id>/<node>.tr.mp3` for every caller node in `content/calls/<call id>.json` (five calls, `n1`…`n5` each, 25 files). `npm run audio:list` shows every line with its exact file name and whether the file exists.
- Format: mono, 44.1 kHz, 80 kbps MP3, loudness normalised to −16 LUFS, 0.35 s pause between sentences.
- **English:** no recordings. In English the page uses the browser's own English voice if the device has one, otherwise text only. The text is always visible.
- If a file is missing, the page falls back to the browser's Turkish voice, otherwise text only. Nothing breaks.

## Measured result

For all 25 files see "All calls" below. call-01 (2026-12-21):

| Node | Seconds | Size | Peak | Whisper CER vs text |
|---|---|---|---|---|
| n1 | 8.9 | 87 KB | −1.2 dBFS | 0.000 |
| n2 | 9.1 | 89 KB | −1.9 dBFS | 0.000 |
| n3 | 8.7 | 85 KB | −0.7 dBFS | 0.000 |
| n4 | 8.4 | 82 KB | −1.1 dBFS | 0.009 (Whisper wrote "hattanda" for "hattan da") |
| n5 | 5.0 | 49 KB | −2.1 dBFS | 0.000 |

CER = character error rate of the Whisper transcript of the final MP3 against the text in `content/calls/call-01.json` (target ≤ 0.02). These numbers say the words are all there and nothing was invented or cut; they do **not** say the voice sounds natural or calm. A person must listen to the five files and approve them.

## All calls

Measured 2026-12-22 on the final MP3s. call-01 is in the table above (female voice, Selin). Target: Whisper CER ≤ 0.02 for each file.

| Call | Voice | Node | Seconds | Size | Peak | CER |
|---|---|---|---|---|---|---|
| call-02 | male (Komiser Murat) | n1 | 7.8 | 76 KB | −0.2 dBFS | 0.000 |
| call-02 | male (Komiser Murat) | n2 | 7.3 | 72 KB | −0.4 dBFS | 0.000 |
| call-02 | male (Komiser Murat) | n3 | 5.7 | 56 KB | −0.4 dBFS | 0.000 |
| call-02 | male (Komiser Murat) | n4 | 6.2 | 61 KB | −0.5 dBFS | 0.000 |
| call-02 | male (Komiser Murat) | n5 | 4.5 | 44 KB | 0.1 dBFS | 0.000 |
| call-03 | female (Derya) | n1 | 8.3 | 82 KB | −1.1 dBFS | 0.000 |
| call-03 | female (Derya) | n2 | 6.1 | 60 KB | −1.1 dBFS | 0.000 |
| call-03 | female (Derya) | n3 | 6.3 | 62 KB | −0.9 dBFS | 0.000 |
| call-03 | female (Derya) | n4 | 5.3 | 52 KB | 0.0 dBFS | 0.000 |
| call-03 | female (Derya) | n5 | 4.5 | 44 KB | −1.5 dBFS | 0.000 |
| call-04 | male (Mehmet) | n1 | 7.2 | 70 KB | −0.5 dBFS | 0.000 |
| call-04 | male (Mehmet) | n2 | 5.8 | 57 KB | −0.5 dBFS | 0.000 |
| call-04 | male (Mehmet) | n3 | 4.6 | 45 KB | −1.6 dBFS | 0.000 |
| call-04 | male (Mehmet) | n4 | 4.9 | 48 KB | −0.5 dBFS | 0.000 |
| call-04 | male (Mehmet) | n5 | 4.6 | 45 KB | −0.3 dBFS | 0.000 |
| call-05 | female (Burcu) | n1 | 7.7 | 76 KB | −0.5 dBFS | 0.000 |
| call-05 | female (Burcu) | n2 | 4.6 | 45 KB | −1.4 dBFS | 0.000 |
| call-05 | female (Burcu) | n3 | 5.5 | 54 KB | −0.6 dBFS | 0.000 |
| call-05 | female (Burcu) | n4 | 6.7 | 66 KB | −0.6 dBFS | 0.000 |
| call-05 | female (Burcu) | n5 | 5.9 | 58 KB | −0.6 dBFS | 0.000 |

Worst CER over all 25 files: 0.009 (call-01 n4, a Whisper spelling only). call-03 n2 first came out at 0.031 ("Ödeme" was slurred in four tries); the line was reworded to "Para gelmezse…" with the same meaning and recorded again (0.000).

The male voice is a designed voice (VoxCPM2 voice design, description "A middle-aged man, deep and calm voice, speaking clearly", seed 11; median pitch about 110 Hz), so it is not a copy of a real person. The reference clip is not in the repo; the description and seed reproduce it.

## Making or remaking the recordings

Text changes in `content/calls/*.json` need new recordings of the changed lines.

```bash
# once: install the voice tool from the private repo (about 7 GB, CPU is enough)
bash /path/to/tools/promo/setup.sh            # if a newer torch breaks it: pip install torch==2.9.1 torchaudio==2.9.1 torchcodec==0.8.1 --index-url https://download.pytorch.org/whl/cpu
. ~/promo-stack/.venv-vox/bin/activate
# make all caller lines (or --nodes n2,n4), then the report prints CER, seconds and peak per file
python scripts/make-call-audio.py --tts-dir /path/to/tools/promo --voice /path/to/voices/kadin-a.wav --scenario call-03
python scripts/make-call-audio.py --tts-dir /path/to/tools/promo --voice /path/to/voices/erkek-a.wav --scenario call-02
npm run audio:list
```

On a shared server run it at low priority (`nice -n 15 … --threads 2`); one line takes about 1–2 minutes on 4 CPU cores. The 2026-12-21 files were made in the build environment, not on the live server, so the live sites were not slowed down.

After adding files: commit them, then `deploy/update.sh` on the server.

## Rules for the recordings

Calm, clear, normal speed, no background noise, mono MP3 under ~300 KB each. The caller may sound persuasive and a little hurried, never threatening or frightening.
