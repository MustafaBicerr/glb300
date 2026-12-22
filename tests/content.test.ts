import { describe, expect, it } from 'vitest';
import { contentErrors } from '../src/content';
import { checkNoRealContacts } from '../src/validate';

describe('content files', () => {
  it('have no mistakes', () => {
    expect(contentErrors).toEqual([]);
  });
});

describe('privacy checks', () => {
  const run = (s: string) => {
    const e: string[] = [];
    checkNoRealContacts(s, 'test', e);
    return e;
  };
  it('reject real-looking links', () => {
    expect(run('Tıklayın: https://bank.com/x')).not.toEqual([]);
    expect(run('Visit www.example-bank.net now')).not.toEqual([]);
    expect(run('ornek-bank.com.tr')).not.toEqual([]);
  });
  it('accept .example links', () => {
    expect(run('ornekbank-guvenlik.example/giris')).toEqual([]);
  });
  it('reject dialable numbers and accept masked ones', () => {
    expect(run('Arayın: 0532 123 45 67')).not.toEqual([]);
    expect(run('+90 212 555 00 00')).not.toEqual([]);
    expect(run('0 5XX XXX XX 47')).toEqual([]);
    expect(run('Tutar: 1.250 TL, kod 482913')).toEqual([]);
  });
});

import { sms } from '../src/content';

describe('SMS module (spec 2.1)', () => {
  it('has 10 messages: 6 suspicious and 4 legitimate', () => {
    expect(sms?.items).toHaveLength(10);
    expect(sms?.items.filter((i) => i.isSuspicious)).toHaveLength(6);
  });
  it('covers the six suspicious types from the Week 2 report', () => {
    const types = new Set(sms?.items.filter((i) => i.isSuspicious).map((i) => i.type));
    for (const t of ['bank-alert', 'prize-notice', 'code-request', 'parcel-fee', 'fine-notice', 'relative-new-number']) {
      expect(types.has(t), t).toBe(true);
    }
  });
});

import { existsSync, readFileSync } from 'node:fs';
import { calls, testForms } from '../src/content';
import { decisionsMinimum, decisionsRemaining } from '../src/validate';
import { isDecisionNode } from '../src/types';

describe('phone-call module (spec 2.2)', () => {
  it('has five scenarios with different ids, each with five decision points on every path', () => {
    expect(calls).toHaveLength(5);
    expect(new Set(calls.map((c) => c.id)).size).toBe(5);
    for (const c of calls) {
      expect(decisionsRemaining(c, c.start), c.id).toBe(5);
      expect(decisionsMinimum(c, c.start), c.id).toBe(5);
    }
  });
  it('does not put the safe answer in the same position every time', () => {
    for (const c of calls) {
      const positions = Object.values(c.nodes)
        .filter(isDecisionNode)
        .map((n) => n.choices.findIndex((x) => x.safe));
      expect(new Set(positions).size, c.id).toBeGreaterThan(1);
    }
  });
  it('is final text: no scenario is marked draft', () => {
    for (const c of calls) expect(c.status, c.id).toBe('reviewed');
  });
});

describe('test forms (spec 3)', () => {
  type Key = Record<string, { answers: Record<string, string> }>;
  const read = (path: string): Key => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8')).forms;
  it('has four topic forms with 10 questions each', () => {
    expect(testForms.map((f) => f.id)).toEqual(['messages', 'calls', 'codes', 'money']);
    for (const f of testForms) {
      expect(f.questions).toHaveLength(10);
      expect(f.status).toBe('reviewed');
    }
  });
  const coversAll = (key: Key) => {
    for (const f of testForms) {
      expect(Object.keys(key[f.id].answers).sort(), f.id).toEqual(f.questions.map((q) => q.id).sort());
      for (const q of f.questions) expect(q.options.map((o) => o.id), q.id).toContain(key[f.id].answers[q.id]);
    }
  };
  it('the test-only key covers every question', () => coversAll(read('./fixtures/answer-keys.json')));
  // The real key is never in git; it is checked here when it is present locally (data/ is ignored by git).
  const real = new URL('../data/answer-keys.json', import.meta.url);
  it.skipIf(!existsSync(real))('the real key (local data/answer-keys.json) covers every question and varies the right option', () => {
    const key = read('../data/answer-keys.json');
    coversAll(key);
    for (const f of testForms) expect(new Set(Object.values(key[f.id].answers)).size, f.id).toBeGreaterThan(1);
  });
});
