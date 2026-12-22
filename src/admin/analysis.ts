/**
 * Statistics for the results panel. Pure functions, no network.
 *
 * The "analysis summary" comes from fixed statistical rules, not from an AI
 * service: nothing a participant typed is sent anywhere. Each sentence says how
 * many people it rests on, and says plainly when a group is too small to
 * compare. It measures wrong answers in the test, not how likely someone is to
 * be defrauded in real life.
 */
export type Gender = 'female' | 'male' | 'na';
export type Phase = 'pre' | 'post';
export type Kind = 'test' | 'sms' | 'call' | 'feedback';

export interface Result {
  id: number;
  createdAt: string;
  kind: Kind;
  activityId: string;
  phase: Phase | null;
  answers: unknown;
  score: number | null;
  total: number | null;
  /** tests only: right or wrong per question id */
  correct?: Record<string, boolean>;
}

export interface Participant {
  id: string;
  createdAt: string;
  firstName: string;
  lastName: string;
  personKey: string;
  gender: Gender;
  age: number;
  results: Result[];
}

export interface Filters {
  gender: 'all' | Gender;
  ageMin: number | null;
  ageMax: number | null;
  q: string;
}

export const noFilters: Filters = { gender: 'all', ageMin: null, ageMax: null, q: '' };

export const TARGET_GAIN = 2; // proposal: on average at least +2 correct answers out of 10
export const MIN_GROUP = 5; // fewest people per group before two groups are compared
export const AGE_SPLIT = 70;

/**
 * One person, matched by name across sign-ups (someone who signs up again on
 * the post-test day is still one person). The newest result of each kind counts.
 */
export interface Person {
  key: string;
  name: string;
  gender: Gender;
  age: number;
  firstSeen: string;
  participants: Participant[];
  results: Result[];
  /** newest test result per form id */
  pre: Record<string, Result>;
  post: Record<string, Result>;
  sms: Result | null;
  /** newest result per call scenario id */
  calls: Record<string, Result>;
  feedback: Result | null;
  /** average of (post − pre) over the forms this person finished twice */
  gain: number | null;
  /** number of forms with both a pre and a post result */
  pairs: number;
}

const lower = (s: string) => s.toLocaleLowerCase('tr-TR');
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const variance = (xs: number[]) => {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  return xs.reduce((a, b) => a + (b - m) ** 2, 0) / (xs.length - 1);
};

export const fmt = (n: number, digits = 1): string => n.toLocaleString('tr-TR', { maximumFractionDigits: digits });
export const signed = (n: number, digits = 1): string => `${n > 0 ? '+' : ''}${fmt(n, digits)}`;

export function applyFilters(list: Participant[], f: Filters): Participant[] {
  const q = lower(f.q.trim());
  return list.filter(
    (p) =>
      (f.gender === 'all' || p.gender === f.gender) &&
      (f.ageMin === null || p.age >= f.ageMin) &&
      (f.ageMax === null || p.age <= f.ageMax) &&
      (!q || lower(`${p.firstName} ${p.lastName}`).includes(q)),
  );
}

function newestBy(results: Result[], keyOf: (r: Result) => string | null): Record<string, Result> {
  const out: Record<string, Result> = {};
  for (const r of results) {
    const k = keyOf(r);
    if (k !== null && (!out[k] || out[k].id < r.id)) out[k] = r;
  }
  return out;
}

export function groupPeople(list: Participant[]): Person[] {
  const byKey = new Map<string, Participant[]>();
  for (const p of list) byKey.set(p.personKey, [...(byKey.get(p.personKey) ?? []), p]);
  const people: Person[] = [];
  for (const [key, ps] of byKey) {
    const sorted = [...ps].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    const latest = sorted[sorted.length - 1];
    const results = ps.flatMap((p) => p.results).sort((a, b) => a.id - b.id);
    const tests = results.filter((r) => r.kind === 'test' && r.score !== null);
    const pre = newestBy(tests, (r) => (r.phase === 'pre' ? r.activityId : null));
    const post = newestBy(tests, (r) => (r.phase === 'post' ? r.activityId : null));
    const diffs = Object.keys(pre)
      .filter((id) => post[id])
      .map((id) => post[id].score! - pre[id].score!);
    const sms = newestBy(results, (r) => (r.kind === 'sms' ? 'sms' : null)).sms ?? null;
    const feedback = newestBy(results, (r) => (r.kind === 'feedback' ? 'f' : null)).f ?? null;
    people.push({
      key,
      name: `${latest.firstName} ${latest.lastName}`,
      gender: latest.gender,
      age: latest.age,
      firstSeen: sorted[0].createdAt,
      participants: sorted,
      results,
      pre,
      post,
      sms,
      calls: newestBy(results, (r) => (r.kind === 'call' ? r.activityId : null)),
      feedback,
      gain: diffs.length ? mean(diffs) : null,
      pairs: diffs.length,
    });
  }
  return people;
}

/** Sum of scores and totals over a set of test results. */
export function sumScores(byForm: Record<string, Result>): { score: number; total: number } | null {
  const rs = Object.values(byForm);
  if (!rs.length) return null;
  return { score: rs.reduce((a, r) => a + (r.score ?? 0), 0), total: rs.reduce((a, r) => a + (r.total ?? 0), 0) };
}

/** Share of wrong answers (0..1) over all of a person's test results. */
export function errorRate(p: Person): number | null {
  const rs = [...Object.values(p.pre), ...Object.values(p.post)].filter((r) => r.total);
  return rs.length ? mean(rs.map((r) => 1 - r.score! / r.total!)) : null;
}

export interface Comparison {
  nA: number;
  nB: number;
  meanA: number;
  meanB: number;
  /** A minus B, in percentage points */
  diffPoints: number;
  enough: boolean;
  clear: boolean;
}

export function compareRates(a: number[], b: number[]): Comparison {
  const meanA = a.length ? mean(a) : 0;
  const meanB = b.length ? mean(b) : 0;
  const diff = meanA - meanB;
  const enough = a.length >= MIN_GROUP && b.length >= MIN_GROUP;
  const se = Math.sqrt(variance(a) / Math.max(a.length, 1) + variance(b) / Math.max(b.length, 1));
  const clear = enough && (se === 0 ? diff !== 0 : Math.abs(diff) > 1.96 * se);
  return { nA: a.length, nB: b.length, meanA: meanA * 100, meanB: meanB * 100, diffPoints: diff * 100, enough, clear };
}

/* ---------- per form ---------- */

export interface FormStats {
  formId: string;
  preN: number;
  postN: number;
  preMean: number | null;
  postMean: number | null;
  pairs: number;
  gain: number | null;
  /** per question: share wrong (0..1) before and after, with counts */
  questions: { qid: string; preWrong: number | null; postWrong: number | null; preN: number; postN: number }[];
}

export function formStats(people: Person[], formId: string, questionIds: string[]): FormStats {
  const pres = people.map((p) => p.pre[formId]).filter(Boolean);
  const posts = people.map((p) => p.post[formId]).filter(Boolean);
  const diffs = people.filter((p) => p.pre[formId] && p.post[formId]).map((p) => p.post[formId].score! - p.pre[formId].score!);
  const wrong = (rs: Result[], qid: string) => {
    const seen = rs.filter((r) => r.correct && qid in r.correct);
    return { n: seen.length, share: seen.length ? seen.filter((r) => !r.correct![qid]).length / seen.length : null };
  };
  return {
    formId,
    preN: pres.length,
    postN: posts.length,
    preMean: pres.length ? mean(pres.map((r) => r.score!)) : null,
    postMean: posts.length ? mean(posts.map((r) => r.score!)) : null,
    pairs: diffs.length,
    gain: diffs.length ? mean(diffs) : null,
    questions: questionIds.map((qid) => {
      const a = wrong(pres, qid);
      const b = wrong(posts, qid);
      return { qid, preWrong: a.share, postWrong: b.share, preN: a.n, postN: b.n };
    }),
  };
}

/* ---------- calls ---------- */

export interface CallStats {
  callId: string;
  n: number;
  meanSafe: number | null;
  total: number | null;
  /** per decision node: how many chose each option */
  nodes: Record<string, number[]>;
}

export function callStats(people: Person[], callId: string): CallStats {
  const rs = people.map((p) => p.calls[callId]).filter(Boolean);
  const nodes: Record<string, number[]> = {};
  for (const r of rs) {
    for (const step of r.answers as { node: string; choice: number }[]) {
      const counts = (nodes[step.node] ??= []);
      counts[step.choice] = (counts[step.choice] ?? 0) + 1;
    }
  }
  return { callId, n: rs.length, meanSafe: rs.length ? mean(rs.map((r) => r.score!)) : null, total: rs[0]?.total ?? null, nodes };
}

/* ---------- feedback ---------- */

export const FEEDBACK_QUESTIONS = ['clarity', 'navigation', 'readability', 'audio'] as const;
export type FeedbackValue = 'yes' | 'partly' | 'no';

export function feedbackStats(people: Person[]): { counts: Record<string, Record<FeedbackValue, number>>; comments: { name: string; text: string; at: string }[]; n: number } {
  const counts: Record<string, Record<FeedbackValue, number>> = {};
  for (const q of FEEDBACK_QUESTIONS) counts[q] = { yes: 0, partly: 0, no: 0 };
  const comments: { name: string; text: string; at: string }[] = [];
  let n = 0;
  for (const p of people) {
    if (!p.feedback) continue;
    n += 1;
    const a = p.feedback.answers as Record<string, string>;
    for (const q of FEEDBACK_QUESTIONS) if (a[q] === 'yes' || a[q] === 'partly' || a[q] === 'no') counts[q][a[q] as FeedbackValue] += 1;
    if (a.comment) comments.push({ name: p.name, text: a.comment, at: p.feedback.createdAt });
  }
  return { counts, comments, n };
}

/* ---------- written summary ---------- */

export function scopeText(f: Filters): string {
  const parts: string[] = [];
  if (f.ageMin !== null && f.ageMax !== null) parts.push(`${f.ageMin}–${f.ageMax} yaş`);
  else if (f.ageMin !== null) parts.push(`${f.ageMin}+ yaş`);
  else if (f.ageMax !== null) parts.push(`en çok ${f.ageMax} yaş`);
  if (f.gender !== 'all') parts.push(f.gender === 'female' ? 'kadın' : f.gender === 'male' ? 'erkek' : 'cinsiyet belirtmeyen');
  if (f.q.trim()) parts.push(`"${f.q.trim()}" araması`);
  return parts.length ? `Seçili grupta (${parts.join(', ')})` : 'Tüm katılımcılarda';
}

export interface Insight {
  tone: 'good' | 'warn' | 'note';
  text: string;
}

export interface InsightContext {
  formTitle?: (formId: string) => string | undefined;
  questionLabel?: (formId: string, qid: string) => string | undefined;
  callTitle?: (callId: string) => string | undefined;
}

export function buildInsights(people: Person[], filters: Filters, ctx: InsightContext = {}): Insight[] {
  const out: Insight[] = [];
  const scope = scopeText(filters);
  if (people.length === 0) return [{ tone: 'note', text: 'Seçili filtrelerde katılımcı yok.' }];
  const resultCount = people.reduce((a, p) => a + p.results.length, 0);
  out.push({ tone: 'note', text: `${scope} ${people.length} kişi ve ${resultCount} kayıt var.` });

  // Before / after, the proposal's main measure
  const matched = people.filter((p) => p.gain !== null);
  if (matched.length) {
    const gain = mean(matched.map((p) => p.gain!));
    const small = matched.length < MIN_GROUP ? ` Yalnızca ${matched.length} kişi aynı formu iki kez bitirdi; sonuç henüz güvenilir değil.` : '';
    out.push({
      tone: gain >= TARGET_GAIN ? 'good' : 'warn',
      text: `Ön testten son teste form başına ortalama ${signed(gain)} doğru (10 soru üzerinden, ${matched.length} kişi). Hedef +${TARGET_GAIN}: ${gain >= TARGET_GAIN ? 'ulaşıldı' : 'henüz ulaşılmadı'}.${small}`,
    });
  } else {
    out.push({ tone: 'note', text: 'Henüz aynı formu hem önce hem sonra çözen kişi yok; gelişim hesaplanamıyor.' });
  }

  // Gender
  const rate = (g: Gender) => people.filter((p) => p.gender === g).map(errorRate).filter((x): x is number => x !== null);
  if (filters.gender === 'all') {
    const men = rate('male');
    const women = rate('female');
    if (men.length || women.length) {
      const c = compareRates(men, women);
      out.push(
        c.enough
          ? {
              tone: c.clear ? 'warn' : 'note',
              text: `${scope} yanlış cevap oranı erkeklerde %${fmt(c.meanA)} (${c.nA} kişi), kadınlarda %${fmt(c.meanB)} (${c.nB} kişi). Fark ${fmt(Math.abs(c.diffPoints))} puan, ${c.clear ? 'istatistiksel olarak belirgin görünüyor' : 'belirgin değil, tesadüf olabilir'}.`,
            }
          : { tone: 'note', text: `Cinsiyet karşılaştırması için her grupta en az ${MIN_GROUP} kişi gerekir (kadın: ${c.nB}, erkek: ${c.nA}).` },
      );
    }
  }

  // Age
  if (filters.ageMin === null && filters.ageMax === null) {
    const older = people.filter((p) => p.age >= AGE_SPLIT).map(errorRate).filter((x): x is number => x !== null);
    const younger = people.filter((p) => p.age < AGE_SPLIT).map(errorRate).filter((x): x is number => x !== null);
    if (older.length && younger.length) {
      const c = compareRates(older, younger);
      out.push(
        c.enough
          ? {
              tone: c.clear ? 'warn' : 'note',
              text: `${scope} ${AGE_SPLIT} yaş ve üzerinde yanlış cevap oranı %${fmt(c.meanA)} (${c.nA} kişi), altında %${fmt(c.meanB)} (${c.nB} kişi). Fark ${fmt(Math.abs(c.diffPoints))} puan, ${c.clear ? 'belirgin görünüyor' : 'belirgin değil'}.`,
            }
          : { tone: 'note', text: `Yaş karşılaştırması için her grupta en az ${MIN_GROUP} kişi gerekir (${AGE_SPLIT}+: ${c.nA}, altı: ${c.nB}).` },
      );
    }
  }

  // Hardest questions (all test results)
  const perQ = new Map<string, { wrong: number; n: number; formId: string; qid: string }>();
  for (const p of people) {
    for (const r of [...Object.values(p.pre), ...Object.values(p.post)]) {
      for (const [qid, ok] of Object.entries(r.correct ?? {})) {
        const key = `${r.activityId}:${qid}`;
        const e = perQ.get(key) ?? { wrong: 0, n: 0, formId: r.activityId, qid };
        e.n += 1;
        if (!ok) e.wrong += 1;
        perQ.set(key, e);
      }
    }
  }
  const hardest = [...perQ.values()]
    .filter((e) => e.n >= 3 && e.wrong > 0)
    .sort((a, b) => b.wrong / b.n - a.wrong / a.n)
    .slice(0, 2);
  for (const e of hardest) {
    const label = ctx.questionLabel?.(e.formId, e.qid);
    const form = ctx.formTitle?.(e.formId) ?? e.formId;
    out.push({ tone: 'note', text: `En çok yanlış yapılan sorulardan (${form}): ${label ? `“${label}”` : e.qid} — %${fmt((e.wrong / e.n) * 100, 0)} yanlış (${e.n} cevap).` });
  }

  // Practice modules
  const sms = people.map((p) => p.sms).filter((r): r is Result => !!r && !!r.total);
  const calls = people.flatMap((p) => Object.values(p.calls)).filter((r) => r.total);
  const bits: string[] = [];
  if (sms.length) bits.push(`SMS alıştırmasında ortalama doğru oranı %${fmt(mean(sms.map((r) => (r.score! / r.total!) * 100)), 0)} (${sms.length} kişi)`);
  if (calls.length) bits.push(`telefon senaryolarında güvenli seçim oranı %${fmt(mean(calls.map((r) => (r.score! / r.total!) * 100)), 0)} (${calls.length} arama)`);
  if (bits.length) out.push({ tone: 'note', text: `${bits.join('; ')}.` });

  // Riskiest call
  const ids = [...new Set(calls.map((r) => r.activityId))];
  const risky = ids
    .map((id) => {
      const rs = calls.filter((r) => r.activityId === id);
      return { id, n: rs.length, safe: mean(rs.map((r) => r.score! / r.total!)) };
    })
    .filter((c) => c.n >= 3)
    .sort((a, b) => a.safe - b.safe)[0];
  if (risky && risky.safe < 0.8) {
    out.push({ tone: 'warn', text: `En çok riskli seçim yapılan arama: “${ctx.callTitle?.(risky.id) ?? risky.id}”. Güvenli seçim oranı %${fmt(risky.safe * 100, 0)} (${risky.n} arama).` });
  }

  if (people.length < 30) out.push({ tone: 'warn', text: `Örneklem küçük (${people.length} kişi). Bu özet yön gösterir, kesin bulgu sayılmaz.` });
  out.push({ tone: 'note', text: 'Bu ölçüm, testte yanlış cevap verme oranını gösterir. Gerçek hayatta dolandırılma olasılığını göstermez.' });
  return out;
}
