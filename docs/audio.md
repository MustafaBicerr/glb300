# Caller voice ("Ceyda")

Each caller line in the phone-call module can be played as a recording. The text always stays on screen.

- Files: `public/audio/call-01/<node>.<lang>.mp3`, for example `n1.tr.mp3`. Run `npm run audio:list` to see every line with its exact file name.
- If a file is missing, the page falls back to the browser's own Turkish voice (if the device has one) and otherwise shows the text only. Nothing breaks.
- The voice must be **licence-clean**: a voice whose licence allows use in a public educational site, with proof kept. Do not use a voice from an app whose terms forbid reuse, a cloned real person, or a non-commercial model if the site could be seen as commercial. Write the source and licence in `docs/decisions.md` when the files are added.
- Rules for the recordings: calm, clear, normal speed, no background noise, 64-96 kbps mono MP3, under ~300 KB each. The voice plays the fictional caller; it must not imitate a real bank or a real person.
- After adding files: `npm run build` (or rebuild the Docker image) and redeploy.
