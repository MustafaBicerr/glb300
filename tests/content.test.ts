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
