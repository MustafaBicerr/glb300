/**
 * Saving finished activities. Each finished test, SMS round, phone call or
 * feedback form is sent once to our own server (src/api.ts). The status is
 * kept per activity so the screen can show "saving / saved / try again".
 */
import { sendResult, type ResultKind } from './api';
import { currentRoute } from './router';
import { refresh } from './layout';
import { state } from './state';

const payloads: Record<string, { kind: ResultKind; activityId: string; answers: unknown; route: string }> = {};

/** Send a finished activity, unless it is already on its way or saved. */
export function record(key: string, kind: ResultKind, activityId: string, answers: unknown): void {
  const p = state.participant;
  state.done.add(key);
  if (!p) return;
  if (state.saveStatus[key]) return; // sending, saved, or failed (then only "Try again" sends it)
  const route = currentRoute().path.join('/');
  payloads[key] = { kind, activityId, answers, route };
  state.saveStatus[key] = 'sending';
  void sendResult(p.id, kind, activityId, answers).then((ok) => {
    state.saveStatus[key] = ok ? 'saved' : 'failed';
    if (currentRoute().path.join('/') === route) refresh();
  });
}

/** Send again after a failure. */
export function retry(key: string): void {
  const p = payloads[key];
  if (!p) return;
  delete state.saveStatus[key];
  record(key, p.kind, p.activityId, p.answers);
  refresh();
}

/** Forget the save status so the next completion is sent as a new attempt ("done" stays). */
export function forget(key: string): void {
  delete state.saveStatus[key];
}
