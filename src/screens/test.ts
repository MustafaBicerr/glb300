import { h } from '../dom';
import { icon } from '../icons';
import { loc, t } from '../i18n';
import { backButton, button, menuRow, nextButton, refresh, renderPage, saveLine } from '../layout';
import { go, redirect, type Route } from '../router';
import { testForms } from '../content';
import { forget, record, retry } from '../record';
import { currentPhase, resetTest, state } from '../state';
import type { TestForm } from '../types';
import { TOPIC_ICON, testDone } from './hub';
import type { RenderFocus } from '../main';

/*
 * Test forms, one per topic. Taken before the practice modules they count as
 * the pre-test, after them as the post-test (the server applies the same
 * rule). Right or wrong is never shown to the participant; only the server
 * scores, with a key the website never receives.
 */

const phaseLabel = () => (currentPhase() === 'pre' ? t('test.pre') : t('test.post'));
const keyFor = (form: TestForm) => `test:${form.id}:${currentPhase()}`;

function answersFor(form: TestForm): (string | undefined)[] {
  return (state.testAnswers[form.id] ??= []);
}

function listScreen(focus: RenderFocus): void {
  const phase = currentPhase();
  renderPage(
    {
      title: t('test.listTitle', { phase: phaseLabel() }),
      body: [
        h('p', { class: 'lead' }, t('test.lead')),
        h(
          'ul',
          { class: 'rows', 'aria-label': t('test.listAria') },
          testForms.map((f) =>
            menuRow({
              icon: TOPIC_ICON[f.id] ?? 'clipboard',
              title: loc(f.title),
              meta: loc(f.description),
              status: testDone(f.id, phase) ? 'done' : 'todo',
              statusText: testDone(f.id, phase) ? t('status.done') : undefined,
              onClick: () => go(`/test/${f.id}`),
              attrs: { 'data-form': f.id },
            }),
          ),
        ),
      ],
      nav: [backButton(() => go('/hub'))],
    },
    focus,
  );
}

function begin(form: TestForm): void {
  resetTest(form.id);
  forget(keyFor(form));
  redirect(`/test/${form.id}/1`);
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
      kicker: `${phaseLabel()}: ${loc(form.title)}`,
      progress: { current: index + 1, total, label: t('test.progress', { n: index + 1, total }) },
      body: [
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
                  id: `opt-${o.id}`,
                  onclick: () => {
                    answers[index] = o.id;
                    refresh({ focusId: `opt-${o.id}` });
                  },
                },
                h('span', { class: 'option__letter', 'aria-hidden': 'true' }, o.id.toUpperCase()),
                h('span', { class: 'option__label' }, loc(o.label)),
                selected === o.id ? h('span', { class: 'option__check' }, icon('check', 28), h('span', { class: 'visually-hidden' }, t('test.selected'))) : null,
              ),
            ),
          ),
        ),
      ],
      nav: [
        backButton(() => go(index === 0 ? '/test' : `/test/${form.id}/${index}`)),
        selected !== undefined ? nextButton(() => go(isLast ? `/test/${form.id}/done` : `/test/${form.id}/${index + 2}`), isLast ? t('test.finish') : t('nav.next')) : null,
      ],
    },
    focus,
  );
}

function doneScreen(form: TestForm, focus: RenderFocus): void {
  const key = keyFor(form);
  const answers = answersFor(form);
  record(key, 'test', form.id, Object.fromEntries(form.questions.map((q, i) => [q.id, answers[i] ?? ''])));
  const phase = currentPhase();
  const next = testForms.find((f) => !testDone(f.id, phase));
  renderPage(
    {
      title: t('test.done.title'),
      kicker: `${phaseLabel()}: ${loc(form.title)}`,
      body: [
        h('div', { class: 'result' }, h('span', { class: 'result__mark', 'aria-hidden': 'true' }, icon('check', 44))),
        saveLine(state.saveStatus[key], () => retry(key)),
      ],
      nav: [
        button(t('nav.hub'), () => go('/hub'), { variant: 'secondary', iconName: 'home' }),
        next ? nextButton(() => go(`/test/${next.id}`), `${t('test.done.next')}: ${loc(next.title)}`) : null,
      ],
    },
    focus,
  );
}

export function testScreen(route: Route, focus: RenderFocus): void {
  const [, formId, step] = route.path;
  if (!formId) return listScreen(focus);
  const form = testForms.find((f) => f.id === formId);
  if (!form) return redirect('/test');
  const answers = answersFor(form);
  const firstMissing = form.questions.findIndex((_, i) => answers[i] === undefined);
  if (step === undefined) {
    // Opening a topic: a finished one starts again, an unfinished one resumes.
    if (firstMissing < 0 || answers.length === 0) return begin(form);
    return redirect(`/test/${form.id}/${firstMissing + 1}`);
  }
  if (step === 'done') {
    return firstMissing >= 0 ? redirect(`/test/${form.id}/${firstMissing + 1}`) : doneScreen(form, focus);
  }
  const n = Number(step) - 1;
  if (!Number.isInteger(n) || n < 0 || n >= form.questions.length) return redirect(`/test/${form.id}/1`);
  if (firstMissing >= 0 && n > firstMissing) return redirect(`/test/${form.id}/${firstMissing + 1}`);
  questionScreen(form, n, focus);
}
