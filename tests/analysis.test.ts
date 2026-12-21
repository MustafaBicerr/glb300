import { describe, expect, it } from 'vitest';
import { applyFilters, buildInsights, compareRates, groupPeople, noFilters, type Row } from '../src/admin/analysis';

let id = 0;
const row = (o: Partial<Row>): Row => ({
  id: ++id,
  createdAt: '2026-12-21T10:00:00Z',
  formId: 'form-a',
  phase: 'pre',
  firstName: 'Ayşe',
  lastName: 'Kaya',
  personKey: 'ayse kaya',
  gender: 'female',
  age: 72,
  score: 6,
  total: 10,
  correct: { a1: true, a2: false },
  smsCorrect: null,
  smsTotal: null,
  callSafe: null,
  callTotal: null,
  ...o,
});

describe('filters', () => {
  const rows = [row({ age: 66 }), row({ age: 74, gender: 'male', firstName: 'Mehmet', personKey: 'mehmet kaya' })];
  it('filters by age, gender and name (Turkish letters)', () => {
    expect(applyFilters(rows, { ...noFilters, ageMin: 70 })).toHaveLength(1);
    expect(applyFilters(rows, { ...noFilters, gender: 'female' })).toHaveLength(1);
    expect(applyFilters(rows, { ...noFilters, q: 'AYŞE' })).toHaveLength(1);
  });
});

describe('people and gain', () => {
  it('matches pre and post by person and takes the newest of each', () => {
    const rows = [
      row({ phase: 'pre', score: 5 }),
      row({ phase: 'pre', score: 6 }),
      row({ phase: 'post', score: 9, formId: 'form-b' }),
      row({ phase: 'pre', personKey: 'x y', firstName: 'X', lastName: 'Y', score: 4 }),
    ];
    const people = groupPeople(rows);
    expect(people).toHaveLength(2);
    expect(people.find((p) => p.key === 'ayse kaya')).toMatchObject({ gain: 3 });
    expect(people.find((p) => p.key === 'x y')?.gain).toBeNull();
  });
});

describe('comparison', () => {
  it('refuses to compare tiny groups', () => {
    expect(compareRates([0.3, 0.4], [0.1, 0.2]).enough).toBe(false);
  });
  it('calls a big gap clear and a noisy one not clear', () => {
    const big = compareRates([0.5, 0.52, 0.48, 0.5, 0.51, 0.49], [0.2, 0.21, 0.19, 0.2, 0.22, 0.18]);
    expect(big.enough && big.clear).toBe(true);
    expect(big.diffPoints).toBeCloseTo(30, 0);
    const noisy = compareRates([0.1, 0.9, 0.3, 0.7, 0.5], [0.2, 0.8, 0.4, 0.6, 0.5]);
    expect(noisy.clear).toBe(false);
  });
});

describe('insights', () => {
  it('says so when there is nothing', () => {
    expect(buildInsights([], noFilters)[0].text).toMatch(/kayıt yok/);
  });
  it('reports the gain against the +2 target and warns about a small sample', () => {
    const rows = [row({ phase: 'pre', score: 5 }), row({ phase: 'post', score: 8, formId: 'form-b' })];
    const text = buildInsights(rows, noFilters).map((i) => i.text).join('\n');
    expect(text).toContain('+3');
    expect(text).toMatch(/ulaşıldı/);
    expect(text).toMatch(/Örneklem küçük/);
    expect(text).toMatch(/dolandırılma olasılığını göstermez/);
  });
  it('does not invent a gender comparison from tiny groups', () => {
    const rows = [row({}), row({ gender: 'male', personKey: 'm k', firstName: 'M', lastName: 'K' })];
    const text = buildInsights(rows, noFilters).map((i) => i.text).join('\n');
    expect(text).toMatch(/her grupta en az 5 kişi/);
    expect(text).not.toMatch(/daha yüksek/);
  });
  it('compares men and women once both groups are large enough', () => {
    const rows: Row[] = [];
    for (let i = 0; i < 6; i++) {
      rows.push(row({ personKey: `m${i}`, firstName: `M${i}`, gender: 'male', score: 5 }));
      rows.push(row({ personKey: `f${i}`, firstName: `F${i}`, gender: 'female', score: 8 }));
    }
    const text = buildInsights(rows, noFilters).map((i) => i.text).join('\n');
    expect(text).toContain('Erkekler kadınlara göre 30 puan daha yüksek');
    expect(text).toMatch(/belirgin görünüyor/);
  });
  it('names the filter that was applied', () => {
    const rows = [row({ age: 74 })];
    const text = buildInsights(rows, { ...noFilters, ageMin: 70 })[0].text;
    expect(text).toContain('70+ yaş');
  });
});
