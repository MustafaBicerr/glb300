import { h } from '../dom';
import { icon, type IconName } from '../icons';
import { t } from '../i18n';
import { backButton, button, renderPage } from '../layout';
import { go } from '../router';
import { call, sms, testForms } from '../content';
import type { RenderFocus } from '../main';

function moduleCard(id: string, iconName: IconName, title: string, desc: string, cta: string, path: string): HTMLElement {
  return h(
    'section',
    { class: 'card module-card', 'aria-labelledby': `${id}-title` },
    h('h2', { id: `${id}-title` }, icon(iconName, 32), h('span', null, title)),
    h('p', null, desc),
    button(cta, () => go(path), { iconName: 'arrowRight', iconAfter: true, attrs: { 'aria-describedby': `${id}-title` } }),
  );
}

export function modulesScreen(focus: RenderFocus): void {
  renderPage(
    {
      title: t('modules.title'),
      body: [
        h('p', null, t('modules.intro')),
        h(
          'div',
          { class: 'module-cards' },
          sms ? moduleCard('mod-sms', 'message', t('modules.sms.title'), t('modules.sms.desc', { n: sms.items.length }), t('modules.sms.cta'), '/sms') : null,
          call ? moduleCard('mod-call', 'phone', t('modules.call.title'), t('modules.call.desc'), t('modules.call.cta'), '/call') : null,
        ),
        testForms.length
          ? h(
              'section',
              { class: 'card module-card', 'aria-labelledby': 'mod-test-title' },
              h('h2', { id: 'mod-test-title' }, icon('clipboard', 32), h('span', null, t('modules.test.title'))),
              h('p', null, t('modules.test.desc')),
              button(t('modules.test.cta'), () => go('/test'), { variant: 'secondary', iconName: 'arrowRight', iconAfter: true }),
            )
          : null,
      ],
      nav: [backButton(() => go('/'))],
    },
    focus,
  );
}
