// The answer key lives only on the server, in data/answer-keys.json (or the
// file named by ANSWER_KEYS_FILE). It is never in git (the repository is
// public) and the website never receives it. Without it, tests are stored but
// not scored, and the panel says the key is missing.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/** @returns {{kind: 'configured'|'missing', path: string, forms: Record<string, {answers: Record<string,string>}>}} */
export function loadKeys(config) {
  const candidates = [config.keysFile, join(config.dataDir, 'answer-keys.json')].filter(Boolean);
  for (const path of candidates) {
    if (existsSync(path)) return { kind: 'configured', path, forms: parse(readFileSync(path, 'utf8'), path) };
  }
  return { kind: 'missing', path: candidates[candidates.length - 1], forms: {} };
}

export function parse(text, label = 'answer key') {
  const data = JSON.parse(text);
  const forms = data.forms;
  if (!forms || typeof forms !== 'object') throw new Error(`${label}: "forms" is missing`);
  for (const [id, f] of Object.entries(forms)) {
    if (!f.answers || typeof f.answers !== 'object' || Object.keys(f.answers).length === 0) throw new Error(`${label}: ${id}.answers is empty`);
  }
  return forms;
}

/** Score one test. Unknown or missing answers count as wrong. */
export function score(keys, formId, answers) {
  const form = keys.forms[formId];
  if (!form) return null;
  const ids = Object.keys(form.answers);
  const correct = Object.fromEntries(ids.map((q) => [q, answers[q] === form.answers[q]]));
  return { score: ids.filter((q) => correct[q]).length, total: ids.length, correct };
}
