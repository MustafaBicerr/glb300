import { h } from '../dom';
import { icon } from '../icons';
import { getLang, t, tList } from '../i18n';
import { focusLater, refresh, renderPage } from '../layout';
import { go } from '../router';
import { signUp } from '../api';
import { state, type Gender } from '../state';
import type { RenderFocus } from '../main';

/*
 * Sign-up: first name, surname, gender, age and an explicit consent tick,
 * asked once at the start of the visit. The server returns an id that is
 * sent with every finished activity, so all answers belong to this person.
 */

interface Draft {
  firstName: string;
  lastName: string;
  gender: Gender | '';
  age: string;
  consent: boolean;
}

const draft: Draft = { firstName: '', lastName: '', gender: '', age: '', consent: false };
let errors: string[] = [];
let sending = false;
let failed = false;

const NAME = /^\p{L}[\p{L}\p{M} '.\-]{0,59}$/u;
const GENDERS: Gender[] = ['female', 'male', 'na'];

function check(d: Draft): string[] {
  const bad: string[] = [];
  if (!NAME.test(d.firstName.trim())) bad.push('firstName');
  if (!NAME.test(d.lastName.trim())) bad.push('lastName');
  if (!d.gender) bad.push('gender');
  if (!/^\d{1,3}$/.test(d.age.trim()) || Number(d.age) < 18 || Number(d.age) > 110) bad.push('age');
  if (!d.consent) bad.push('consent');
  return bad;
}

function errorLine(key: string): HTMLElement {
  return h('p', { class: 'field__error', id: `f-${key}-error` }, icon('warning', 24), h('span', null, t(`start.error.${key}`)));
}

function field(key: 'firstName' | 'lastName' | 'age', opts: { hint?: string; inputmode?: string; autocomplete?: string } = {}): HTMLElement {
  const id = `f-${key}`;
  const err = errors.includes(key);
  const describedBy = [opts.hint ? `${id}-hint` : '', err ? `${id}-error` : ''].filter(Boolean).join(' ');
  return h(
    'div',
    { class: `field${err ? ' field--error' : ''}` },
    h('label', { for: id, class: 'field__label' }, t(`start.${key}`)),
    opts.hint ? h('p', { class: 'field__hint', id: `${id}-hint` }, opts.hint) : null,
    err ? errorLine(key) : null,
    h('input', {
      id,
      name: key,
      type: 'text',
      class: 'field__input',
      value: draft[key],
      required: true,
      autocomplete: opts.autocomplete ?? 'off',
      autocapitalize: key === 'age' ? 'off' : 'words',
      spellcheck: 'false',
      inputmode: opts.inputmode,
      'aria-required': 'true',
      'aria-invalid': err ? 'true' : null,
      'aria-describedby': describedBy || null,
      oninput: (e: Event) => {
        draft[key] = (e.target as HTMLInputElement).value;
      },
    }),
  );
}

export function startScreen(focus: RenderFocus): void {
  if (state.participant) return go('/hub');
  const has = (k: string) => errors.includes(k);

  const gender = h(
    'fieldset',
    { class: `field field--group${has('gender') ? ' field--error' : ''}`, 'aria-describedby': has('gender') ? 'f-gender-error' : null },
    h('legend', { class: 'field__label' }, t('start.gender')),
    has('gender') ? errorLine('gender') : null,
    h(
      'div',
      { class: 'radio-row' },
      GENDERS.map((g) =>
        h(
          'label',
          { class: 'tick' },
          h('input', { type: 'radio', name: 'gender', value: g, id: `f-gender-${g}`, checked: draft.gender === g, onchange: () => (draft.gender = g) }),
          h('span', null, t(`start.gender.${g}`)),
        ),
      ),
    ),
  );

  const consent = h(
    'div',
    { class: `field field--consent${has('consent') ? ' field--error' : ''}` },
    has('consent') ? errorLine('consent') : null,
    h(
      'label',
      { class: 'tick' },
      h('input', {
        type: 'checkbox',
        id: 'f-consent',
        checked: draft.consent,
        'aria-required': 'true',
        'aria-describedby': has('consent') ? 'f-consent-error' : null,
        onchange: (e: Event) => (draft.consent = (e.target as HTMLInputElement).checked),
      }),
      h('span', null, t('start.consent')),
    ),
    h('details', { class: 'more' }, h('summary', null, t('start.consentMore')), h('ul', null, tList('start.consentDetails').map((s) => h('li', null, s)))),
  );

  const submit = async (ev: Event) => {
    ev.preventDefault();
    if (sending) return;
    errors = check(draft);
    failed = false;
    if (errors.length) return refresh({ focusId: 'error-summary' });
    sending = true;
    refresh({ focusId: 'f-submit' });
    const details = { firstName: draft.firstName.trim(), lastName: draft.lastName.trim(), gender: draft.gender as Gender, age: Number(draft.age) };
    const id = await signUp({ ...details, consent: true, lang: getLang() });
    sending = false;
    if (!id) {
      failed = true;
      return refresh({ focusId: 'start-failed' });
    }
    state.participant = { id, ...details };
    Object.assign(draft, { firstName: '', lastName: '', gender: '', age: '', consent: false });
    go('/hub');
  };

  renderPage(
    {
      title: t('start.title'),
      body: [
        h('p', { class: 'lead' }, t('start.lead')),
        errors.length
          ? h(
              'div',
              { class: 'error-summary', id: 'error-summary', tabindex: '-1', role: 'alert' },
              h('h2', null, icon('warning', 28), h('span', null, t('start.error.summary'))),
              h(
                'ul',
                null,
                errors.map((k) => {
                  const target = k === 'gender' ? 'f-gender-female' : `f-${k}`;
                  return h('li', null, h('a', { href: `#${target}`, onclick: (e: Event) => { e.preventDefault(); focusLater(document.getElementById(target)!); } }, t(`start.error.${k}`)));
                }),
              ),
            )
          : null,
        h(
          'form',
          { class: 'details-form', novalidate: true, onsubmit: submit },
          h('div', { class: 'field-pair' }, field('firstName'), field('lastName')),
          gender,
          field('age', { hint: t('start.ageHint'), inputmode: 'numeric' }),
          consent,
          failed ? h('p', { class: 'field__error', id: 'start-failed', tabindex: '-1', role: 'alert' }, icon('warning', 24), h('span', null, t('start.failed'))) : null,
          h(
            'div',
            { class: 'nav-row' },
            h('button', { type: 'button', class: 'btn btn--secondary', onclick: () => go('/') }, icon('arrowLeft', 28), h('span', null, t('nav.back'))),
            h('button', { type: 'submit', class: 'btn', id: 'f-submit', 'aria-disabled': sending ? 'true' : null }, h('span', null, sending ? t('start.sending') : t('start.submit')), icon('arrowRight', 28)),
          ),
        ),
      ],
    },
    focus,
  );
}
