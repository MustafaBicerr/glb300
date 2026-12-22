import { h } from '../dom';
import { icon } from '../icons';
import { t } from '../i18n';
import { nextButton, renderPage } from '../layout';
import { go } from '../router';
import { smsPhone, stamp } from '../phone';
import { state } from '../state';
import type { RenderFocus } from '../main';

/** Home: the headline, one demo message that gets stamped "Suspicious", and the four steps. */
export function welcomeScreen(focus: RenderFocus): void {
  const steps = [1, 2, 3, 4].map((n) => t(`welcome.steps.${n}`));
  renderPage(
    {
      title: t('welcome.title'),
      hideStop: true,
      variant: 'home',
      body: [
        h('p', { class: 'lead' }, t('welcome.lead')),
        h(
          'div',
          { class: 'home__demo', 'aria-hidden': 'true' },
          smsPhone({ sender: t('welcome.demo.sender'), text: t('welcome.demo.text'), note: t('sms.fictional'), stamp: stamp('danger', t('sms.suspicious')), id: 'demo-sender', demo: true }),
        ),
        h(
          'div',
          { class: 'home__cta' },
          nextButton(() => go(state.participant ? '/hub' : '/start'), t('welcome.start')),
        ),
        h('ul', { class: 'assure' }, [1, 2, 3].map((n) => h('li', null, icon('checkCircle', 28), h('span', null, t(`welcome.safe.${n}`))))),
        h(
          'section',
          { class: 'home__steps', 'aria-labelledby': 'steps-title' },
          h('h2', { id: 'steps-title' }, t('welcome.steps.title')),
          h('ol', { class: 'steps' }, steps.map((s) => h('li', null, h('span', null, s)))),
        ),
        h('p', { class: 'fine' }, icon('info', 24), h('span', null, t('welcome.disclaimer'))),
      ],
    },
    focus,
  );
}
