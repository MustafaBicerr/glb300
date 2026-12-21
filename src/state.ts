/**
 * Session state, held in memory only. Nothing is written to cookies or
 * localStorage; closing or reloading the tab clears it. The only thing that
 * leaves the browser is a finished test form (see src/api.ts).
 */
export interface CallStep {
  node: string;
  choice: number;
}

import type { Participant } from './api';

export type SaveStatus = 'sending' | 'saved' | 'failed';

export const state = {
  /** For each SMS (by index): the user's answer, true = "suspicious". */
  smsAnswers: [] as (boolean | undefined)[],
  /** The choices made so far in the phone-call scenario, in order. */
  callPath: [] as CallStep[],
  /** Test answers per form id: question index -> option id. */
  testAnswers: {} as Record<string, (string | undefined)[]>,
  /** Details typed at the start of a test form (per form). Cleared when the form is finished. */
  participants: {} as Record<string, Participant | undefined>,
  /** Whether a finished form has reached the server. */
  saveStatus: {} as Record<string, SaveStatus | undefined>,
  /** Sound on/off for the phone-call voice. */
  soundOn: true,
};

export function resetSms(): void {
  state.smsAnswers = [];
}

export function resetCall(): void {
  state.callPath = [];
}

export function resetTest(formId: string): void {
  delete state.testAnswers[formId];
  delete state.participants[formId];
  delete state.saveStatus[formId];
}
