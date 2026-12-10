import { h } from '../dom';
import { icon } from '../icons';
import { loc, t } from '../i18n';
import { backButton, button, nextButton, refresh, renderPage, verdictBadge } from '../layout';
import { go, redirect, type Route } from '../router';
import { sms } from '../content';
import { resetSms, state } from '../state';
import type { SmsItem } from '../types';
import type { RenderFocus } from '../main';

const FAKE_LINK = /([a-z0-9-]+(?:\.[a-z0-9-]+)*\.example(?:\/[^\s]*)?)/gi;
const FAKE_LINK_TEST = /\.example\b/i;

/** Message text with .example addresses styled like links (they are plain text and do nothing). */
function messageText(text: string): (Node | string)[] {
  return text.split(FAKE_LINK).map((part, i) => (i % 2 === 1 ? h('span', { class: 'fake-link' }, part) : part));
}

function firstUnanswered(): number {
  const n = sms!.items.length;
  for (let i = 0; i < n; i++) if (state.smsAnswers[i] === undefined) return i;
  return n;
}

function phoneCard(item: SmsItem): HTMLElement {
  return h(
    'figure',
    { class: 'phone', 'aria-labelledby': 'sms-sender' },
    h(
      'div',
      { class: 'phone__top' },
      h('span', { class: 'phone__avatar' }, icon('user', 28)),
      h(
        'div',
        null,
        h('span', { class: 'phone__label' }, t('sms.from')),
        h('span', { class: 'phone__sender', id: 'sms-sender' }, loc(item.sender)),
      ),
    ),
    h('div', { class: 'phone__body' }, h('blockquote', { class: 'bubble' }, h('p', null, ...messageText(loc(item.text))))),
    h('figcaption', { class: 'phone__note' }, FAKE_LINK_TEST.test(loc(item.text)) ? t('sms.fictionalLink') : t('sms.fictional')),
  );
}

function feedback(item: SmsItem, answeredSuspicious: boolean): HTMLElement {
  const correct = answeredSuspicious === item.isSuspicious;
  const yourAnswer = answeredSuspicious ? t('sms.suspicious') : t('sms.legit');
  return h(
    'section',
    { class: `feedback ${correct ? 'feedback--correct' : 'feedback--incorrect'}`, 'aria-labelledby': 'feedback-title' },
    h(
      'h2',
      { id: 'feedback-title', tabindex: '-1' },
      icon(correct ? 'check' : 'info', 32),
      h('span', null, correct ? t('sms.correct') : t('sms.incorrect')),
    ),
    h('p', { class: 'feedback__answer' }, t('sms.yourAnswer', { answer: yourAnswer })),
    h(
      'p',
      { class: 'feedback__verdict' },
      h('span', null, t('sms.verdictLabel')),
      ' ',
      item.isSuspicious ? verdictBadge('danger', t('sms.suspicious')) : verdictBadge('safe', t('sms.legit')),
    ),
    h('p', null, loc(correct ? item.feedbackCorrect : item.feedbackIncorrect)),
    item.warningSigns.length
      ? [h('h3', null, t('sms.signs')), h('ul', { class: 'signs' }, item.warningSigns.map((s) => h('li', null, loc(s))))]
      : null,
    h('h3', null, t('sms.safeAction')),
    h('p', null, loc(item.safeAction)),
  );
}

function introScreen(focus: RenderFocus): void {
  const started = state.smsAnswers.some((a) => a !== undefined);
  const resumeAt = firstUnanswered();
  const total = sms!.items.length;
  renderPage(
    {
      title: t('modules.sms.title'),
      body: [
        h('p', { class: 'lead' }, t('sms.intro.1', { n: total })),
        h('p', null, t('sms.intro.2')),
        h('p', null, t('sms.intro.3')),
        h(
          'div',
          { class: 'example-answers', 'aria-hidden': 'true' },
          verdictBadge('safe', t('sms.legit')),
          verdictBadge('danger', t('sms.suspicious')),
        ),
      ],
      nav: [
        backButton(() => go('/modules')),
        started && resumeAt < total
          ? h(
              'div',
              { class: 'nav-group' },
              button(
                t('sms.restart'),
                () => {
                  resetSms();
                  go('/sms/1');
                },
                { variant: 'secondary' },
              ),
              nextButton(() => go(`/sms/${resumeAt + 1}`), t('sms.resume')),
            )
          : nextButton(() => {
              if (resumeAt >= total) resetSms();
              go('/sms/1');
            }, t('sms.begin')),
      ],
    },
    focus,
  );
}

function messageScreen(index: number, focus: RenderFocus): void {
  const items = sms!.items;
  const item = items[index];
  const answer = state.smsAnswers[index];
  const isLast = index === items.length - 1;

  const answerButtons = h(
    'div',
    { class: 'choice-row', role: 'group', 'aria-labelledby': 'page-title' },
    button(
      t('sms.legit'),
      () => {
        state.smsAnswers[index] = false;
        refresh({ focusId: 'feedback-title' });
      },
      { variant: 'secondary', iconName: 'check', attrs: { 'data-answer': 'legit' } },
    ),
    button(
      t('sms.suspicious'),
      () => {
        state.smsAnswers[index] = true;
        refresh({ focusId: 'feedback-title' });
      },
      { variant: 'secondary', iconName: 'warning', attrs: { 'data-answer': 'suspicious' } },
    ),
  );

  renderPage(
    {
      title: t('sms.question'),
      progress: { current: index + 1, total: items.length, label: t('sms.progress', { n: index + 1, total: items.length }) },
      body: [
        answer === undefined ? h('p', null, t('sms.instruction')) : null,
        phoneCard(item),
        answer === undefined ? answerButtons : feedback(item, answer),
      ],
      nav: [
        backButton(() => go(index === 0 ? '/sms' : `/sms/${index}`)),
        answer !== undefined
          ? nextButton(() => go(isLast ? '/sms/done' : `/sms/${index + 2}`), isLast ? t('sms.finish') : t('sms.nextMessage'))
          : null,
      ],
    },
    focus,
  );
}

function doneScreen(focus: RenderFocus): void {
  const total = sms!.items.length;
  renderPage(
    {
      title: t('sms.done.title'),
      body: [
        h('p', { class: 'lead' }, t('sms.done.text', { n: total })),
        h(
          'section',
          { class: 'note', 'aria-labelledby': 'recap-title' },
          h('h2', { id: 'recap-title' }, t('recap.title')),
          h('ul', null, sms!.recap.map((r) => h('li', null, loc(r)))),
        ),
        h('p', null, t('sms.done.next')),
      ],
      nav: [
        button(
          t('sms.done.again'),
          () => {
            resetSms();
            go('/sms/1');
          },
          { variant: 'secondary' },
        ),
        nextButton(() => go('/modules'), t('nav.modules')),
      ],
    },
    focus,
  );
}

export function smsScreen(route: Route, focus: RenderFocus): void {
  if (!sms) return redirect('/modules');
  const [, step] = route.path;
  const total = sms.items.length;
  if (step === undefined) return introScreen(focus);
  if (step === 'done') {
    const missing = firstUnanswered();
    return missing < total ? redirect(`/sms/${missing + 1}`) : doneScreen(focus);
  }
  const n = Number(step);
  if (!Number.isInteger(n) || n < 1 || n > total) return redirect('/sms');
  // Do not skip ahead past the first unanswered message.
  const limit = firstUnanswered();
  if (n - 1 > limit) return redirect(`/sms/${limit + 1}`);
  messageScreen(n - 1, focus);
}
