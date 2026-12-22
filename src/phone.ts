/**
 * The phone drawn on screen: a message thread for SMS and an in-call screen
 * for phone calls. Purely visual containers; all text inside is real text
 * (readable by screen readers, zoomable), never an image.
 */
import { h } from './dom';
import { icon } from './icons';
import { t } from './i18n';

const FAKE_LINK = /([a-z0-9-]+(?:\.[a-z0-9-]+)*\.example(?:\/[^\s]*)?)/gi;
export const FAKE_LINK_TEST = /\.example\b/i;

/** Message text with .example addresses styled like links (they are plain text and do nothing). */
export function messageText(text: string): (Node | string)[] {
  return text.split(FAKE_LINK).map((part, i) => (i % 2 === 1 ? h('span', { class: 'fake-link' }, part) : part));
}

function initials(name: string): string {
  const letters = name
    .replace(/[^\p{L}\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toLocaleUpperCase());
  return letters.join('') || '?';
}

/** The verdict stamp that lands on a message once the person has answered. */
export function stamp(kind: 'safe' | 'danger', label: string): HTMLElement {
  return h('span', { class: `stamp stamp--${kind}`, 'aria-hidden': 'true' }, icon(kind === 'safe' ? 'check' : 'warning', 28), h('span', null, label));
}

export function smsPhone(opts: { sender: string; text: string; note: string; stamp?: HTMLElement | null; id?: string; demo?: boolean }): HTMLElement {
  return h(
    'figure',
    { class: `phone${opts.demo ? ' phone--demo' : ''}`, 'aria-labelledby': opts.id ?? 'sms-sender' },
    h(
      'div',
      { class: 'phone__screen' },
      h(
        'div',
        { class: 'phone__top' },
        h('span', { class: 'phone__avatar', 'aria-hidden': 'true' }, initials(opts.sender)),
        h('span', { class: 'phone__who' }, h('span', { class: 'visually-hidden' }, `${t('sms.from')}: `), h('span', { class: 'phone__sender', id: opts.id ?? 'sms-sender' }, opts.sender)),
      ),
      h(
        'div',
        { class: 'phone__thread' },
        h('span', { class: 'phone__time', 'aria-hidden': 'true' }, t('sms.now')),
        h('blockquote', { class: 'bubble bubble--in' }, h('p', null, ...messageText(opts.text)), opts.stamp ?? null),
      ),
    ),
    h('figcaption', { class: 'phone__note' }, opts.note),
  );
}

export function callPhone(opts: { name: string; number: string; status: string; text: string; live: boolean; controls: HTMLElement }): HTMLElement {
  return h(
    'figure',
    { class: `phone phone--call${opts.live ? ' is-live' : ''}`, 'aria-labelledby': 'caller-name' },
    h(
      'div',
      { class: 'phone__screen' },
      h(
        'div',
        { class: 'call__head' },
        h('span', { class: 'call__status' }, opts.status),
        h('span', { class: 'call__avatar', 'aria-hidden': 'true' }, h('span', { class: 'call__ring' }), h('span', { class: 'call__ring call__ring--2' }), icon('user', 44)),
        h('span', { class: 'call__name', id: 'caller-name' }, opts.name),
        h('span', { class: 'call__number' }, opts.number),
        h('span', { class: 'wave', 'aria-hidden': 'true' }, Array.from({ length: 9 }, () => h('span'))),
      ),
      h('div', { class: 'call__body' }, h('p', { class: 'visually-hidden' }, t('call.callerSays')), h('blockquote', { class: 'bubble bubble--call' }, h('p', null, opts.text))),
      opts.controls,
    ),
    h('figcaption', { class: 'phone__note' }, t('call.fictional')),
  );
}
