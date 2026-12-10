/**
 * Session state, held in memory only. Nothing is written to cookies,
 * localStorage or any server; closing or reloading the tab clears it.
 */
export interface CallStep {
  node: string;
  choice: number;
}

export const state = {
  /** For each SMS (by index): the user's answer, true = "suspicious". */
  smsAnswers: [] as (boolean | undefined)[],
  /** The choices made so far in the phone-call scenario, in order. */
  callPath: [] as CallStep[],
  /** Test answers per form id: question index -> option id. */
  testAnswers: {} as Record<string, (string | undefined)[]>,
};

export function resetSms(): void {
  state.smsAnswers = [];
}

export function resetCall(): void {
  state.callPath = [];
}

export function resetTest(formId: string): void {
  delete state.testAnswers[formId];
}
