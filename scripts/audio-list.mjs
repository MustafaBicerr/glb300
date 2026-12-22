// Lists every caller line of every call with the file name its recording must have.
// Usage: npm run audio:list  [-- --lang tr|en]
import { readFileSync, readdirSync, existsSync } from 'node:fs';
const lang = process.argv.includes('--lang') ? process.argv[process.argv.indexOf('--lang') + 1] : 'tr';
const dir = new URL('../content/calls/', import.meta.url);
let missing = 0;
let total = 0;
for (const name of readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
  const call = JSON.parse(readFileSync(new URL(name, dir), 'utf8'));
  console.log(`== ${call.id}: ${call.title[lang] ?? call.title.tr}\n`);
  for (const [id, node] of Object.entries(call.nodes)) {
    if (node.speaker !== 'caller') continue;
    total++;
    const file = `public/audio/${call.id}/${id}.${lang}.mp3`;
    const ok = existsSync(new URL(`../${file}`, import.meta.url));
    if (!ok) missing++;
    console.log(`${ok ? 'OK     ' : 'MISSING'}  ${file}\n         ${node.text[lang]}\n`);
  }
}
console.log(missing ? `${missing} of ${total} recording(s) missing; the browser voice is used for those.` : `All ${total} recordings present.`);
