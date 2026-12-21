// The answer key lives only on the server. The website never receives it.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));

/** @returns {{kind: 'configured'|'example', path: string, forms: Record<string, {phase: 'pre'|'post', answers: Record<string,string>}>}} */
export function loadKeys(config) {
  const candidates = [config.keysFile, join(config.dataDir, 'answer-keys.json')].filter(Boolean);
  for (const path of candidates) {
    if (existsSync(path)) return { kind: 'configured', path, forms: parse(readFileSync(path, 'utf8'), path) };
  }
  const path = join(here, 'answer-keys.example.json');
  return { kind: 'example', path, forms: parse(readFileSync(path, 'utf8'), path) };
}

export function parse(text, label = 'answer key') {
  const data = JSON.parse(text);
  const forms = data.forms;
  if (!forms || typeof forms !== 'object') throw new Error(`${label}: "forms" is missing`);
  for (const [id, f] of Object.entries(forms)) {
    if (f.phase !== 'pre' && f.phase !== 'post') throw new Error(`${label}: ${id}.phase must be "pre" or "post"`);
    if (!f.answers || typeof f.answers !== 'object' || Object.keys(f.answers).length === 0) throw new Error(`${label}: ${id}.answers is empty`);
  }
  return forms;
}

/** Score one submission. Unknown or missing answers count as wrong. */
export function score(keys, formId, answers) {
  const form = keys.forms[formId];
  if (!form) return null;
  const ids = Object.keys(form.answers);
  const right = ids.filter((q) => answers[q] === form.answers[q]).length;
  return { score: right, total: ids.length };
}
