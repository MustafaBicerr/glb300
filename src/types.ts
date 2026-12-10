export const LANGS = ['tr', 'en'] as const;
export type Lang = (typeof LANGS)[number];

/** A text that exists in every interface language. */
export type Localized = Record<Lang, string>;

export type ContentStatus = 'draft' | 'reviewed';

export interface SmsItem {
  id: string;
  status: ContentStatus;
  isSuspicious: boolean;
  type: string;
  sender: Localized;
  text: Localized;
  warningSigns: Localized[];
  feedbackCorrect: Localized;
  feedbackIncorrect: Localized;
  safeAction: Localized;
}

export interface SmsModule {
  status: ContentStatus;
  /** Short, encouraging points shown on the end-of-module summary. */
  recap: Localized[];
  items: SmsItem[];
}

export interface CallChoice {
  label: Localized;
  safe: boolean;
  feedback: Localized;
  next: string;
}

export interface CallDecisionNode {
  speaker: 'caller';
  text: Localized;
  choices: CallChoice[];
}

export interface CallEndNode {
  summary: Localized;
}

export type CallNode = CallDecisionNode | CallEndNode;

export interface CallScenario {
  id: string;
  status: ContentStatus;
  callerName: Localized;
  callerNumber: string;
  start: string;
  nodes: Record<string, CallNode>;
  /** Short, encouraging points shown on the end-of-module summary. */
  recap: Localized[];
}

export interface TestOption {
  id: string;
  label: Localized;
}

export interface TestQuestion {
  id: string;
  text: Localized;
  options: TestOption[];
}

/**
 * Pre/post-test form. Deliberately has no answer key: the product never
 * scores the test. Answers are shown to the facilitator at the end and are
 * not stored or sent anywhere (see docs/decisions.md).
 */
export interface TestForm {
  id: string;
  status: ContentStatus;
  title: Localized;
  questions: TestQuestion[];
}

export type UiStrings = Record<string, string>;

export function isDecisionNode(node: CallNode): node is CallDecisionNode {
  return 'choices' in node;
}
