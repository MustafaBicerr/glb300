/**
 * Session state, held in memory only. Nothing is written to cookies or
 * localStorage; closing or reloading the tab clears it (the person signs up
 * again and the panel matches both visits by name).
 */
export interface CallStep {
  node: string;
  choice: number;
}

export type Gender = 'female' | 'male' | 'na';

export interface Participant {
  /** Issued by the server at sign-up; sent with every result. */
  id: string;
  firstName: string;
  lastName: string;
  gender: Gender;
  age: number;
}

export type SaveStatus = 'sending' | 'saved' | 'failed';
export type Phase = 'pre' | 'post';
export type FeedbackValue = 'yes' | 'partly' | 'no';

export const state = {
  participant: undefined as Participant | undefined,
  /** For each SMS (by index): the user's answer, true = "suspicious". */
  smsAnswers: [] as (boolean | undefined)[],
  /** Choices made so far, per phone-call scenario id. */
  callPaths: {} as Record<string, CallStep[]>,
  /** Test answers per form id: question index -> option id. */
  testAnswers: {} as Record<string, (string | undefined)[]>,
  /** Finished activities in this visit, e.g. "sms", "call:call-02", "test:messages:pre". */
  done: new Set<string>(),
  /** Whether a finished activity has reached the server, by the same keys as `done`. */
  saveStatus: {} as Record<string, SaveStatus | undefined>,
  feedback: { answers: {} as Record<string, FeedbackValue | undefined>, comment: '' },
  /** Sound on/off for the phone-call voice. */
  soundOn: true,
};

/** Tests taken before any practice module are pre-tests; after one, post-tests (the server applies the same rule). */
export function currentPhase(): Phase {
  for (const k of state.done) if (k === 'sms' || k.startsWith('call:')) return 'post';
  return 'pre';
}

export function resetSms(): void {
  state.smsAnswers = [];
}

export function resetCall(id: string): void {
  state.callPaths[id] = [];
}

export function resetTest(formId: string): void {
  delete state.testAnswers[formId];
}
