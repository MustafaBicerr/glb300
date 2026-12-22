import { h } from '../dom';
import { icon, type IconName } from '../icons';
import { t } from '../i18n';
import { backButton, nextButton, refresh, renderPage, saveLine } from '../layout';
import { go, redirect, type Route } from '../router';
import { record, retry } from '../record';
import { state, type FeedbackValue } from '../state';
import type { RenderFocus } from '../main';

/*
 * Participant feedback on clarity and navigation (proposal, section VII:
 * "User feedback will also be collected"). Every question is optional.
 */
const QUESTIONS = ['clarity', 'navigation', 'readability', 'audio'] as const;
const VALUES: [FeedbackValue, IconName][] = [
  ['yes', 'faceYes'],
  ['partly', 'faceMid'],
  ['no', 'faceNo'],
];
let showEmpty = false;

function collected(): Record<string, string> {
  const f = state.feedback;
  const answers: Record<string, string> = {};
  for (const q of QUESTIONS) if (f.answers[q]) answers[q] = f.answers[q]!;
  if (f.comment.trim()) answers.comment = f.comment.trim();
  return answers;
}

function formScreen(focus: RenderFocus): void {
  const f = state.feedback;
  const submit = (ev: Event) => {
    ev.preventDefault();
    if (Object.keys(collected()).length === 0) {
      showEmpty = true;
      return refresh({ focusId: 'feedback-empty' });
    }
    showEmpty = false;
    delete state.saveStatus.feedback; // a new submission is sent again
    go('/feedback/done');
  };
  renderPage(
    {
      title: t('feedback.title'),
      body: [
        h('p', { class: 'lead' }, t('feedback.lead')),
        h(
          'form',
          { class: 'feedback-form', novalidate: true, onsubmit: submit },
          QUESTIONS.map((q) =>
            h(
              'fieldset',
              { class: 'rate' },
              h('legend', null, t(`feedback.q.${q}`)),
              h(
                'div',
                { class: 'rate__options' },
                VALUES.map(([v, ic]) =>
                  h(
                    'label',
                    { class: `rate__option rate__option--${v}` },
                    h('input', { type: 'radio', name: `fb-${q}`, value: v, id: `fb-${q}-${v}`, checked: f.answers[q] === v, onchange: () => (f.answers[q] = v) }),
                    icon(ic, 40),
                    h('span', null, t(`feedback.a.${v}`)),
                  ),
                ),
              ),
            ),
          ),
          h(
            'div',
            { class: 'field' },
            h('label', { class: 'field__label', for: 'fb-comment' }, t('feedback.comment')),
            h('p', { class: 'field__hint', id: 'fb-comment-hint' }, t('feedback.commentHint')),
            h('textarea', { id: 'fb-comment', class: 'field__input', rows: 4, maxlength: 600, 'aria-describedby': 'fb-comment-hint', oninput: (e: Event) => (f.comment = (e.target as HTMLTextAreaElement).value) }, f.comment),
          ),
          showEmpty ? h('p', { class: 'field__error', id: 'feedback-empty', tabindex: '-1', role: 'alert' }, icon('warning', 24), h('span', null, t('feedback.empty'))) : null,
          h('div', { class: 'nav-row' }, backButton(() => go('/hub')), h('button', { type: 'submit', class: 'btn' }, h('span', null, t('feedback.submit')), icon('arrowRight', 28))),
        ),
      ],
    },
    focus,
  );
}

function doneScreen(focus: RenderFocus): void {
  record('feedback', 'feedback', 'feedback', collected());
  renderPage(
    {
      title: t('feedback.done.title'),
      body: [
        h('div', { class: 'result' }, h('span', { class: 'result__mark', 'aria-hidden': 'true' }, icon('check', 44)), h('p', { class: 'lead' }, t('feedback.done.text'))),
        saveLine(state.saveStatus.feedback, () => retry('feedback')),
      ],
      nav: [nextButton(() => go('/hub'), t('nav.hub'))],
    },
    focus,
  );
}

export function feedbackScreen(route: Route, focus: RenderFocus): void {
  if (route.path[1] === 'done') return Object.keys(collected()).length ? doneScreen(focus) : redirect('/feedback');
  formScreen(focus);
}
