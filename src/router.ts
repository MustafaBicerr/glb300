/**
 * Hash router: #/ , #/modules , #/sms/3 ... The browser's own Back button
 * works as expected, and the site needs no server-side routing.
 */
export interface Route {
  path: string[];
  query: URLSearchParams;
}

export function currentRoute(): Route {
  const raw = location.hash.replace(/^#\/?/, '');
  const [p, q = ''] = raw.split('?');
  return { path: p.split('/').filter(Boolean), query: new URLSearchParams(q) };
}

export function currentHash(): string {
  return location.hash.replace(/^#/, '') || '/';
}

export function go(path: string): void {
  const target = `#${path.startsWith('/') ? path : `/${path}`}`;
  if (location.hash === target) window.dispatchEvent(new HashChangeEvent('hashchange'));
  else location.hash = target;
}

/** Replace the current entry (used for redirects, so Back does not loop). */
export function redirect(path: string): void {
  history.replaceState(null, '', `#${path}`);
  window.dispatchEvent(new HashChangeEvent('hashchange'));
}
