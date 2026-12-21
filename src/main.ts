import './styles/app.css';
import { contentErrors } from './content';
import { stopAudio } from './audio';
import { setLang, DEFAULT_LANG } from './i18n';
import { setRerender } from './layout';
import { currentRoute } from './router';
import { welcomeScreen } from './screens/welcome';
import { modulesScreen } from './screens/modules';
import { stopScreen } from './screens/stop';
import { smsScreen } from './screens/sms';
import { callScreen } from './screens/call';
import { testScreen } from './screens/test';
import { contentErrorScreen, notFoundScreen } from './screens/errors';

export type RenderFocus = { focusLang?: boolean; focusId?: string };

function render(focus: RenderFocus = {}): void {
  stopAudio();
  if (contentErrors.length) {
    contentErrorScreen(contentErrors, focus);
    return;
  }
  const route = currentRoute();
  const [section] = route.path;
  switch (section) {
    case undefined:
      return welcomeScreen(focus);
    case 'modules':
      return modulesScreen(focus);
    case 'sms':
      return smsScreen(route, focus);
    case 'call':
      return callScreen(route, focus);
    case 'test':
      return testScreen(route, focus);
    case 'stop':
      return stopScreen(route, focus);
    default:
      return notFoundScreen(focus);
  }
}

setLang(DEFAULT_LANG);
setRerender(render);
window.addEventListener('hashchange', () => render());
render();
