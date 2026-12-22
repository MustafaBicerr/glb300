import { h } from '../dom';
import { audioUrl, speak, stopAudio } from '../audio';
import { icon } from '../icons';
import { getLang, loc, t } from '../i18n';
import { backButton, button, menuRow, nextButton, refresh, renderPage, saveLine, verdictBadge } from '../layout';
import { go, redirect, type Route } from '../router';
import { calls, findCall } from '../content';
import { callPhone } from '../phone';
import { forget, record, retry } from '../record';
import { resetCall, state, type CallStep } from '../state';
import { isDecisionNode, type CallDecisionNode, type CallScenario } from '../types';
import { decisionsRemaining } from '../validate';
import { callDone } from './hub';
import type { RenderFocus } from '../main';

const pathOf = (s: CallScenario): CallStep[] => (state.callPaths[s.id] ??= []);

/** Id of the node shown at decision step `k` (0-based), following the choices made so far. */
function nodeIdAt(s: CallScenario, k: number): string | undefined {
  if (k === 0) return s.start;
  const prev = pathOf(s)[k - 1];
  if (!prev) return undefined;
  const node = s.nodes[prev.node];
  return isDecisionNode(node) ? node.choices[prev.choice]?.next : undefined;
}

function nextNodeId(s: CallScenario): string {
  return nodeIdAt(s, pathOf(s).length) ?? s.start;
}

function totalDecisions(s: CallScenario, k: number): number {
  const id = nodeIdAt(s, k);
  return k + (id ? decisionsRemaining(s, id) : 0);
}

/* ---------- list of calls ---------- */

function listScreen(focus: RenderFocus): void {
  renderPage(
    {
      title: t('calls.title'),
      body: [
        h('p', { class: 'lead' }, t('calls.lead')),
        h(
          'ul',
          { class: 'rows rows--calls', 'aria-label': t('calls.listAria') },
          calls.map((c) => {
            const steps = pathOf(c).length;
            const done = callDone(c.id);
            return menuRow({
              icon: 'phone',
              title: loc(c.title),
              meta: loc(c.topic),
              status: done ? 'done' : steps ? 'progress' : 'todo',
              statusText: done ? t('status.done') : steps ? t('status.progress', { n: steps, total: decisionsRemaining(c, c.start) }) : undefined,
              onClick: () => go(`/call/${c.id}`),
              attrs: { 'data-call': c.id },
            });
          }),
        ),
      ],
      nav: [backButton(() => go('/hub'))],
    },
    focus,
  );
}

/* ---------- one call ---------- */

/**
 * "Listen" button and status line inside the phone. The caller's line starts
 * by itself when a question opens (unless the person switched the sound off);
 * the button replays it or stops it.
 */
function voiceControls(s: CallScenario, id: string, node: CallDecisionNode, autoplay: boolean, phone: () => HTMLElement | null): HTMLElement {
  const status = h('p', { class: 'voice__status', id: 'voice-status', role: 'status', 'aria-live': 'polite' });
  const label = h('span', null, t('call.sound.listen'));
  const btn = h('button', { type: 'button', class: 'btn btn--voice', 'data-voice': true }, icon('volume', 28), label);
  let playing = false;
  let started = false;

  const show = (p: boolean, msg = '') => {
    playing = p;
    label.textContent = p ? t('call.sound.stop') : started ? t('call.sound.again') : t('call.sound.listen');
    status.textContent = p ? t('call.sound.playing') : msg;
    phone()?.classList.toggle('is-speaking', p);
  };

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

  if (autoplay && state.soundOn) setTimeout(() => void play(), 450);
  return h('div', { class: 'voice', role: 'group', 'aria-label': t('call.sound.group') }, btn, status);
}

function feedback(node: CallDecisionNode, choiceIndex: number): HTMLElement {
  const choice = node.choices[choiceIndex];
  const safer = node.choices.filter((c) => c.safe && c !== choice);
  return h(
    'section',
    { class: `feedback ${choice.safe ? 'feedback--correct' : 'feedback--incorrect'}`, 'aria-labelledby': 'feedback-title' },
    h('h2', { id: 'feedback-title', tabindex: '-1' }, icon(choice.safe ? 'checkCircle' : 'info', 32), h('span', null, choice.safe ? t('call.safeTitle') : t('call.riskyTitle'))),
    h('p', { class: 'feedback__answer' }, t('call.yourAnswer')),
    h('blockquote', { class: 'bubble bubble--you' }, h('p', null, loc(choice.label))),
    h('p', { class: 'feedback__verdict' }, choice.safe ? verdictBadge('safe', t('call.safeBadge')) : verdictBadge('danger', t('call.riskyBadge'))),
    h('p', null, loc(choice.feedback)),
    !choice.safe && safer.length ? h('div', { class: 'safe-action' }, h('h3', null, icon('shield', 26), h('span', null, t('call.saferChoice'))), h('ul', null, safer.map((c) => h('li', null, loc(c.label))))) : null,
  );
}

function introScreen(s: CallScenario, focus: RenderFocus): void {
  const path = pathOf(s);
  const started = path.length > 0;
  const finished = started && !isDecisionNode(s.nodes[nextNodeId(s)]);
  const fresh = () => {
    resetCall(s.id);
    forget(`call:${s.id}`);
    go(`/call/${s.id}/1`);
  };
  const answer = h(
    'button',
    { type: 'button', class: 'answer-call', id: 'answer-call', onclick: started && !finished ? () => go(`/call/${s.id}/${path.length + 1}`) : fresh },
    h('span', { class: 'answer-call__icon', 'aria-hidden': 'true' }, icon('phone', 40)),
    h('span', { class: 'answer-call__label' }, started && !finished ? t('call.resume') : t('call.answer')),
  );
  renderPage(
    {
      title: loc(s.title),
      variant: 'stage',
      body: [
        h(
          'div',
          { class: 'stage' },
          h(
            'div',
            { class: 'stage__device' },
            h(
              'figure',
              { class: 'phone phone--call phone--ringing', 'aria-labelledby': 'caller-name' },
              h(
                'div',
                { class: 'phone__screen' },
                h(
                  'div',
                  { class: 'call__head' },
                  h('span', { class: 'call__status' }, t('call.incoming')),
                  h('span', { class: 'call__avatar', 'aria-hidden': 'true' }, h('span', { class: 'call__ring' }), h('span', { class: 'call__ring call__ring--2' }), icon('user', 44)),
                  h('span', { class: 'call__name', id: 'caller-name' }, loc(s.callerName)),
                  h('span', { class: 'call__number' }, s.callerNumber),
                ),
                h('div', { class: 'call__answer' }, answer),
              ),
              h('figcaption', { class: 'phone__note' }, t('call.fictional')),
            ),
          ),
          h(
            'div',
            { class: 'stage__side' },
            h('p', { class: 'lead' }, h('strong', null, t('call.intro.persona')), ' ', loc(s.persona), '.'),
            h('p', null, t('call.intro.how', { n: decisionsRemaining(s, s.start) })),
            h('p', { class: 'fine' }, icon('volume', 24), h('span', null, t('call.intro.sound'))),
          ),
        ),
      ],
      nav: [backButton(() => go('/calls')), started && !finished ? button(t('call.restart'), fresh, { variant: 'secondary' }) : null],
    },
    focus,
  );
}

function stepScreen(s: CallScenario, k: number, focus: RenderFocus): void {
  const id = nodeIdAt(s, k)!;
  const node = s.nodes[id] as CallDecisionNode;
  const path = pathOf(s);
  const made = path[k];
  const total = totalDecisions(s, k);
  const after = made ? node.choices[made.choice].next : undefined;
  const lastStep = after !== undefined && !isDecisionNode(s.nodes[after]);

  let phoneEl: HTMLElement | null = null;
  const controls = voiceControls(s, id, node, !made, () => phoneEl);
  phoneEl = callPhone({ name: loc(s.callerName), number: s.callerNumber, status: t('call.inCall'), text: loc(node.text), live: true, controls });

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
            state.callPaths[s.id] = path.slice(0, k).concat({ node: id, choice: i });
            refresh({ focusId: 'feedback-title' });
          },
          { variant: 'secondary', extraClass: 'btn--reply', attrs: { 'data-choice': String(i), 'data-safe': String(c.safe) } },
        ),
      ),
    ),
  );

  renderPage(
    {
      title: t('call.question'),
      kicker: loc(s.title),
      variant: 'stage',
      progress: { current: k + 1, total, label: t('call.progress', { n: k + 1, total }) },
      body: [h('div', { class: 'stage' }, h('div', { class: 'stage__device' }, phoneEl), h('div', { class: 'stage__side' }, made ? feedback(node, made.choice) : choices))],
      nav: [
        backButton(() => go(k === 0 ? `/call/${s.id}` : `/call/${s.id}/${k}`)),
        made ? nextButton(() => go(lastStep ? `/call/${s.id}/done` : `/call/${s.id}/${k + 2}`), lastStep ? t('call.finish') : t('call.continue')) : null,
      ],
    },
    focus,
  );
}

function doneScreen(s: CallScenario, focus: RenderFocus): void {
  const path = pathOf(s);
  const end = s.nodes[nextNodeId(s)];
  const safe = path.filter((p) => {
    const n = s.nodes[p.node];
    return isDecisionNode(n) && n.choices[p.choice].safe;
  }).length;
  const key = `call:${s.id}`;
  record(key, 'call', s.id, path.map((p) => p.choice));
  const nextCall = calls.find((c) => !callDone(c.id) && c.id !== s.id);
  renderPage(
    {
      title: t('call.done.title'),
      kicker: loc(s.title),
      body: [
        h(
          'div',
          { class: 'result result--call' },
          h('span', { class: 'result__mark', 'aria-hidden': 'true' }, icon('hangUp', 44)),
          h('p', { class: 'lead' }, t('call.done.score', { safe, total: path.length })),
        ),
        saveLine(state.saveStatus[key], () => retry(key)),
        'summary' in end ? h('p', null, loc(end.summary)) : null,
        h('section', { class: 'recap', 'aria-labelledby': 'recap-title' }, h('h2', { id: 'recap-title' }, t('recap.title')), h('ul', null, s.recap.map((r) => h('li', null, loc(r))))),
      ],
      nav: [
        button(t('call.done.again'), () => { resetCall(s.id); forget(key); go(`/call/${s.id}/1`); }, { variant: 'secondary' }),
        nextButton(() => go(nextCall ? `/call/${nextCall.id}` : '/hub'), nextCall ? loc(nextCall.title) : t('nav.hub')),
      ],
    },
    focus,
  );
}

export function callsScreen(focus: RenderFocus): void {
  if (!calls.length) return redirect('/hub');
  listScreen(focus);
}

export function callScreen(route: Route, focus: RenderFocus): void {
  const [, cid, step] = route.path;
  const s = findCall(cid);
  if (!s) return redirect('/calls');
  if (step === undefined) return introScreen(s, focus);
  const reached = pathOf(s).length; // index of the first step without a choice
  if (step === 'done') {
    return isDecisionNode(s.nodes[nextNodeId(s)]) ? redirect(`/call/${s.id}/${reached + 1}`) : doneScreen(s, focus);
  }
  const k = Number(step) - 1;
  if (!Number.isInteger(k) || k < 0) return redirect(`/call/${s.id}`);
  if (k > reached) return redirect(`/call/${s.id}/${reached + 1}`);
  const id = nodeIdAt(s, k);
  if (!id || !isDecisionNode(s.nodes[id])) return redirect(`/call/${s.id}/done`);
  stepScreen(s, k, focus);
}
