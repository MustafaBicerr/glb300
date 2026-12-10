import { h } from '../dom';
import { icon } from '../icons';
import { loc, t } from '../i18n';
import { backButton, button, nextButton, refresh, renderPage } from '../layout';
import { go, redirect, type Route } from '../router';
import { testForms } from '../content';
import { resetTest, state } from '../state';
import type { TestForm } from '../types';
import type { RenderFocus } from '../main';

/*
 * Embedded pre/post-test. Anonymous by design: no name or code is entered,
 * there is no answer key, nothing is scored, stored or sent. At the end the
 * answers are listed on screen for the facilitator to copy onto PSY's paper
 * sheet; "Clear answers" (or closing the tab) removes them.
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
            h('li', null, button(loc(f.title), () => go(`/test/${f.id}/1`), { iconName: 'clipboard', attrs: { 'data-form': f.id } })),
          ),
        ),
      ],
      nav: [backButton(() => go('/modules'))],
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
        backButton(() => go(index === 0 ? '/test' : `/test/${form.id}/${index}`)),
        selected !== undefined
          ? nextButton(() => go(isLast ? `/test/${form.id}/done` : `/test/${form.id}/${index + 2}`), isLast ? t('test.finish') : t('nav.next'))
          : null,
      ],
    },
    focus,
  );
}

function doneScreen(form: TestForm, focus: RenderFocus): void {
  const answers = answersFor(form);
  renderPage(
    {
      title: t('test.done.title'),
      body: [
        h('p', { class: 'lead' }, t('test.done.text')),
        h(
          'section',
          { class: 'card', 'aria-labelledby': 'facilitator-title' },
          h('h2', { id: 'facilitator-title' }, t('test.done.facilitator', { form: loc(form.title) })),
          h('p', null, t('test.done.copy')),
          h(
            'table',
            { class: 'answers' },
            h('caption', { class: 'visually-hidden' }, t('test.done.facilitator', { form: loc(form.title) })),
            h('thead', null, h('tr', null, h('th', { scope: 'col' }, t('test.done.question')), h('th', { scope: 'col' }, t('test.done.answer')))),
            h(
              'tbody',
              null,
              form.questions.map((_, i) =>
                h('tr', null, h('th', { scope: 'row' }, String(i + 1)), h('td', null, answers[i] ? letter(answers[i]!) : t('test.done.none'))),
              ),
            ),
          ),
          h('p', null, t('test.done.cleared')),
        ),
      ],
      nav: [
        backButton(() => go(`/test/${form.id}/${form.questions.length}`)),
        button(
          t('test.done.clear'),
          () => {
            resetTest(form.id);
            go('/');
          },
          { iconName: 'home' },
        ),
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
