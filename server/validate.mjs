// Validation of what the website sends. Nothing is trusted: answers are checked
// against the content files and scored here, never in the browser.
import { score } from './keys.mjs';

const NAME = /^[\p{L}][\p{L}\p{M} '.\-]{0,59}$/u;
const OPTION = /^[a-z0-9]{1,8}$/;
const GENDERS = ['female', 'male', 'na'];
export const PARTICIPANT_ID = /^[A-Za-z0-9_-]{22}$/;
export const KINDS = ['test', 'sms', 'call', 'feedback'];
export const FEEDBACK_QUESTIONS = ['clarity', 'navigation', 'readability', 'audio'];
const FEEDBACK_VALUES = ['yes', 'partly', 'no'];
const MAX_COMMENT = 600;

/** Version of the consent text shown on the sign-up screen (content/ui.*.json, "start.consent"). */
export const CONSENT_VERSION = 'v1-2026-12-22';

/** Lower-case, no accents, single spaces: so "Şahin  Yılmaz" and "sahin yilmaz" match across visits. */
export function normalizeName(s) {
  return s
    .toLocaleLowerCase('tr-TR')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/ı/g, 'i')
    .replace(/[^\p{L}\p{N} ]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const int = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
const obj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/** @returns {{ok: true, value: object} | {ok: false, errors: string[]}} */
export function validateParticipant(body) {
  if (!obj(body)) return { ok: false, errors: ['body'] };
  const errors = [];
  const first = typeof body.firstName === 'string' ? body.firstName.trim().replace(/\s+/g, ' ') : '';
  const last = typeof body.lastName === 'string' ? body.lastName.trim().replace(/\s+/g, ' ') : '';
  if (!NAME.test(first)) errors.push('firstName');
  if (!NAME.test(last)) errors.push('lastName');
  if (!GENDERS.includes(body.gender)) errors.push('gender');
  if (!int(body.age, 18, 110)) errors.push('age');
  if (body.consent !== true) errors.push('consent');
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    value: { firstName: first, lastName: last, personKey: normalizeName(`${first} ${last}`), gender: body.gender, age: body.age, lang: body.lang === 'en' ? 'en' : 'tr' },
  };
}

function checkTest(form, answers, keys) {
  if (!obj(answers)) return null;
  const clean = {};
  for (const q of form.questions) {
    const v = answers[q.id];
    if (typeof v !== 'string' || !OPTION.test(v) || !q.options.some((o) => o.id === v)) return null;
    clean[q.id] = v;
  }
  const s = score(keys, form.id, clean);
  return { answers: clean, score: s?.score ?? null, total: s?.total ?? null };
}

/** answers = the index of the choice made at each decision point, in order, to the end of the call. */
function checkCall(scenario, answers) {
  if (!Array.isArray(answers) || answers.length === 0 || answers.length > 20) return null;
  const path = [];
  let id = scenario.start;
  for (const choice of answers) {
    const node = scenario.nodes[id];
    if (!node || !Array.isArray(node.choices) || !Number.isInteger(choice) || !node.choices[choice]) return null;
    path.push({ node: id, choice, safe: node.choices[choice].safe === true });
    id = node.choices[choice].next;
  }
  if (!scenario.nodes[id] || Array.isArray(scenario.nodes[id].choices)) return null; // not finished
  return { answers: path, score: path.filter((p) => p.safe).length, total: path.length };
}

/** answers = true ("suspicious") / false ("trustworthy") for each message, in order. */
function checkSms(sms, answers) {
  if (!sms || !Array.isArray(answers) || answers.length !== sms.items.length || !answers.every((a) => typeof a === 'boolean')) return null;
  return {
    answers: sms.items.map((item, i) => ({ id: item.id, suspicious: answers[i], correct: answers[i] === item.isSuspicious })),
    score: sms.items.filter((item, i) => answers[i] === item.isSuspicious).length,
    total: sms.items.length,
  };
}

function checkFeedback(answers) {
  if (!obj(answers)) return null;
  const clean = {};
  for (const q of FEEDBACK_QUESTIONS) {
    const v = answers[q];
    if (v === undefined || v === null || v === '') continue; // every question is optional
    if (!FEEDBACK_VALUES.includes(v)) return null;
    clean[q] = v;
  }
  if (answers.comment !== undefined && typeof answers.comment !== 'string') return null;
  const comment = (answers.comment ?? '')
    .replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, '')
    .trim()
    .slice(0, MAX_COMMENT);
  if (comment) clean.comment = comment;
  if (Object.keys(clean).length === 0) return null;
  return { answers: clean, score: null, total: null };
}

/**
 * @returns {{ok: true, value: {participantId: string, kind: string, activityId: string, answers: any, score: number|null, total: number|null}} | {ok: false, errors: string[]}}
 */
export function validateResult(body, content, keys) {
  if (!obj(body)) return { ok: false, errors: ['body'] };
  if (typeof body.participantId !== 'string' || !PARTICIPANT_ID.test(body.participantId)) return { ok: false, errors: ['participantId'] };
  if (!KINDS.includes(body.kind)) return { ok: false, errors: ['kind'] };
  const activityId = typeof body.activityId === 'string' ? body.activityId : '';
  let checked = null;
  if (body.kind === 'test') {
    const form = content.forms[activityId];
    if (!form) return { ok: false, errors: ['activityId'] };
    checked = checkTest(form, body.answers, keys);
  } else if (body.kind === 'call') {
    const scenario = content.calls[activityId];
    if (!scenario) return { ok: false, errors: ['activityId'] };
    checked = checkCall(scenario, body.answers);
  } else if (body.kind === 'sms') {
    if (activityId !== 'sms') return { ok: false, errors: ['activityId'] };
    checked = checkSms(content.sms, body.answers);
  } else {
    if (activityId !== 'feedback') return { ok: false, errors: ['activityId'] };
    checked = checkFeedback(body.answers);
  }
  if (!checked) return { ok: false, errors: ['answers'] };
  return { ok: true, value: { participantId: body.participantId, kind: body.kind, activityId, ...checked } };
}
