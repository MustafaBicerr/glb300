/**
 * Statistics for the monitoring panel. Pure functions, no network.
 *
 * The "analysis summary" is produced by fixed statistical rules, not by an AI
 * service: nothing a participant typed is ever sent anywhere. It always shows
 * how many people each sentence rests on, and says plainly when a group is too
 * small to compare. What it measures is the share of wrong answers in the test,
 * not how likely someone is to be defrauded in real life.
 */
export type Gender = 'female' | 'male' | 'na';
export type Phase = 'pre' | 'post';

export interface Row {
  id: number;
  createdAt: string;
  formId: string;
  phase: Phase | null;
  firstName: string;
  lastName: string;
  personKey: string;
  gender: Gender;
  age: number;
  score: number | null;
  total: number | null;
  correct: Record<string, boolean>;
  smsCorrect: number | null;
  smsTotal: number | null;
  callSafe: number | null;
  callTotal: number | null;
}

export interface Filters {
  gender: 'all' | Gender;
  ageMin: number | null;
  ageMax: number | null;
  phase: 'all' | Phase;
  q: string;
}

export const noFilters: Filters = { gender: 'all', ageMin: null, ageMax: null, phase: 'all', q: '' };

export const TARGET_GAIN = 2; // proposal: average +2 correct answers out of 10
export const MIN_GROUP = 5; // fewest people per group before two groups are compared
export const AGE_SPLIT = 70;

export interface Person {
  key: string;
  name: string;
  gender: Gender;
  age: number;
  pre: Row | null;
  post: Row | null;
  /** post score minus pre score, when both exist */
  gain: number | null;
}

export interface Insight {
  tone: 'good' | 'warn' | 'note';
  text: string;
}

const lower = (s: string) => s.toLocaleLowerCase('tr-TR');

export const fmt = (n: number, digits = 1): string => n.toLocaleString('tr-TR', { maximumFractionDigits: digits });

export function applyFilters(rows: Row[], f: Filters): Row[] {
  const q = lower(f.q.trim());
  return rows.filter(
    (r) =>
      (f.gender === 'all' || r.gender === f.gender) &&
      (f.ageMin === null || r.age >= f.ageMin) &&
      (f.ageMax === null || r.age <= f.ageMax) &&
      (f.phase === 'all' || r.phase === f.phase) &&
      (!q || lower(`${r.firstName} ${r.lastName}`).includes(q)),
  );
}

/** One entry per person (matched by name). The newest record of each phase counts. */
export function groupPeople(rows: Row[]): Person[] {
  const byKey = new Map<string, Row[]>();
  for (const r of rows) byKey.set(r.personKey, [...(byKey.get(r.personKey) ?? []), r]);
  const people: Person[] = [];
  for (const [key, list] of byKey) {
    const newest = [...list].sort((a, b) => b.id - a.id);
    const pre = newest.find((r) => r.phase === 'pre') ?? null;
    const post = newest.find((r) => r.phase === 'post') ?? null;
    const latest = newest[0];
    people.push({
      key,
      name: `${latest.firstName} ${latest.lastName}`,
      gender: latest.gender,
      age: latest.age,
      pre,
      post,
      gain: pre?.score != null && post?.score != null ? post.score - pre.score : null,
    });
  }
  return people;
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const variance = (xs: number[]) => {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  return xs.reduce((a, b) => a + (b - m) ** 2, 0) / (xs.length - 1);
};

/** Share of wrong answers (0..1) over a person's records. */
export function errorRate(p: Person): number | null {
  const parts = [p.pre, p.post].filter((r): r is Row => !!r && r.score !== null && !!r.total);
  return parts.length ? mean(parts.map((r) => 1 - r.score! / r.total!)) : null;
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

export function scopeText(f: Filters): string {
  const parts: string[] = [];
  if (f.ageMin !== null && f.ageMax !== null) parts.push(`${f.ageMin}–${f.ageMax} yaş`);
  else if (f.ageMin !== null) parts.push(`${f.ageMin}+ yaş`);
  else if (f.ageMax !== null) parts.push(`en çok ${f.ageMax} yaş`);
  if (f.gender !== 'all') parts.push(f.gender === 'female' ? 'kadın' : f.gender === 'male' ? 'erkek' : 'cinsiyet belirtmeyen');
  if (f.phase !== 'all') parts.push(f.phase === 'pre' ? 'yalnızca ön test' : 'yalnızca son test');
  if (f.q.trim()) parts.push(`"${f.q.trim()}" araması`);
  return parts.length ? `Seçili grupta (${parts.join(', ')})` : 'Tüm katılımcılarda';
}

export interface InsightContext {
  /** Readable question text for a form/question id, if known. */
  questionLabel?: (formId: string, qid: string) => string | undefined;
}

export function buildInsights(rows: Row[], filters: Filters, ctx: InsightContext = {}): Insight[] {
  const out: Insight[] = [];
  const scope = scopeText(filters);
  const people = groupPeople(rows);
  const scored = rows.filter((r) => r.score !== null && r.total);

  if (rows.length === 0) return [{ tone: 'note', text: 'Seçili filtrelerde kayıt yok.' }];

  out.push({ tone: 'note', text: `${scope} ${people.length} kişi ve ${rows.length} kayıt var.` });

  // Before / after
  const matched = people.filter((p) => p.gain !== null);
  if (matched.length) {
    const pre = mean(matched.map((p) => p.pre!.score!));
    const post = mean(matched.map((p) => p.post!.score!));
    const gain = mean(matched.map((p) => p.gain!));
    const small = matched.length < MIN_GROUP ? ` Yalnızca ${matched.length} kişi hem ön hem son testi bitirdi; sonuç henüz güvenilir değil.` : '';
    out.push({
      tone: gain >= TARGET_GAIN ? 'good' : 'warn',
      text: `Ön testten son teste ortalama ${gain >= 0 ? '+' : ''}${fmt(gain)} puan (${fmt(pre)} → ${fmt(post)}, ${matched.length} kişi). Hedef +${TARGET_GAIN} puan: ${gain >= TARGET_GAIN ? 'ulaşıldı' : 'henüz ulaşılmadı'}.${small}`,
    });
  } else {
    out.push({ tone: 'note', text: 'Henüz hem ön hem son testi bitirmiş kişi yok; gelişim hesaplanamıyor.' });
  }

  // Gender
  const rate = (g: Gender) => people.filter((p) => p.gender === g).map(errorRate).filter((x): x is number => x !== null);
  const women = rate('female');
  const men = rate('male');
  if (filters.gender === 'all' && (women.length || men.length)) {
    const c = compareRates(men, women);
    if (!c.enough) {
      out.push({ tone: 'note', text: `Cinsiyet karşılaştırması için her grupta en az ${MIN_GROUP} kişi gerekir (kadın: ${c.nB}, erkek: ${c.nA}).` });
    } else {
      out.push({
        tone: c.clear ? 'warn' : 'note',
        text: `${scope} yanlış cevap oranı erkeklerde %${fmt(c.meanA)} (${c.nA} kişi), kadınlarda %${fmt(c.meanB)} (${c.nB} kişi). Erkekler kadınlara göre ${fmt(Math.abs(c.diffPoints))} puan ${c.diffPoints >= 0 ? 'daha yüksek' : 'daha düşük'}. ${c.clear ? 'Fark istatistiksel olarak belirgin görünüyor.' : 'Fark belirgin değil, tesadüf olabilir.'}`,
      });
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
              text: `${scope} ${AGE_SPLIT} yaş ve üzerinde yanlış cevap oranı %${fmt(c.meanA)} (${c.nA} kişi), ${AGE_SPLIT} yaş altında %${fmt(c.meanB)} (${c.nB} kişi): ${fmt(Math.abs(c.diffPoints))} puan ${c.diffPoints >= 0 ? 'daha yüksek' : 'daha düşük'}. ${c.clear ? 'Fark belirgin görünüyor.' : 'Fark belirgin değil.'}`,
            }
          : { tone: 'note', text: `Yaş karşılaştırması için her grupta en az ${MIN_GROUP} kişi gerekir (${AGE_SPLIT}+: ${c.nA}, altı: ${c.nB}).` },
      );
    }
  }

  // Hardest questions
  const perQ = new Map<string, { wrong: number; n: number; formId: string; qid: string }>();
  for (const r of scored) {
    for (const [qid, ok] of Object.entries(r.correct)) {
      const key = `${r.formId}:${qid}`;
      const e = perQ.get(key) ?? { wrong: 0, n: 0, formId: r.formId, qid };
      e.n += 1;
      if (!ok) e.wrong += 1;
      perQ.set(key, e);
    }
  }
  const hardest = [...perQ.values()]
    .filter((e) => e.n >= 3 && e.wrong > 0)
    .sort((a, b) => b.wrong / b.n - a.wrong / a.n)
    .slice(0, 2);
  for (const e of hardest) {
    const label = ctx.questionLabel?.(e.formId, e.qid);
    out.push({ tone: 'note', text: `En çok yanlış yapılan sorulardan: ${e.qid.toUpperCase()}${label ? ` “${label}”` : ''} — %${fmt((e.wrong / e.n) * 100, 0)} yanlış (${e.n} kayıt).` });
  }

  // Modules
  const sms = rows.filter((r) => r.smsTotal);
  const call = rows.filter((r) => r.callTotal);
  if (sms.length || call.length) {
    const bits: string[] = [];
    if (sms.length) bits.push(`SMS bölümünde ortalama doğru oranı %${fmt(mean(sms.map((r) => (r.smsCorrect! / r.smsTotal!) * 100)), 0)} (${sms.length} kayıt)`);
    if (call.length) bits.push(`telefon bölümünde güvenli seçim oranı %${fmt(mean(call.map((r) => (r.callSafe! / r.callTotal!) * 100)), 0)} (${call.length} kayıt)`);
    out.push({ tone: 'note', text: `${bits.join('; ')}.` });
  }

  // Always-on caveats
  if (people.length < 30) {
    out.push({ tone: 'warn', text: `Örneklem küçük (${people.length} kişi). Bu özet yön gösterir, kesin bulgu sayılmaz.` });
  }
  out.push({ tone: 'note', text: 'Bu ölçüm, testte yanlış cevap verme oranını gösterir. Gerçek hayatta dolandırılma olasılığını göstermez.' });
  return out;
}
