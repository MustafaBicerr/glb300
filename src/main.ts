import '@fontsource/atkinson-hyperlegible-next/400.css';
import '@fontsource/atkinson-hyperlegible-next/700.css';
import './styles/app.css';
import { contentErrors } from './content';
import { stopAudio } from './audio';
import { setLang, DEFAULT_LANG } from './i18n';
import { setRerender } from './layout';
import { currentRoute, redirect } from './router';
import { state } from './state';
import { welcomeScreen } from './screens/welcome';
import { startScreen } from './screens/start';
import { hubScreen } from './screens/hub';
import { stopScreen } from './screens/stop';
import { smsScreen } from './screens/sms';
import { callScreen, callsScreen } from './screens/calls';
import { testScreen } from './screens/test';
import { feedbackScreen } from './screens/feedback';
import { contentErrorScreen, notFoundScreen } from './screens/errors';

export type RenderFocus = { focusLang?: boolean; focusId?: string };

/** Screens anyone can open; everything else needs the sign-up first. */
const OPEN = new Set([undefined, 'start', 'stop']);

function render(focus: RenderFocus = {}): void {
  stopAudio();
  if (contentErrors.length) {
    contentErrorScreen(contentErrors, focus);
    return;
  }
  const route = currentRoute();
  const [section] = route.path;
  if (!OPEN.has(section) && !state.participant) return redirect('/start');
  switch (section) {
    case undefined:
      return welcomeScreen(focus);
    case 'start':
      return startScreen(focus);
    case 'hub':
      return hubScreen(focus);
    case 'sms':
      return smsScreen(route, focus);
    case 'calls':
      return callsScreen(focus);
    case 'call':
      return callScreen(route, focus);
    case 'test':
      return testScreen(route, focus);
    case 'feedback':
      return feedbackScreen(route, focus);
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
