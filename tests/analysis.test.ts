import { describe, expect, it } from 'vitest';
import { applyFilters, buildInsights, callStats, compareRates, errorRate, feedbackStats, formStats, groupPeople, noFilters, type Participant, type Result } from '../src/admin/analysis';

let nextId = 1;
const test = (formId: string, phase: 'pre' | 'post', score: number, correct: Record<string, boolean> = {}): Result => ({
  id: nextId++,
  createdAt: '2026-12-22T10:00:00Z',
  kind: 'test',
  activityId: formId,
  phase,
  answers: {},
  score,
  total: 10,
  correct,
});
const person = (id: string, name: string, gender: 'female' | 'male', age: number, results: Result[], createdAt = '2026-12-22T09:00:00Z'): Participant => {
  const [firstName, lastName] = name.split(' ');
  return { id, createdAt, firstName, lastName, personKey: name.toLocaleLowerCase('tr-TR'), gender, age, results };
};

describe('groupPeople', () => {
  it('joins two sign-ups of the same person and computes the gain per form', () => {
    const people = groupPeople([
      person('a1', 'Ayşe Demir', 'female', 70, [test('messages', 'pre', 5), test('calls', 'pre', 6)]),
      person('a2', 'Ayşe Demir', 'female', 70, [test('messages', 'post', 8), test('calls', 'post', 7)], '2026-12-29T09:00:00Z'),
    ]);
    expect(people).toHaveLength(1);
    expect(people[0].participants).toHaveLength(2);
    expect(people[0].pairs).toBe(2);
    expect(people[0].gain).toBe(2); // (3 + 1) / 2
  });

  it('keeps the newest result when a form was taken twice in the same phase', () => {
    const [p] = groupPeople([person('b', 'Ali Kaya', 'male', 66, [test('codes', 'pre', 3), test('codes', 'pre', 6)])]);
    expect(p.pre.codes.score).toBe(6);
    expect(p.gain).toBeNull();
  });

  it('computes the share of wrong answers', () => {
    const [p] = groupPeople([person('c', 'Can Er', 'male', 72, [test('messages', 'pre', 6), test('messages', 'post', 8)])]);
    expect(errorRate(p)).toBeCloseTo(0.3);
  });
});

describe('filters', () => {
  const list = [person('a', 'Ayşe Demir', 'female', 68, []), person('b', 'Ali Kaya', 'male', 75, [])];
  it('filters by gender, age and name', () => {
    expect(applyFilters(list, { ...noFilters, gender: 'male' }).map((p) => p.id)).toEqual(['b']);
    expect(applyFilters(list, { ...noFilters, ageMax: 69 }).map((p) => p.id)).toEqual(['a']);
    expect(applyFilters(list, { ...noFilters, q: 'kaya' }).map((p) => p.id)).toEqual(['b']);
  });
});

describe('statistics', () => {
  it('per-form and per-question numbers', () => {
    const people = groupPeople([
      person('a', 'Ayşe Demir', 'female', 70, [test('messages', 'pre', 5, { m1: false, m2: true }), test('messages', 'post', 9, { m1: true, m2: true })]),
      person('b', 'Ali Kaya', 'male', 66, [test('messages', 'pre', 7, { m1: false, m2: false })]),
    ]);
    const s = formStats(people, 'messages', ['m1', 'm2']);
    expect(s.preN).toBe(2);
    expect(s.preMean).toBe(6);
    expect(s.gain).toBe(4);
    expect(s.questions[0]).toMatchObject({ qid: 'm1', preWrong: 1, postWrong: 0 });
    expect(s.questions[1].preWrong).toBe(0.5);
  });

  it('counts call choices per decision', () => {
    const call = (choices: number[], safe: number): Result => ({ id: nextId++, createdAt: '', kind: 'call', activityId: 'call-02', phase: null, answers: choices.map((choice, i) => ({ node: `n${i + 1}`, choice, safe: true })), score: safe, total: choices.length });
    const people = groupPeople([person('a', 'A B', 'female', 70, [call([1, 0], 2)]), person('b', 'C D', 'male', 70, [call([0, 0], 1)])]);
    const s = callStats(people, 'call-02');
    expect(s.n).toBe(2);
    expect(s.meanSafe).toBe(1.5);
    expect(s.nodes.n1).toEqual([1, 1]);
    expect(s.nodes.n2).toEqual([2]);
  });

  it('tallies feedback', () => {
    const fb = (a: Record<string, string>): Result => ({ id: nextId++, createdAt: '2026-12-22T10:00:00Z', kind: 'feedback', activityId: 'feedback', phase: null, answers: a, score: null, total: null });
    const s = feedbackStats(groupPeople([person('a', 'A B', 'female', 70, [fb({ clarity: 'yes', comment: 'Güzel' })]), person('b', 'C D', 'male', 70, [fb({ clarity: 'no' })])]));
    expect(s.n).toBe(2);
    expect(s.counts.clarity).toEqual({ yes: 1, partly: 0, no: 1 });
    expect(s.comments.map((c) => c.text)).toEqual(['Güzel']);
  });

  it('does not compare groups that are too small', () => {
    expect(compareRates([0.1, 0.2], [0.3]).enough).toBe(false);
    const c = compareRates([0.5, 0.5, 0.5, 0.5, 0.5], [0.1, 0.1, 0.1, 0.1, 0.1]);
    expect(c.enough).toBe(true);
    expect(c.clear).toBe(true);
  });
});

describe('written summary', () => {
  it('reports the gain against the +2 target and always adds the caveats', () => {
    const people = groupPeople([person('a', 'Ayşe Demir', 'female', 70, [test('messages', 'pre', 5), test('messages', 'post', 8)])]);
    const text = buildInsights(people, noFilters).map((i) => i.text).join('\n');
    expect(text).toMatch(/\+3/);
    expect(text).toMatch(/ulaşıldı/);
    expect(text).toMatch(/Örneklem küçük/);
    expect(text).toMatch(/dolandırılma olasılığını göstermez/);
  });
  it('says so when there is nobody', () => {
    expect(buildInsights([], noFilters)[0].text).toMatch(/katılımcı yok/);
  });
});
