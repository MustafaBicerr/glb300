/**
 * Content checks. Run by `npm test` (and therefore by `npm run build`), so a
 * mistake in a content file stops the build with a readable message instead
 * of breaking the site for a volunteer.
 */
import { LANGS, isDecisionNode, type CallScenario, type SmsModule, type TestForm } from './types';

type Errors = string[];

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function checkLocalized(v: unknown, where: string, errors: Errors): void {
  if (!isObj(v)) {
    errors.push(`${where}: must be an object with ${LANGS.join(' and ')} texts`);
    return;
  }
  for (const lang of LANGS) {
    if (typeof v[lang] !== 'string' || (v[lang] as string).trim() === '') {
      errors.push(`${where}: missing "${lang}" text`);
    }
  }
}

function checkStatus(v: unknown, where: string, errors: Errors): void {
  if (v !== 'draft' && v !== 'reviewed') errors.push(`${where}: "status" must be "draft" or "reviewed"`);
}

/** Collect every string inside a value, for the privacy checks below. */
function strings(v: unknown, out: string[] = []): string[] {
  if (typeof v === 'string') out.push(v);
  else if (Array.isArray(v)) v.forEach((x) => strings(x, out));
  else if (isObj(v)) Object.values(v).forEach((x) => strings(x, out));
  return out;
}

const URL_LIKE = /\b(?:https?:\/\/|www\.)\S+|\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|net|org|tr|info|biz|co|io|gov|edu|app|link|xyz|online|site|shop)\b/gi;
// Ten or more digits in a row (ignoring spaces, dashes, brackets) looks like a dialable number.
const PHONE_LIKE = /\+?\d[\d\s()\-]{8,}\d/g;

/**
 * Privacy rules for scenario text: links must use the reserved `.example`
 * domain, and phone numbers must be masked with X so none can be dialled.
 */
export function checkNoRealContacts(value: unknown, where: string, errors: Errors): void {
  for (const s of strings(value)) {
    for (const m of s.match(URL_LIKE) ?? []) {
      errors.push(`${where}: "${m}" looks like a real web address — use a name ending in .example`);
    }
    for (const m of s.match(PHONE_LIKE) ?? []) {
      const digits = m.replace(/\D/g, '');
      if (digits.length >= 10) errors.push(`${where}: "${m.trim()}" looks like a real phone number — mask digits with X`);
    }
  }
}

export function validateSms(data: unknown): Errors {
  const errors: Errors = [];
  if (!isObj(data)) return ['sms.json: must be an object'];
  checkStatus(data.status, 'sms.json', errors);
  if (!Array.isArray(data.recap) || data.recap.length === 0) errors.push('sms.json: "recap" must be a non-empty list');
  else data.recap.forEach((r, i) => checkLocalized(r, `sms.json recap[${i}]`, errors));
  if (!Array.isArray(data.items) || data.items.length === 0) {
    errors.push('sms.json: "items" must be a non-empty list');
    return errors;
  }
  const ids = new Set<string>();
  data.items.forEach((item: unknown, i: number) => {
    const where = `sms.json items[${i}]`;
    if (!isObj(item)) {
      errors.push(`${where}: must be an object`);
      return;
    }
    const id = typeof item.id === 'string' ? item.id : '';
    if (!id) errors.push(`${where}: missing "id"`);
    if (ids.has(id)) errors.push(`${where}: duplicate id "${id}"`);
    ids.add(id);
    const w = `sms.json ${id || `items[${i}]`}`;
    checkStatus(item.status, w, errors);
    if (typeof item.isSuspicious !== 'boolean') errors.push(`${w}: "isSuspicious" must be true or false`);
    if (typeof item.type !== 'string' || !item.type) errors.push(`${w}: missing "type"`);
    for (const f of ['sender', 'text', 'feedbackCorrect', 'feedbackIncorrect', 'safeAction']) {
      checkLocalized(item[f], `${w} ${f}`, errors);
    }
    if (!Array.isArray(item.warningSigns)) errors.push(`${w}: "warningSigns" must be a list`);
    else {
      item.warningSigns.forEach((s, j) => checkLocalized(s, `${w} warningSigns[${j}]`, errors));
      if (item.isSuspicious === true && item.warningSigns.length === 0) {
        errors.push(`${w}: a suspicious message needs at least one warning sign`);
      }
      if (item.isSuspicious === false && item.warningSigns.length > 0) {
        errors.push(`${w}: a legitimate message should have an empty "warningSigns" list`);
      }
    }
    checkNoRealContacts(item, w, errors);
  });
  return errors;
}

export function validateCall(data: unknown, file = 'call.json'): Errors {
  const errors: Errors = [];
  if (!isObj(data)) return [`${file}: must be an object`];
  checkStatus(data.status, file, errors);
  if (typeof data.id !== 'string' || !/^[a-z0-9-]+$/.test(data.id)) errors.push(`${file}: "id" must be lower-case letters, digits and dashes`);
  for (const f of ['title', 'topic', 'persona']) checkLocalized(data[f], `${file} ${f}`, errors);
  checkLocalized(data.callerName, `${file} callerName`, errors);
  if (typeof data.callerNumber !== 'string') errors.push(`${file}: missing "callerNumber"`);
  if (!Array.isArray(data.recap) || data.recap.length === 0) errors.push(`${file}: "recap" must be a non-empty list`);
  else data.recap.forEach((r, i) => checkLocalized(r, `${file} recap[${i}]`, errors));
  if (!isObj(data.nodes)) {
    errors.push(`${file}: "nodes" must be an object`);
    return errors;
  }
  const nodes = data.nodes as Record<string, unknown>;
  if (typeof data.start !== 'string' || !(data.start in nodes)) errors.push(`${file}: "start" must name a node`);
  for (const [id, node] of Object.entries(nodes)) {
    const w = `${file} node "${id}"`;
    if (!isObj(node)) {
      errors.push(`${w}: must be an object`);
      continue;
    }
    if ('choices' in node) {
      if (node.speaker !== 'caller') errors.push(`${w}: "speaker" must be "caller"`);
      checkLocalized(node.text, `${w} text`, errors);
      if (!Array.isArray(node.choices) || node.choices.length < 2) {
        errors.push(`${w}: needs at least two choices`);
        continue;
      }
      if (!node.choices.some((c) => isObj(c) && c.safe === true)) errors.push(`${w}: needs at least one safe choice`);
      node.choices.forEach((c, j) => {
        const cw = `${w} choice ${j + 1}`;
        if (!isObj(c)) {
          errors.push(`${cw}: must be an object`);
          return;
        }
        checkLocalized(c.label, `${cw} label`, errors);
        checkLocalized(c.feedback, `${cw} feedback`, errors);
        if (typeof c.safe !== 'boolean') errors.push(`${cw}: "safe" must be true or false`);
        if (typeof c.next !== 'string' || !(c.next in nodes)) errors.push(`${cw}: "next" must name a node`);
      });
    } else if ('summary' in node) {
      checkLocalized(node.summary, `${w} summary`, errors);
    } else {
      errors.push(`${w}: must have "choices" (a decision point) or "summary" (an ending)`);
    }
  }
  checkNoRealContacts(data, `${file}`, errors);
  if (errors.length === 0 && hasCycle(data as unknown as CallScenario)) {
    errors.push(`${file}: the conversation loops back on itself; every path must reach an ending`);
  }
  return errors;
}

function hasCycle(s: CallScenario): boolean {
  const state = new Map<string, 1 | 2>();
  const visit = (id: string): boolean => {
    if (state.get(id) === 1) return true;
    if (state.get(id) === 2) return false;
    state.set(id, 1);
    const node = s.nodes[id];
    if (isDecisionNode(node) && node.choices.some((c) => visit(c.next))) return true;
    state.set(id, 2);
    return false;
  };
  return visit(s.start);
}

/** Number of decision points on the longest path from `from` to an ending. */
export function decisionsRemaining(s: CallScenario, from: string): number {
  const node = s.nodes[from];
  if (!node || !isDecisionNode(node)) return 0;
  return 1 + Math.max(...node.choices.map((c) => decisionsRemaining(s, c.next)));
}

/** Number of decision points on the shortest path from `from` to an ending. */
export function decisionsMinimum(s: CallScenario, from: string): number {
  const node = s.nodes[from];
  if (!node || !isDecisionNode(node)) return 0;
  return 1 + Math.min(...node.choices.map((c) => decisionsMinimum(s, c.next)));
}

export function validateTestForm(data: unknown, file: string): Errors {
  const errors: Errors = [];
  if (!isObj(data)) return [`${file}: must be an object`];
  if (typeof data.id !== 'string' || !data.id) errors.push(`${file}: missing "id"`);
  checkStatus(data.status, file, errors);
  checkLocalized(data.title, `${file} title`, errors);
  checkLocalized(data.description, `${file} description`, errors);
  if (!Array.isArray(data.questions) || data.questions.length === 0) {
    errors.push(`${file}: "questions" must be a non-empty list`);
    return errors;
  }
  const ids = new Set<string>();
  data.questions.forEach((q, i) => {
    const w = `${file} question ${i + 1}`;
    if (!isObj(q)) {
      errors.push(`${w}: must be an object`);
      return;
    }
    if (typeof q.id !== 'string' || !q.id) errors.push(`${w}: missing "id"`);
    else if (ids.has(q.id)) errors.push(`${w}: duplicate id "${q.id}"`);
    else ids.add(q.id);
    checkLocalized(q.text, `${w} text`, errors);
    if ('correct' in q || 'answer' in q) {
      errors.push(`${w}: do not put the answer key in the public content files`);
    }
    if (!Array.isArray(q.options) || q.options.length < 2) errors.push(`${w}: needs at least two options`);
    else
      q.options.forEach((o, j) => {
        if (!isObj(o) || typeof o.id !== 'string' || !o.id) errors.push(`${w} option ${j + 1}: missing "id"`);
        else checkLocalized(o.label, `${w} option ${j + 1} label`, errors);
      });
  });
  checkNoRealContacts(data, file, errors);
  return errors;
}

export function validateUi(ui: Record<string, Record<string, unknown>>): Errors {
  const errors: Errors = [];
  const [base, ...rest] = LANGS;
  const baseKeys = Object.keys(ui[base] ?? {});
  for (const lang of rest) {
    const keys = new Set(Object.keys(ui[lang] ?? {}));
    for (const k of baseKeys) if (!keys.has(k)) errors.push(`ui.${lang}.json: missing "${k}"`);
    for (const k of keys) if (!baseKeys.includes(k)) errors.push(`ui.${lang}.json: "${k}" is not in ui.${base}.json`);
  }
  for (const lang of LANGS) {
    for (const [k, v] of Object.entries(ui[lang] ?? {})) {
      if (typeof v !== 'string' || v.trim() === '') errors.push(`ui.${lang}.json: "${k}" must be a non-empty text`);
    }
  }
  return errors;
}

export type { SmsModule, CallScenario, TestForm };
