import { h } from '../dom';
import { t } from '../i18n';
import { button, renderPage } from '../layout';
import { go } from '../router';
import type { RenderFocus } from '../main';

export function notFoundScreen(focus: RenderFocus): void {
  renderPage(
    {
      title: t('notFound.title'),
      body: [h('p', null, t('notFound.text'))],
      nav: [button(t('nav.home'), () => go('/'), { iconName: 'home' })],
    },
    focus,
  );
}

/** Shown only when a content file has mistakes (normally caught by `npm test`). */
export function contentErrorScreen(errors: readonly string[], focus: RenderFocus): void {
  renderPage(
    {
      title: t('contentError.title'),
      hideStop: true,
      body: [h('p', null, t('contentError.text')), h('ul', null, errors.map((e) => h('li', null, e)))],
    },
    focus,
  );
}
