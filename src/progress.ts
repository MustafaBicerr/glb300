import type { ModuleSummary } from './api';
import { call, sms } from './content';
import { state } from './state';
import { isDecisionNode } from './types';

/**
 * How the person did in the two modules this session (counts only, no text).
 * Returned only when both modules were finished in this browser tab.
 */
export function moduleSummary(): ModuleSummary | null {
  const scenario = call;
  if (!sms || !scenario) return null;
  const smsTotal = sms.items.length;
  const answered = sms.items.every((_, i) => state.smsAnswers[i] !== undefined);
  if (!answered) return null;
  const smsCorrect = sms.items.filter((item, i) => state.smsAnswers[i] === item.isSuspicious).length;

  const path = state.callPath;
  if (path.length === 0) return null;
  const last = path[path.length - 1];
  const lastNode = scenario.nodes[last.node];
  if (!isDecisionNode(lastNode)) return null;
  const after = scenario.nodes[lastNode.choices[last.choice].next];
  if (isDecisionNode(after)) return null;
  const callSafe = path.filter((s) => {
    const n = scenario.nodes[s.node];
    return isDecisionNode(n) && n.choices[s.choice].safe;
  }).length;

  return { smsCorrect, smsTotal, callSafe, callTotal: path.length };
}
