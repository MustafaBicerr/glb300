import { h } from '../dom';
import { audioUrl, speak, stopAudio } from '../audio';
import { icon } from '../icons';
import { getLang, loc, t } from '../i18n';
import { backButton, button, nextButton, refresh, renderPage, verdictBadge } from '../layout';
import { go, redirect, type Route } from '../router';
import { call } from '../content';
import { resetCall, state } from '../state';
import { isDecisionNode, type CallDecisionNode, type CallScenario } from '../types';
import { decisionsRemaining } from '../validate';
import type { RenderFocus } from '../main';

/** Id of the node shown at decision step `k` (0-based), following the choices made so far. */
function nodeIdAt(s: CallScenario, k: number): string | undefined {
  if (k === 0) return s.start;
  const prev = state.callPath[k - 1];
  if (!prev) return undefined;
  const node = s.nodes[prev.node];
  return isDecisionNode(node) ? node.choices[prev.choice]?.next : undefined;
}

/** The node id after the last choice made (where "Next" leads). */
function nextNodeId(s: CallScenario): string {
  return nodeIdAt(s, state.callPath.length) ?? s.start;
}

function totalDecisions(s: CallScenario, k: number): number {
  // Steps already taken plus the longest remaining path from the current node.
  const id = nodeIdAt(s, k);
  return k + (id ? decisionsRemaining(s, id) : 0);
}

function callCard(s: CallScenario, node: CallDecisionNode): HTMLElement {
  return h(
    'figure',
    { class: 'phone phone--call', 'aria-labelledby': 'caller-name' },
    h(
      'div',
      { class: 'phone__top' },
      h('span', { class: 'phone__avatar' }, icon('phone', 28)),
      h(
        'div',
        null,
        h('span', { class: 'phone__label' }, t('call.incoming')),
        h('span', { class: 'phone__sender', id: 'caller-name' }, loc(s.callerName)),
        h('span', { class: 'phone__label' }, s.callerNumber),
      ),
    ),
    h(
      'div',
      { class: 'phone__body' },
      h('p', { class: 'speaker' }, t('call.callerSays')),
      h('blockquote', { class: 'bubble' }, h('p', null, loc(node.text))),
    ),
    h('figcaption', { class: 'phone__note' }, t('call.fictional')),
  );
}


/**
 * "Listen" button and status line under the phone card. The caller's line
 * starts by itself when a question opens (unless the person switched the sound
 * off); the button replays it or stops it.
 */
function voiceBlock(s: CallScenario, id: string, node: CallDecisionNode, autoplay: boolean): HTMLElement {
  const status = h('p', { class: 'voice__status', id: 'voice-status', role: 'status', 'aria-live': 'polite' });
  const label = h('span', null, t('call.sound.listen'));
  const btn = h('button', { type: 'button', class: 'btn btn--secondary', 'data-voice': true }, icon('volume', 28), label);
  let playing = false;

  const show = (p: boolean, msg = '') => {
    playing = p;
    label.textContent = p ? t('call.sound.stop') : started ? t('call.sound.again') : t('call.sound.listen');
    status.textContent = p ? t('call.sound.playing') : msg;
  };
  let started = false;

  const play = async () => {
    state.soundOn = true;
    started = true;
    show(true);
    const r = await speak(audioUrl(s.id, id, getLang()), loc(node.text), getLang(), () => show(false));
    if (r === 'blocked') show(false, t('call.sound.hint'));
    else if (r === 'none') show(false);
  };

  btn.addEventListener('click', () => {
    if (playing) {
      state.soundOn = false;
      stopAudio();
      show(false);
    } else {
      void play();
    }
  });

  if (autoplay && state.soundOn) setTimeout(() => void play(), 350);
  return h('div', { class: 'voice', role: 'group', 'aria-label': t('call.sound.group') }, btn, status);
}

function feedback(node: CallDecisionNode, choiceIndex: number): HTMLElement {
  const choice = node.choices[choiceIndex];
  const safer = node.choices.filter((c) => c.safe && c !== choice);
  return h(
    'section',
    { class: `feedback ${choice.safe ? 'feedback--correct' : 'feedback--incorrect'}`, 'aria-labelledby': 'feedback-title' },
    h(
      'h2',
      { id: 'feedback-title', tabindex: '-1' },
      icon(choice.safe ? 'check' : 'info', 32),
      h('span', null, choice.safe ? t('call.safeTitle') : t('call.riskyTitle')),
    ),
    h('p', { class: 'feedback__answer' }, t('call.yourAnswer')),
    h('blockquote', { class: 'bubble bubble--you' }, h('p', null, loc(choice.label))),
    h(
      'p',
      { class: 'feedback__verdict' },
      choice.safe ? verdictBadge('safe', t('call.safeBadge')) : verdictBadge('danger', t('call.riskyBadge')),
    ),
    h('p', null, loc(choice.feedback)),
    !choice.safe && safer.length
      ? [h('h3', null, t('call.saferChoice')), h('ul', { class: 'signs' }, safer.map((c) => h('li', null, loc(c.label))))]
      : null,
  );
}

function introScreen(s: CallScenario, focus: RenderFocus): void {
  const started = state.callPath.length > 0;
  const finished = started && !isDecisionNode(s.nodes[nextNodeId(s)]);
  renderPage(
    {
      title: t('modules.call.title'),
      body: [
        h('p', { class: 'lead' }, t('call.intro.1')),
        h('p', null, t('call.intro.2', { n: decisionsRemaining(s, s.start) })),
        h('p', null, t('call.intro.3')),
        h('div', { class: 'note' }, h('p', null, icon('volume', 28), t('call.sound.note'))),
      ],
      nav: [
        backButton(() => go('/modules')),
        started && !finished
          ? h(
              'div',
              { class: 'nav-group' },
              button(
                t('sms.restart'),
                () => {
                  resetCall();
                  go('/call/1');
                },
                { variant: 'secondary' },
              ),
              nextButton(() => go(`/call/${state.callPath.length + 1}`), t('sms.resume')),
            )
          : nextButton(() => {
              resetCall();
              go('/call/1');
            }, t('call.begin')),
      ],
    },
    focus,
  );
}

function stepScreen(s: CallScenario, k: number, focus: RenderFocus): void {
  const id = nodeIdAt(s, k)!;
  const node = s.nodes[id] as CallDecisionNode;
  const made = state.callPath[k];
  const total = totalDecisions(s, k);
  const after = made ? node.choices[made.choice].next : undefined;
  const lastStep = after !== undefined && !isDecisionNode(s.nodes[after]);

  const choices = h(
    'ul',
    { class: 'choice-list', 'aria-labelledby': 'page-title' },
    node.choices.map((c, i) =>
      h(
        'li',
        null,
        button(
          loc(c.label),
          () => {
            state.callPath = state.callPath.slice(0, k);
            state.callPath.push({ node: id, choice: i });
            refresh({ focusId: 'feedback-title' });
          },
          { variant: 'secondary', attrs: { 'data-choice': String(i), 'data-safe': String(c.safe) } },
        ),
      ),
    ),
  );

  renderPage(
    {
      title: t('call.question'),
      progress: { current: k + 1, total, label: t('call.progress', { n: k + 1, total }) },
      body: made
        ? [callCard(s, node), voiceBlock(s, id, node, false), feedback(node, made.choice)]
        : [h('p', null, t('call.instruction')), callCard(s, node), voiceBlock(s, id, node, true), choices],
      nav: [
        backButton(() => go(k === 0 ? '/call' : `/call/${k}`)),
        made ? nextButton(() => go(lastStep ? '/call/done' : `/call/${k + 2}`), lastStep ? t('call.finish') : t('call.continue')) : null,
      ],
    },
    focus,
  );
}

function doneScreen(s: CallScenario, focus: RenderFocus): void {
  const end = s.nodes[nextNodeId(s)];
  renderPage(
    {
      title: t('call.done.title'),
      body: [
        'summary' in end ? h('p', { class: 'lead' }, loc(end.summary)) : null,
        h(
          'section',
          { class: 'note', 'aria-labelledby': 'recap-title' },
          h('h2', { id: 'recap-title' }, t('recap.title')),
          h('ul', null, s.recap.map((r) => h('li', null, loc(r)))),
        ),
        h('p', null, t('call.done.next')),
      ],
      nav: [
        button(
          t('call.done.again'),
          () => {
            resetCall();
            go('/call/1');
          },
          { variant: 'secondary' },
        ),
        nextButton(() => go('/modules'), t('nav.modules')),
      ],
    },
    focus,
  );
}

export function callScreen(route: Route, focus: RenderFocus): void {
  const s = call;
  if (!s) return redirect('/modules');
  const [, step] = route.path;
  if (step === undefined) return introScreen(s, focus);
  const reached = state.callPath.length; // index of the first step without a choice
  if (step === 'done') {
    return isDecisionNode(s.nodes[nextNodeId(s)]) ? redirect(`/call/${reached + 1}`) : doneScreen(s, focus);
  }
  const k = Number(step) - 1;
  if (!Number.isInteger(k) || k < 0) return redirect('/call');
  if (k > reached) return redirect(`/call/${reached + 1}`);
  const id = nodeIdAt(s, k);
  if (!id || !isDecisionNode(s.nodes[id])) return redirect('/call/done');
  stepScreen(s, k, focus);
}
