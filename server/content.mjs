// The public content files (content/), read by the server so it can check and
// score what the website sends. Nothing here is secret: the same files are
// bundled into the website.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const json = (path) => JSON.parse(readFileSync(path, 'utf8'));

function folder(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => json(join(dir, f)));
}

/**
 * @returns {{
 *   forms: Record<string, {id: string, title: {tr: string}, questions: {id: string, options: {id: string}[]}[]}>,
 *   calls: Record<string, {id: string, start: string, nodes: Record<string, any>}>,
 *   sms: {items: {id: string, isSuspicious: boolean}[]} | null,
 * }}
 */
export function loadContent(dir) {
  const forms = Object.fromEntries(folder(join(dir, 'tests')).map((f) => [f.id, f]));
  const calls = Object.fromEntries(folder(join(dir, 'calls')).map((c) => [c.id, c]));
  const smsPath = join(dir, 'sms.json');
  const sms = existsSync(smsPath) ? json(smsPath) : null;
  return { forms, calls, sms };
}
