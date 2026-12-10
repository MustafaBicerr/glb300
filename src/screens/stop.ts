import { h } from '../dom';
import { t } from '../i18n';
import { button, renderPage } from '../layout';
import { go, type Route } from '../router';
import type { RenderFocus } from '../main';

/** "Take a break" screen: reachable from every page, keeps progress in memory. */
export function stopScreen(route: Route, focus: RenderFocus): void {
  const from = route.query.get('from');
  const safeFrom = from && from.startsWith('/') && !from.startsWith('/stop') ? from : null;
  renderPage(
    {
      title: t('stop.title'),
      hideStop: true,
      body: [h('p', { class: 'lead' }, t('stop.text')), h('p', null, t('stop.text2'))],
      nav: [
        button(t('stop.home'), () => go('/'), { variant: 'secondary', iconName: 'home' }),
        safeFrom ? button(t('stop.resume'), () => go(safeFrom), { iconName: 'arrowRight', iconAfter: true }) : null,
      ],
    },
    focus,
  );
}
