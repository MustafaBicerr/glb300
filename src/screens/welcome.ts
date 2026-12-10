import { h } from '../dom';
import { icon } from '../icons';
import { t, tList } from '../i18n';
import { nextButton, renderPage } from '../layout';
import { go } from '../router';
import type { RenderFocus } from '../main';

export function welcomeScreen(focus: RenderFocus): void {
  renderPage(
    {
      title: t('welcome.title'),
      hideStop: true,
      body: [
        h('p', { class: 'lead' }, t('welcome.intro')),
        h('p', null, t('welcome.how')),
        h(
          'section',
          { class: 'note', 'aria-labelledby': 'safe-title' },
          h('h2', { id: 'safe-title' }, t('welcome.safe.title')),
          h('ul', null, tList('welcome.safe').map((s) => h('li', null, s))),
        ),
        h('p', null, h('span', { class: 'inline-icon' }, icon('info', 24)), ' ', t('welcome.disclaimer')),
      ],
      nav: [h('span'), nextButton(() => go('/modules'), t('welcome.start'))],
    },
    focus,
  );
}
