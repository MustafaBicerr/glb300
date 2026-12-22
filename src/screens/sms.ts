import { h } from '../dom';
import { icon } from '../icons';
import { loc, t } from '../i18n';
import { backButton, button, nextButton, refresh, renderPage, saveLine, verdictBadge } from '../layout';
import { go, redirect, type Route } from '../router';
import { sms } from '../content';
import { FAKE_LINK_TEST, smsPhone, stamp } from '../phone';
import { record, retry, forget } from '../record';
import { resetSms, state } from '../state';
import type { SmsItem } from '../types';
import type { RenderFocus } from '../main';

function firstUnanswered(): number {
  const n = sms!.items.length;
  for (let i = 0; i < n; i++) if (state.smsAnswers[i] === undefined) return i;
  return n;
}

function phoneFor(item: SmsItem, answered: boolean): HTMLElement {
  const text = loc(item.text);
  return smsPhone({
    sender: loc(item.sender),
    text,
    note: FAKE_LINK_TEST.test(text) ? t('sms.fictionalLink') : t('sms.fictional'),
    stamp: answered ? stamp(item.isSuspicious ? 'danger' : 'safe', item.isSuspicious ? t('sms.suspicious') : t('sms.legit')) : null,
  });
}

function feedback(item: SmsItem, answeredSuspicious: boolean): HTMLElement {
  const correct = answeredSuspicious === item.isSuspicious;
  const yourAnswer = answeredSuspicious ? t('sms.suspicious') : t('sms.legit');
  return h(
    'section',
    { class: `feedback ${correct ? 'feedback--correct' : 'feedback--incorrect'}`, 'aria-labelledby': 'feedback-title' },
    h('h2', { id: 'feedback-title', tabindex: '-1' }, icon(correct ? 'checkCircle' : 'info', 32), h('span', null, correct ? t('sms.correct') : t('sms.incorrect'))),
    h(
      'p',
      { class: 'feedback__verdict' },
      h('span', null, t('sms.verdictLabel')),
      ' ',
      item.isSuspicious ? verdictBadge('danger', t('sms.suspicious')) : verdictBadge('safe', t('sms.legit')),
      h('span', { class: 'feedback__answer' }, t('sms.yourAnswer', { answer: yourAnswer })),
    ),
    h('p', null, loc(correct ? item.feedbackCorrect : item.feedbackIncorrect)),
    item.warningSigns.length ? [h('h3', null, t('sms.signs')), h('ul', { class: 'signs' }, item.warningSigns.map((s) => h('li', null, loc(s))))] : null,
    h('div', { class: 'safe-action' }, h('h3', null, icon('shield', 26), h('span', null, t('sms.safeAction'))), h('p', null, loc(item.safeAction))),
  );
}

function introScreen(focus: RenderFocus): void {
  const total = sms!.items.length;
  const resumeAt = firstUnanswered();
  const started = resumeAt > 0 && resumeAt < total;
  const begin = () => {
    if (resumeAt >= total) {
      resetSms();
      forget('sms');
    }
    go('/sms/1');
  };
  renderPage(
    {
      title: t('sms.title'),
      body: [
        h('p', { class: 'lead' }, t('sms.intro', { n: total })),
        h('div', { class: 'example-answers', 'aria-hidden': 'true' }, verdictBadge('safe', t('sms.legit')), verdictBadge('danger', t('sms.suspicious'))),
        h('p', { class: 'fine' }, icon('info', 24), h('span', null, t('sms.intro.note'))),
      ],
      nav: [
        backButton(() => go('/hub')),
        started
          ? h(
              'div',
              { class: 'nav-group' },
              button(t('sms.restart'), () => { resetSms(); forget('sms'); go('/sms/1'); }, { variant: 'secondary' }),
              nextButton(() => go(`/sms/${resumeAt + 1}`), t('sms.resume')),
            )
          : nextButton(begin, t('sms.begin')),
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
  const choose = (suspicious: boolean) => {
    state.smsAnswers[index] = suspicious;
    refresh({ focusId: 'feedback-title' });
  };

  renderPage(
    {
      title: t('sms.question'),
      variant: 'stage',
      progress: { current: index + 1, total: items.length, label: t('sms.progress', { n: index + 1, total: items.length }) },
      body: [
        h(
          'div',
          { class: 'stage' },
          h('div', { class: 'stage__device' }, phoneFor(item, answer !== undefined)),
          h(
            'div',
            { class: 'stage__side' },
            answer === undefined
              ? h(
                  'div',
                  { class: 'verdict-buttons', role: 'group', 'aria-labelledby': 'page-title' },
                  button(t('sms.legit'), () => choose(false), { variant: 'secondary', iconName: 'check', extraClass: 'btn--verdict btn--verdict-safe', attrs: { 'data-answer': 'legit' } }),
                  button(t('sms.suspicious'), () => choose(true), { variant: 'secondary', iconName: 'warning', extraClass: 'btn--verdict btn--verdict-danger', attrs: { 'data-answer': 'suspicious' } }),
                )
              : feedback(item, answer),
          ),
        ),
      ],
      nav: [
        backButton(() => go(index === 0 ? '/sms' : `/sms/${index}`)),
        answer !== undefined ? nextButton(() => go(isLast ? '/sms/done' : `/sms/${index + 2}`), isLast ? t('sms.finish') : t('sms.nextMessage')) : null,
      ],
    },
    focus,
  );
}

function doneScreen(focus: RenderFocus): void {
  const items = sms!.items;
  const correct = items.filter((item, i) => state.smsAnswers[i] === item.isSuspicious).length;
  record('sms', 'sms', 'sms', items.map((_, i) => state.smsAnswers[i] === true));
  renderPage(
    {
      title: t('sms.done.title'),
      body: [
        h('div', { class: 'result' }, h('span', { class: 'result__mark', 'aria-hidden': 'true' }, icon('check', 44)), h('p', { class: 'lead' }, t('sms.done.score', { n: items.length, correct }))),
        saveLine(state.saveStatus.sms, () => retry('sms')),
        h('section', { class: 'recap', 'aria-labelledby': 'recap-title' }, h('h2', { id: 'recap-title' }, t('recap.title')), h('ul', null, sms!.recap.map((r) => h('li', null, loc(r))))),
      ],
      nav: [
        button(t('sms.done.again'), () => { resetSms(); forget('sms'); go('/sms/1'); }, { variant: 'secondary' }),
        nextButton(() => go('/hub'), t('nav.hub')),
      ],
    },
    focus,
  );
}

export function smsScreen(route: Route, focus: RenderFocus): void {
  if (!sms) return redirect('/hub');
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
