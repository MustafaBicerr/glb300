/**
 * The caller's voice in the phone-call section.
 *
 * Preferred: a recorded file per line, `audio/<scenario id>/<node id>.<lang>.mp3`
 * (made once with a licensed voice, see docs/audio.md). If the file is not there,
 * the browser's own speech voice reads the same line. The written text is
 * always shown as well, so the sound is never the only way to get the content.
 * No sound starts by itself in a way the person cannot stop, and there is no timer.
 */
export type SpeakResult = 'file' | 'voice' | 'blocked' | 'none';

const LANG_TAG = { tr: 'tr-TR', en: 'en-US' } as const;
const FEMALE_HINT = /ceyda|emel|filiz|yelda|seda|female|kad[ıi]n|zira|aria|jenny|samantha|google/i;

let audioEl: HTMLAudioElement | null = null;
let current = 0;
let onEnd: () => void = () => {};

export function audioUrl(scenarioId: string, nodeId: string, lang: 'tr' | 'en'): string {
  return `audio/${scenarioId}/${nodeId}.${lang}.mp3`;
}

export function stopAudio(): void {
  current++;
  if (audioEl) {
    audioEl.pause();
    audioEl.removeAttribute('src');
    audioEl.load();
    audioEl = null;
  }
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
}

function pickVoice(tag: string): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith(tag.slice(0, 2).toLowerCase()));
  return voices.find((v) => FEMALE_HINT.test(v.name)) ?? voices[0];
}

/** Speak one line. `end` is called when the sound finishes or is stopped. */
export async function speak(url: string, text: string, lang: 'tr' | 'en', end: () => void): Promise<SpeakResult> {
  stopAudio();
  const mine = current;
  onEnd = end;
  const finish = () => {
    if (mine === current) onEnd();
  };

  const a = new Audio(url);
  a.preload = 'auto';
  a.addEventListener('ended', finish);
  audioEl = a;
  try {
    await a.play();
    return mine === current ? 'file' : 'none';
  } catch (e) {
    if (mine !== current) return 'none';
    audioEl = null;
    if ((e as DOMException)?.name === 'NotAllowedError') return 'blocked';
    // No recording available: use the browser's voice below.
  }

  if (!('speechSynthesis' in window)) return 'none';
  return new Promise<SpeakResult>((resolve) => {
    const u = new SpeechSynthesisUtterance(text);
    const tag = LANG_TAG[lang];
    u.lang = tag;
    u.rate = 0.9; // slightly slower than normal speech
    const v = pickVoice(tag);
    if (v) u.voice = v;
    let settled = false;
    const settle = (r: SpeakResult) => {
      if (!settled) {
        settled = true;
        resolve(r);
      }
    };
    u.onstart = () => settle('voice');
    u.onend = finish;
    u.onerror = (ev) => {
      settle(ev.error === 'not-allowed' ? 'blocked' : 'none');
      finish();
    };
    window.speechSynthesis.speak(u);
    setTimeout(() => settle('none'), 2500);
  });
}
