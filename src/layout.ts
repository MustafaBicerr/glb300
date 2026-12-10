import { h, clear } from './dom';
import { icon } from './icons';
import { getLang, otherLang, setLang, t } from './i18n';
import { currentHash, go } from './router';
import { hasDraftContent } from './content';

export interface Progress {
  current: number;
  total: number;
  label: string;
}

export interface PageOptions {
  title: string;
  /** Shown above the title, e.g. "Message 3 of 10". */
  progress?: Progress;
  body: (Node | null | false)[];
  nav?: (Node | null | false)[];
  /** Hide the "Take a break" button (on the welcome and break screens). */
  hideStop?: boolean;
}

let rerender: (opts?: { focusLang?: boolean; focusId?: string }) => void = () => {};

export function setRerender(fn: typeof rerender): void {
  rerender = fn;
}

export function button(
  label: string,
  onClick: () => void,
  opts: { variant?: 'primary' | 'secondary'; small?: boolean; iconName?: Parameters<typeof icon>[0]; iconAfter?: boolean; attrs?: Record<string, string> } = {},
): HTMLButtonElement {
  const cls = ['btn', opts.variant === 'secondary' ? 'btn--secondary' : '', opts.small ? 'btn--small' : ''].filter(Boolean).join(' ');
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
  return button(label, onClick, { iconName: 'arrowRight', iconAfter: true });
}

function header(hideStop: boolean): HTMLElement {
  const target = otherLang();
  const langBtn = h(
    'button',
    {
      type: 'button',
      class: 'btn btn--secondary btn--small',
      lang: target,
      'aria-label': t('lang.switchAria'),
      'data-lang-toggle': true,
      onclick: () => {
        setLang(target);
        rerender({ focusLang: true });
      },
    },
    icon('globe', 24),
    h('span', null, t('lang.switch')),
  );

  const stopBtn = hideStop
    ? null
    : button(t('header.stop'), () => go(`/stop?from=${encodeURIComponent(currentHash())}`), {
        variant: 'secondary',
        small: true,
        iconName: 'pause',
      });

  return h(
    'header',
    { class: 'site-header' },
    h(
      'div',
      { class: 'site-header__inner' },
      h('div', { class: 'brand' }, icon('shield', 32), h('span', null, t('app.name'))),
      h('div', { class: 'header-actions' }, stopBtn, langBtn),
    ),
  );
}

function footer(): HTMLElement {
  return h(
    'footer',
    { class: 'site-footer' },
    h(
      'div',
      { class: 'site-footer__inner' },
      h('p', null, t('footer.text')),
      hasDraftContent() ? h('p', null, t('footer.draft')) : null,
    ),
  );
}

export function progressBlock(p: Progress): HTMLElement[] {
  const pct = Math.round((p.current / p.total) * 100);
  return [
    h('p', { class: 'progress' }, p.label),
    h(
      'span',
      { class: 'progress-bar', 'aria-hidden': 'true' },
      h('span', { class: 'progress-bar__fill', style: `width: ${pct}%` }),
    ),
  ];
}

/** Render a full page into #app and move focus to its heading. */
export function renderPage(opts: PageOptions, focus: { focusLang?: boolean; focusId?: string } = {}): void {
  const app = document.getElementById('app')!;
  clear(app);
  const h1 = h('h1', { tabindex: '-1', id: 'page-title' }, opts.title);
  const main = h(
    'main',
    { id: 'main', class: 'page', tabindex: '-1' },
    opts.progress ? progressBlock(opts.progress) : null,
    h1,
    ...opts.body,
    opts.nav && opts.nav.length ? h('nav', { class: 'nav-row', 'aria-label': t('nav.aria') }, ...opts.nav) : null,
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

/** Move focus to an element after an in-page update (e.g. feedback appearing). */
export function focusLater(el: HTMLElement): void {
  requestAnimationFrame(() => {
    el.focus({ preventScroll: true });
    el.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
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
