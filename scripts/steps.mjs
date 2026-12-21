// Screens to capture, in order. Each `run` drives the page from the URL.
const answer = (kind) => async (p) => { await p.click(`[data-answer="${kind}"]`); };
const next = async (p) => { await p.click('nav .btn:last-child'); };
const choose = (safe) => async (p) => { await p.click(`[data-safe="${safe}"] >> nth=0`); };

export const steps = [
  { name: '01-welcome', run: (p, url) => p.goto(url) },
  { name: '01b-welcome-en', run: async (p) => { await p.click('[data-lang-toggle]'); } },
  { name: '02-modules', run: async (p, url) => { await p.click('[data-lang-toggle]'); await p.goto(url + '#/modules'); } },
  { name: '03-stop', run: (p, url) => p.goto(url + '#/stop?from=%2Fmodules') },
  { name: '10-sms-intro', run: (p, url) => p.goto(url + '#/sms') },
  { name: '11-sms-message', run: next },
  { name: '12-sms-feedback-correct', run: answer('suspicious') },
  { name: '13-sms-message-2', run: next },
  { name: '14-sms-feedback-incorrect', run: answer('suspicious') },
  {
    name: '15-sms-done',
    run: async (p) => {
      for (let i = 2; i < 10; i++) { await next(p); await answer('legit')(p); }
      await next(p);
    },
  },
  { name: '20-call-intro', run: (p, url) => p.goto(url + '#/call') },
  { name: '21-call-decision', run: next },
  { name: '22-call-feedback-risky', run: choose(false) },
  { name: '23-call-decision-2', run: next },
  { name: '24-call-feedback-safe', run: choose(true) },
  {
    name: '25-call-done',
    run: async (p) => {
      for (let i = 2; i < 5; i++) { await next(p); await choose(true)(p); }
      await next(p);
    },
  },
  { name: '30-test-choose', run: (p, url) => p.goto(url + '#/test') },
  { name: '31-test-details', run: async (p) => { await p.click('[data-form="form-a"]'); } },
  { name: '32-test-details-errors', run: async (p) => { await p.click('button[type=submit]'); } },
  {
    name: '33-test-question',
    run: async (p) => {
      await p.fill('#f-firstName', 'Deneme');
      await p.fill('#f-lastName', 'Katılımcı');
      await p.check('#f-gender-female');
      await p.fill('#f-age', '70');
      await p.check('#f-consent');
      await p.click('button[type=submit]');
    },
  },
  { name: '34-test-selected', run: async (p) => { await p.click('[data-option="b"]'); } },
  {
    name: '35-test-done',
    run: async (p) => {
      await next(p);
      for (let i = 1; i < 10; i++) { await p.click('[data-option="a"]'); await next(p); }
      await p.waitForSelector('.save--saved');
    },
  },
  { name: '40-not-found', run: (p, url) => p.goto(url + '#/nowhere') },
];
