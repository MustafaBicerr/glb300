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
  /** Short name shown in the list of calls, e.g. "Bankadan arıyoruz". */
  title: Localized;
  /** One line: what this call is about. */
  topic: Localized;
  /** Who the caller claims to be (shown on the intro screen). */
  persona: Localized;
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
 * A test form built around one topic. The answer key is never in this file:
 * only the server scores, with data/answer-keys.json on the server (never in git). Each form is taken once
 * before the practice modules (pre-test) and once after them (post-test).
 */
export interface TestForm {
  id: string;
  status: ContentStatus;
  title: Localized;
  description: Localized;
  questions: TestQuestion[];
}

export type UiStrings = Record<string, string>;

export function isDecisionNode(node: CallNode): node is CallDecisionNode {
  return 'choices' in node;
}
