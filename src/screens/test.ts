import { h } from '../dom';
import { icon } from '../icons';
import { getLang, loc, t } from '../i18n';
import { backButton, button, focusLater, nextButton, refresh, renderPage } from '../layout';
import { currentRoute, go, redirect, type Route } from '../router';
import { testForms } from '../content';
import { moduleSummary } from '../progress';
import { submitResult, type Gender } from '../api';
import { resetTest, state } from '../state';
import type { TestForm } from '../types';
import type { RenderFocus } from '../main';

/*
 * Embedded pre/post-test. Each form starts with the person's details
 * (first name, surname, gender, age) and an explicit consent tick. When the
 * last question is answered, the answers are sent once to the study's own
 * server (src/api.ts). The product never shows a score to the participant;
 * scoring happens only on the server, with the answer key that never reaches
 * the browser (see server/keys.mjs).
 */

function answersFor(form: TestForm): (string | undefined)[] {
  return (state.testAnswers[form.id] ??= []);
}

function letter(optionId: string): string {
  return optionId.toUpperCase();
}

function chooseScreen(focus: RenderFocus): void {
  renderPage(
    {
      title: t('test.title'),
      body: [
        h('p', { class: 'lead' }, t('test.intro.1')),
        h('p', null, t('test.intro.2')),
        h('div', { class: 'note' }, h('p', null, t('test.privacy'))),
        h(
          'ul',
          { class: 'choice-list', 'aria-label': t('test.chooseForm') },
          testForms.map((f) =>
            h('li', null, button(loc(f.title), () => go(`/test/${f.id}/info`), { iconName: 'clipboard', attrs: { 'data-form': f.id } })),
          ),
        ),
      ],
      nav: [backButton(() => go('/modules'))],
    },
    focus,
  );
}


/* ---------- Details form ---------- */

interface Draft {
  firstName: string;
  lastName: string;
  gender: Gender | '';
  age: string;
  consent: boolean;
}

const drafts: Record<string, Draft> = {};
const draftErrors: Record<string, string[]> = {};

const NAME = /^\p{L}[\p{L}\p{M} '.\-]{0,59}$/u;
const GENDERS: Gender[] = ['female', 'male', 'na'];

function draftFor(formId: string): Draft {
  const saved = state.participants[formId];
  return (drafts[formId] ??= {
    firstName: saved?.firstName ?? '',
    lastName: saved?.lastName ?? '',
    gender: saved?.gender ?? '',
    age: saved ? String(saved.age) : '',
    consent: false,
  });
}

function checkDraft(d: Draft): string[] {
  const bad: string[] = [];
  if (!NAME.test(d.firstName.trim())) bad.push('firstName');
  if (!NAME.test(d.lastName.trim())) bad.push('lastName');
  if (!d.gender) bad.push('gender');
  if (!/^\d{1,3}$/.test(d.age.trim()) || Number(d.age) < 18 || Number(d.age) > 110) bad.push('age');
  if (!d.consent) bad.push('consent');
  return bad;
}

function field(
  id: string,
  label: string,
  value: string,
  onInput: (v: string) => void,
  err: boolean,
  opts: { hint?: string; inputmode?: string; autocomplete?: string } = {},
): HTMLElement {
  const describedBy = [opts.hint ? `${id}-hint` : '', err ? `${id}-error` : ''].filter(Boolean).join(' ');
  return h(
    'div',
    { class: `field${err ? ' field--error' : ''}` },
    h('label', { for: id, class: 'field__label' }, label),
    opts.hint ? h('p', { class: 'field__hint', id: `${id}-hint` }, opts.hint) : null,
    err ? h('p', { class: 'field__error', id: `${id}-error` }, icon('warning', 24), h('span', null, t(`test.error.${id.replace('f-', '')}`))) : null,
    h('input', {
      id,
      name: id,
      type: 'text',
      class: 'field__input',
      value,
      required: true,
      autocomplete: opts.autocomplete ?? 'off',
      autocapitalize: 'words',
      spellcheck: 'false',
      inputmode: opts.inputmode,
      'aria-required': 'true',
      'aria-invalid': err ? 'true' : null,
      'aria-describedby': describedBy || null,
      oninput: (e: Event) => onInput((e.target as HTMLInputElement).value),
    }),
  );
}

function infoScreen(form: TestForm, focus: RenderFocus): void {
  const d = draftFor(form.id);
  const errors = draftErrors[form.id] ?? [];
  const has = (k: string) => errors.includes(k);

  const genderGroup = h(
    'fieldset',
    { class: `field field--group${has('gender') ? ' field--error' : ''}`, 'aria-describedby': has('gender') ? 'f-gender-error' : null },
    h('legend', { class: 'field__label' }, t('test.info.gender')),
    has('gender') ? h('p', { class: 'field__error', id: 'f-gender-error' }, icon('warning', 24), h('span', null, t('test.error.gender'))) : null,
    h(
      'div',
      { class: 'radio-row' },
      GENDERS.map((g) =>
        h(
          'label',
          { class: 'tick' },
          h('input', {
            type: 'radio',
            name: 'gender',
            value: g,
            id: `f-gender-${g}`,
            checked: d.gender === g,
            onchange: () => {
              d.gender = g;
            },
          }),
          h('span', null, t(`test.info.gender.${g}`)),
        ),
      ),
    ),
  );

  const consent = h(
    'div',
    { class: `field${has('consent') ? ' field--error' : ''}` },
    has('consent') ? h('p', { class: 'field__error', id: 'f-consent-error' }, icon('warning', 24), h('span', null, t('test.error.consent'))) : null,
    h(
      'label',
      { class: 'tick' },
      h('input', {
        type: 'checkbox',
        id: 'f-consent',
        checked: d.consent,
        required: true,
        'aria-required': 'true',
        'aria-describedby': has('consent') ? 'f-consent-error' : null,
        onchange: (e: Event) => {
          d.consent = (e.target as HTMLInputElement).checked;
        },
      }),
      h('span', null, t('test.info.consent')),
    ),
  );

  const submit = (ev: Event) => {
    ev.preventDefault();
    const bad = checkDraft(d);
    draftErrors[form.id] = bad;
    if (bad.length) {
      refresh({ focusId: 'error-summary' });
      return;
    }
    state.participants[form.id] = { firstName: d.firstName.trim(), lastName: d.lastName.trim(), gender: d.gender as Gender, age: Number(d.age) };
    go(`/test/${form.id}/1`);
  };

  renderPage(
    {
      title: t('test.info.title'),
      body: [
        h('p', { class: 'lead' }, t('test.info.intro')),
        h('section', { class: 'note', 'aria-labelledby': 'why-title' }, h('h2', { id: 'why-title' }, t('test.info.whyTitle')), h('p', null, t('test.info.why'))),
        errors.length
          ? h(
              'div',
              { class: 'error-summary', id: 'error-summary', tabindex: '-1', role: 'alert' },
              h('h2', null, icon('warning', 28), h('span', null, t('test.error.summary'))),
              h('ul', null, errors.map((k) => h('li', null, h('a', { href: `#f-${k === 'gender' ? 'gender-female' : k}`, onclick: (e: Event) => { e.preventDefault(); focusLater(document.getElementById(`f-${k === 'gender' ? 'gender-female' : k}`)!); } }, t(`test.error.${k}`))))),
            )
          : null,
        h(
          'form',
          { class: 'details-form', novalidate: true, onsubmit: submit },
          field('f-firstName', t('test.info.firstName'), d.firstName, (v) => (d.firstName = v), has('firstName'), { autocomplete: 'off' }),
          field('f-lastName', t('test.info.lastName'), d.lastName, (v) => (d.lastName = v), has('lastName'), { autocomplete: 'off' }),
          genderGroup,
          field('f-age', t('test.info.age'), d.age, (v) => (d.age = v), has('age'), { hint: t('test.info.ageHint'), inputmode: 'numeric' }),
          consent,
          h('div', { class: 'nav-row' }, backButton(() => go('/test'), t('nav.back')), h('button', { type: 'submit', class: 'btn' }, h('span', null, t('test.info.start')), icon('arrowRight', 28))),
        ),
      ],
    },
    focus,
  );
}

function questionScreen(form: TestForm, index: number, focus: RenderFocus): void {
  const q = form.questions[index];
  const answers = answersFor(form);
  const selected = answers[index];
  const total = form.questions.length;
  const isLast = index === total - 1;

  renderPage(
    {
      title: loc(q.text),
      progress: { current: index + 1, total, label: t('test.progress', { n: index + 1, total }) },
      body: [
        h('p', null, t('test.instruction')),
        h(
          'ul',
          { class: 'choice-list', 'aria-labelledby': 'page-title' },
          q.options.map((o) =>
            h(
              'li',
              null,
              h(
                'button',
                {
                  type: 'button',
                  class: `btn btn--secondary option${selected === o.id ? ' option--selected' : ''}`,
                  'aria-pressed': selected === o.id ? 'true' : 'false',
                  'data-option': o.id,
                  onclick: () => {
                    answers[index] = o.id;
                    refresh({ focusId: `opt-${o.id}` });
                  },
                  id: `opt-${o.id}`,
                },
                h('span', { class: 'option__letter', 'aria-hidden': 'true' }, letter(o.id)),
                h('span', { class: 'option__label' }, loc(o.label)),
                selected === o.id ? h('span', { class: 'option__check' }, icon('check', 28), h('span', { class: 'visually-hidden' }, t('test.selected'))) : null,
              ),
            ),
          ),
        ),
      ],
      nav: [
        backButton(() => go(index === 0 ? `/test/${form.id}/info` : `/test/${form.id}/${index}`)),
        selected !== undefined
          ? nextButton(() => go(isLast ? `/test/${form.id}/done` : `/test/${form.id}/${index + 2}`), isLast ? t('test.finish') : t('nav.next'))
          : null,
      ],
    },
    focus,
  );
}

function startSave(form: TestForm): void {
  const person = state.participants[form.id];
  if (!person || state.saveStatus[form.id]) return;
  state.saveStatus[form.id] = 'sending';
  const answers = answersFor(form);
  const payload = {
    ...person,
    formId: form.id,
    consent: true as const,
    answers: Object.fromEntries(form.questions.map((q, i) => [q.id, answers[i] ?? ''])),
    modules: moduleSummary(),
    lang: getLang(),
  };
  void submitResult(payload).then((ok) => {
    state.saveStatus[form.id] = ok ? 'saved' : 'failed';
    const route = currentRoute();
    if (route.path[0] === 'test' && route.path[1] === form.id && route.path[2] === 'done') refresh();
  });
}

function doneScreen(form: TestForm, focus: RenderFocus): void {
  startSave(form);
  const status = state.saveStatus[form.id] ?? 'sending';
  renderPage(
    {
      title: t('test.done.title'),
      body: [
        h(
          'section',
          { class: `card save save--${status}`, 'aria-labelledby': 'save-title' },
          h('h2', { id: 'save-title' }, icon(status === 'saved' ? 'check' : status === 'failed' ? 'warning' : 'info', 32), h('span', null, loc(form.title))),
          h('p', { role: 'status', 'aria-live': 'polite' }, status === 'saved' ? t('test.done.saved') : status === 'failed' ? t('test.done.failed') : t('test.done.saving')),
        ),
        status === 'saved' ? h('p', { class: 'lead' }, t('test.done.text')) : null,
      ],
      nav: [
        status === 'failed'
          ? button(
              t('test.done.retry'),
              () => {
                delete state.saveStatus[form.id];
                refresh();
              },
              { iconName: 'arrowRight', iconAfter: true },
            )
          : null,
        status === 'saved'
          ? button(
              t('test.done.home'),
              () => {
                resetTest(form.id);
                delete drafts[form.id];
                delete draftErrors[form.id];
                go('/');
              },
              { iconName: 'home' },
            )
          : null,
        status === 'failed' ? backButton(() => go(`/test/${form.id}/${form.questions.length}`)) : null,
      ],
    },
    focus,
  );
}

export function testScreen(route: Route, focus: RenderFocus): void {
  const [, formId, step] = route.path;
  if (!formId) return chooseScreen(focus);
  const form = testForms.find((f) => f.id === formId);
  if (!form) return redirect('/test');
  if (step === 'info') return infoScreen(form, focus);
  // Questions and the end screen need the person's details first.
  if (!state.participants[form.id]) return redirect(`/test/${form.id}/info`);
  const answers = answersFor(form);
  const firstMissing = form.questions.findIndex((_, i) => answers[i] === undefined);
  if (step === 'done') {
    return firstMissing >= 0 ? redirect(`/test/${form.id}/${firstMissing + 1}`) : doneScreen(form, focus);
  }
  const n = Number(step) - 1;
  if (!Number.isInteger(n) || n < 0 || n >= form.questions.length) return redirect(`/test/${form.id}/1`);
  if (firstMissing >= 0 && n > firstMissing) return redirect(`/test/${form.id}/${firstMissing + 1}`);
  questionScreen(form, n, focus);
}
