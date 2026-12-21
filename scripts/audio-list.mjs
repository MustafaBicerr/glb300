// Lists every caller line with the file name its recording must have.
// Usage: npm run audio:list  [-- --lang tr|en]
import { readFileSync, existsSync } from 'node:fs';
const lang = process.argv.includes('--lang') ? process.argv[process.argv.indexOf('--lang') + 1] : 'tr';
const call = JSON.parse(readFileSync(new URL('../content/call.json', import.meta.url), 'utf8'));
let missing = 0;
for (const [id, node] of Object.entries(call.nodes)) {
  if (node.speaker !== 'caller') continue;
  const file = `public/audio/${call.id}/${id}.${lang}.mp3`;
  const ok = existsSync(new URL(`../${file}`, import.meta.url));
  if (!ok) missing++;
  console.log(`${ok ? 'OK     ' : 'MISSING'}  ${file}\n         ${node.text[lang]}\n`);
}
console.log(missing ? `${missing} recording(s) missing; the browser voice is used for those.` : 'All recordings present.');
