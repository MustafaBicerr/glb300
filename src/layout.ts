import { h, clear } from './dom';
import { icon, type IconName } from './icons';
import { getLang, otherLang, setLang, t } from './i18n';
import { currentHash, go } from './router';
import { state, type SaveStatus } from './state';

export interface Progress {
  current: number;
  total: number;
  label: string;
}

export interface PageOptions {
  title: string;
  /** Small line above the title, e.g. the test topic. */
  kicker?: string;
  /** Shown above the title, e.g. "Message 3 of 10". */
  progress?: Progress;
  body: (Node | null | false)[];
  nav?: (Node | null | false)[];
  /** Hide the "Take a break" button (on the welcome and break screens). */
  hideStop?: boolean;
  /** Page width / layout: 'narrow' (forms, text), 'stage' (phone + side column), 'home'. */
  variant?: 'narrow' | 'stage' | 'home';
}

type Focus = { focusLang?: boolean; focusId?: string };
let rerender: (opts?: Focus) => void = () => {};

export function setRerender(fn: typeof rerender): void {
  rerender = fn;
}

export function button(
  label: string,
  onClick: () => void,
  opts: { variant?: 'primary' | 'secondary' | 'quiet'; small?: boolean; iconName?: IconName; iconAfter?: boolean; attrs?: Record<string, string>; extraClass?: string } = {},
): HTMLButtonElement {
  const cls = ['btn', opts.variant === 'secondary' ? 'btn--secondary' : opts.variant === 'quiet' ? 'btn--quiet' : '', opts.small ? 'btn--small' : '', opts.extraClass ?? '']
    .filter(Boolean)
    .join(' ');
  const ic = opts.iconName ? icon(opts.iconName, opts.small ? 24 : 28) : null;
  return h(
    'button',
    { type: 'button', class: cls, onclick: onClick, ...(opts.attrs ?? {}) },
    !opts.iconAfter && ic,
    h('span', null, label),
    opts.iconAfter && ic,
  );
}

export function backButton(onClick: () => void, label = t('nav.back')): HTMLButtonElement {
  return button(label, onClick, { variant: 'secondary', iconName: 'arrowLeft' });
}

export function nextButton(onClick: () => void, label = t('nav.next')): HTMLButtonElement {
  return button(label, onClick, { iconName: 'arrowRight', iconAfter: true, extraClass: 'btn--forward' });
}

/** The brand mark: a shield with a speech-bubble cut-out (messages and calls). */
function brandMark(): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 32 32');
  svg.setAttribute('width', '36');
  svg.setAttribute('height', '36');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.setAttribute('class', 'brand__mark');
  const shield = document.createElementNS(ns, 'path');
  shield.setAttribute('d', 'M16 2.5l11 4.2v8c0 7-4.6 12-11 14.8C9.6 26.7 5 21.7 5 14.7v-8z');
  shield.setAttribute('class', 'brand__shield');
  const bubble = document.createElementNS(ns, 'path');
  bubble.setAttribute('d', 'M10.5 10.5h11v7.5h-6l-3.5 3v-3h-1.5z');
  bubble.setAttribute('class', 'brand__bubble');
  svg.append(shield, bubble);
  return svg;
}

function header(hideStop: boolean): HTMLElement {
  const target = otherLang();
  const langBtn = h(
    'button',
    {
      type: 'button',
      class: 'btn btn--quiet btn--small',
      lang: target,
      'aria-label': t('lang.switchAria'),
      'data-lang-toggle': true,
      onclick: () => {
        setLang(target);
        rerender({ focusLang: true });
      },
    },
    icon('globe', 24),
    h('span', { class: 'hide-narrow' }, t('lang.switch')),
    h('span', { class: 'show-narrow', 'aria-hidden': 'true' }, target.toUpperCase()),
  );

  const stopBtn = hideStop
    ? null
    : button(t('header.stop'), () => go(`/stop?from=${encodeURIComponent(currentHash())}`), { variant: 'quiet', small: true, iconName: 'pause', attrs: { 'data-stop': '' } });

  return h(
    'header',
    { class: 'site-header' },
    h(
      'div',
      { class: 'site-header__inner' },
      h(
        'a',
        { class: 'brand', href: state.participant ? '#/hub' : '#/' },
        brandMark(),
        h('span', { class: 'brand__name' }, t('app.name')),
      ),
      h('div', { class: 'header-actions' }, stopBtn, langBtn),
    ),
  );
}

function footer(): HTMLElement {
  return h('footer', { class: 'site-footer' }, h('div', { class: 'site-footer__inner' }, h('p', null, t('footer.text'))));
}

/** Progress as a row of segments (one per step) when there are few steps, else a bar. */
export function progressBlock(p: Progress): HTMLElement {
  const segments =
    p.total <= 12
      ? h(
          'span',
          { class: 'progress__segments', 'aria-hidden': 'true' },
          Array.from({ length: p.total }, (_, i) => h('span', { class: `seg${i < p.current - 1 ? ' seg--done' : i === p.current - 1 ? ' seg--now' : ''}` })),
        )
      : h('span', { class: 'progress-bar', 'aria-hidden': 'true' }, h('span', { class: 'progress-bar__fill', style: `width: ${Math.round((p.current / p.total) * 100)}%` }));
  return h('div', { class: 'progress' }, h('p', { class: 'progress__label' }, p.label), segments);
}

/** Render a full page into #app and move focus to its heading. */
export function renderPage(opts: PageOptions, focus: Focus = {}): void {
  const app = document.getElementById('app')!;
  clear(app);
  const h1 = h('h1', { tabindex: '-1', id: 'page-title' }, opts.title);
  const main = h(
    'main',
    { id: 'main', class: `page page--${opts.variant ?? 'narrow'}`, tabindex: '-1' },
    h(
      'div',
      { class: 'page__head' },
      opts.progress ? progressBlock(opts.progress) : null,
      opts.kicker ? h('p', { class: 'kicker' }, opts.kicker) : null,
      h1,
    ),
    ...opts.body,
    opts.nav && opts.nav.some(Boolean) ? h('nav', { class: 'nav-row', 'aria-label': t('nav.aria') }, ...opts.nav) : null,
  );
  app.append(header(opts.hideStop ?? false), main, footer());

  document.title = [opts.progress?.label, opts.title, t('app.name')].filter(Boolean).join(' – ');
  document.documentElement.lang = getLang();
  const skip = document.querySelector('.skip-link');
  if (skip) skip.textContent = t('skip');

  const focusTarget = focus.focusId ? document.getElementById(focus.focusId) : null;
  if (focus.focusLang) {
    (app.querySelector('[data-lang-toggle]') as HTMLElement | null)?.focus();
  } else if (focusTarget) {
    focusLater(focusTarget);
  } else {
    window.scrollTo(0, 0);
    h1.focus({ preventScroll: true });
  }
}

export const reducedMotion = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Move focus to an element after an in-page update (e.g. feedback appearing). */
export function focusLater(el: HTMLElement): void {
  requestAnimationFrame(() => {
    el.focus({ preventScroll: true });
    el.scrollIntoView({ block: 'start', behavior: reducedMotion() ? 'auto' : 'smooth' });
  });
}

/** Re-render the current screen (after a state change), optionally focusing an element. */
export function refresh(focus: { focusId?: string } = {}): void {
  rerender(focus);
}

/** A verdict badge: icon + text label + colour, so colour is never the only cue. */
export function verdictBadge(kind: 'safe' | 'danger', label: string): HTMLElement {
  return h('span', { class: `badge badge--${kind}` }, icon(kind === 'safe' ? 'check' : 'warning', 26), h('span', null, label));
}

/** "Saving… / Saved / Could not save [Try again]" line for a finished activity. */
export function saveLine(status: SaveStatus | undefined, retry: () => void): HTMLElement {
  const s = status ?? 'sending';
  return h(
    'div',
    { class: `save save--${s}` },
    h(
      'p',
      { role: 'status', 'aria-live': 'polite' },
      icon(s === 'saved' ? 'checkCircle' : s === 'failed' ? 'warning' : 'info', 26),
      h('span', null, t(`save.${s}`)),
    ),
    s === 'failed' ? button(t('save.retry'), retry, { variant: 'secondary', small: true }) : null,
  );
}

/** A big tappable row used in menus: icon, title, one muted line, status on the right. */
export function menuRow(opts: { icon: IconName; title: string; meta?: string; status?: 'done' | 'progress' | 'todo'; statusText?: string; onClick: () => void; attrs?: Record<string, string> }): HTMLElement {
  return h(
    'li',
    null,
    h(
      'button',
      { type: 'button', class: `row row--${opts.status ?? 'todo'}`, onclick: opts.onClick, ...(opts.attrs ?? {}) },
      h('span', { class: 'row__icon' }, icon(opts.icon, 30)),
      h('span', { class: 'row__text' }, h('span', { class: 'row__title' }, opts.title), opts.meta ? h('span', { class: 'row__meta' }, opts.meta) : null),
      opts.statusText
        ? h('span', { class: 'row__status' }, opts.status === 'done' ? icon('checkCircle', 26) : null, h('span', null, opts.statusText))
        : null,
      h('span', { class: 'row__chevron' }, icon('chevronRight', 26)),
    ),
  );
}
