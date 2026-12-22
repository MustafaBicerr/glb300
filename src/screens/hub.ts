import { h } from '../dom';
import { icon, type IconName } from '../icons';
import { loc, t } from '../i18n';
import { menuRow, renderPage } from '../layout';
import { go } from '../router';
import { calls, sms, testForms } from '../content';
import { currentPhase, state, type Phase } from '../state';
import type { RenderFocus } from '../main';

/** Icon per test topic (by form id; anything else gets the clipboard). */
export const TOPIC_ICON: Record<string, IconName> = { messages: 'message', calls: 'phone', codes: 'lock', money: 'gift' };

export function testDone(formId: string, phase: Phase): boolean {
  return state.done.has(`test:${formId}:${phase}`);
}

export function callDone(id: string): boolean {
  return state.done.has(`call:${id}`);
}

function testRows(phase: Phase): HTMLElement {
  return h(
    'ul',
    { class: 'rows', 'aria-label': phase === 'pre' ? t('hub.step.pre') : t('hub.step.post') },
    testForms.map((f) =>
      menuRow({
        icon: TOPIC_ICON[f.id] ?? 'clipboard',
        title: loc(f.title),
        status: testDone(f.id, phase) ? 'done' : 'todo',
        statusText: testDone(f.id, phase) ? t('status.done') : undefined,
        onClick: () => go(`/test/${f.id}`),
        attrs: { 'data-form': f.id },
      }),
    ),
  );
}

type StepState = 'done' | 'now' | 'later';

function step(n: number, title: string, desc: string, s: StepState, content: Node | null): HTMLElement {
  return h(
    'li',
    { class: `path__step path__step--${s}` },
    h('span', { class: 'path__dot', 'aria-hidden': 'true' }, s === 'done' ? icon('check', 22) : String(n)),
    h('div', { class: 'path__body' }, h('h2', null, title), h('p', { class: 'path__desc' }, desc), content),
  );
}

export function hubScreen(focus: RenderFocus): void {
  const p = state.participant!;
  const phase = currentPhase();
  const preDone = testForms.every((f) => testDone(f.id, 'pre'));
  const postDone = testForms.every((f) => testDone(f.id, 'post'));
  const smsTotal = sms?.items.length ?? 0;
  const smsAnswered = state.smsAnswers.filter((a) => a !== undefined).length;
  const callsDone = calls.filter((c) => callDone(c.id)).length;
  const practiceDone = state.done.has('sms') && callsDone === calls.length;

  const practice = h(
    'ul',
    { class: 'rows' },
    sms
      ? menuRow({
          icon: 'message',
          title: t('hub.sms'),
          meta: t('hub.sms.meta', { n: smsTotal }),
          status: state.done.has('sms') ? 'done' : smsAnswered ? 'progress' : 'todo',
          statusText: state.done.has('sms') ? t('status.done') : smsAnswered ? t('status.progress', { n: smsAnswered, total: smsTotal }) : undefined,
          onClick: () => go('/sms'),
          attrs: { 'data-module': 'sms' },
        })
      : null,
    calls.length
      ? menuRow({
          icon: 'phone',
          title: t('hub.calls'),
          meta: t('hub.calls.meta', { n: calls.length }),
          status: callsDone === calls.length ? 'done' : callsDone ? 'progress' : 'todo',
          statusText: callsDone === calls.length ? t('status.done') : callsDone ? t('status.progress', { n: callsDone, total: calls.length }) : undefined,
          onClick: () => go('/calls'),
          attrs: { 'data-module': 'calls' },
        })
      : null,
  );

  renderPage(
    {
      title: t('hub.title', { name: p.firstName }),
      body: [
        h('p', { class: 'lead' }, t('hub.lead')),
        h(
          'ol',
          { class: 'path' },
          testForms.length
            ? step(1, t('hub.step.pre'), phase === 'pre' ? t('hub.step.pre.desc') : t('hub.step.pre.closed'), preDone || phase === 'post' ? 'done' : 'now', phase === 'pre' ? testRows('pre') : null)
            : null,
          step(2, t('hub.step.practice'), t('hub.step.practice.desc'), practiceDone ? 'done' : phase === 'post' || preDone ? 'now' : 'later', practice),
          testForms.length
            ? step(3, t('hub.step.post'), phase === 'post' ? t('hub.step.post.desc') : t('hub.step.post.locked'), postDone ? 'done' : phase === 'post' ? 'now' : 'later', phase === 'post' ? testRows('post') : null)
            : null,
          step(
            4,
            t('hub.step.feedback'),
            t('hub.step.feedback.desc'),
            state.done.has('feedback') ? 'done' : postDone ? 'now' : 'later',
            h('ul', { class: 'rows' }, menuRow({ icon: 'pen', title: t('hub.feedback'), status: state.done.has('feedback') ? 'done' : 'todo', statusText: state.done.has('feedback') ? t('status.done') : undefined, onClick: () => go('/feedback'), attrs: { 'data-module': 'feedback' } })),
          ),
        ),
      ],
    },
    focus,
  );
}
