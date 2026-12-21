// Validation of what the website sends. Nothing is trusted.
const NAME = /^[\p{L}][\p{L}\p{M} '.\-]{0,59}$/u;
const OPTION = /^[a-z0-9]{1,8}$/;
const GENDERS = ['female', 'male', 'na'];

export const CONSENT_VERSION = 'draft-1';

/** Lower-case, no accents, single spaces: so "Şahin  Yılmaz" and "sahin yilmaz" match across pre- and post-test. */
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

/** @returns {{ok: true, value: object} | {ok: false, errors: string[]}} */
export function validateSubmission(body, keys) {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { ok: false, errors: ['body'] };

  const first = typeof body.firstName === 'string' ? body.firstName.trim().replace(/\s+/g, ' ') : '';
  const last = typeof body.lastName === 'string' ? body.lastName.trim().replace(/\s+/g, ' ') : '';
  if (!NAME.test(first)) errors.push('firstName');
  if (!NAME.test(last)) errors.push('lastName');
  if (!GENDERS.includes(body.gender)) errors.push('gender');
  if (!int(body.age, 18, 110)) errors.push('age');
  if (body.consent !== true) errors.push('consent');

  const form = typeof body.formId === 'string' ? keys.forms[body.formId] : undefined;
  if (!form) errors.push('formId');

  const answers = {};
  if (form) {
    const given = body.answers && typeof body.answers === 'object' && !Array.isArray(body.answers) ? body.answers : {};
    for (const q of Object.keys(form.answers)) {
      const v = given[q];
      if (typeof v !== 'string' || !OPTION.test(v)) errors.push(`answers.${q}`);
      else answers[q] = v;
    }
  }

  let modules = null;
  if (body.modules !== undefined && body.modules !== null) {
    const m = body.modules;
    const ok = m && typeof m === 'object' && int(m.smsCorrect, 0, 50) && int(m.smsTotal, 0, 50) && int(m.callSafe, 0, 50) && int(m.callTotal, 0, 50) && m.smsCorrect <= m.smsTotal && m.callSafe <= m.callTotal;
    if (!ok) errors.push('modules');
    else modules = { smsCorrect: m.smsCorrect, smsTotal: m.smsTotal, callSafe: m.callSafe, callTotal: m.callTotal };
  }

  const lang = body.lang === 'en' ? 'en' : 'tr';
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    value: { formId: body.formId, firstName: first, lastName: last, personKey: normalizeName(`${first} ${last}`), gender: body.gender, age: body.age, answers, modules, lang },
  };
}
