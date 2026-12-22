// Screens to capture, in order. Each `run` drives the page on from the previous state.
const answer = (kind) => async (p) => { await p.click(`[data-answer="${kind}"]`); };
const next = async (p) => { await p.click('.btn--forward'); };
const choose = (safe) => async (p) => { await p.click(`[data-safe="${safe}"] >> nth=0`); };
const hash = (h) => (p) => p.evaluate((x) => { location.hash = x; }, h);

export const steps = [
  { name: '01-home', run: (p, url) => p.goto(url) },
  { name: '02-signup', run: async (p) => { await p.click('text=Başlayın'); } },
  { name: '03-signup-errors', run: async (p) => { await p.click('button[type=submit]'); } },
  {
    name: '04-hub',
    run: async (p) => {
      await p.fill('#f-firstName', 'Deneme');
      await p.fill('#f-lastName', 'Katılımcı');
      await p.check('#f-gender-female');
      await p.fill('#f-age', '70');
      await p.check('#f-consent');
      await p.click('button[type=submit]');
      await p.waitForSelector('.path');
    },
  },
  { name: '10-test-question', run: async (p) => { await p.click('[data-form="messages"]'); } },
  { name: '11-test-selected', run: async (p) => { await p.click('[data-option="b"]'); } },
  {
    name: '12-test-done',
    run: async (p) => {
      await next(p);
      for (let i = 1; i < 10; i++) { await p.click('[data-option="a"]'); await next(p); }
      await p.waitForSelector('.save--saved');
    },
  },
  { name: '20-sms-intro', run: hash('#/sms') },
  { name: '21-sms-message', run: next },
  { name: '22-sms-feedback-correct', run: answer('suspicious') },
  { name: '23-sms-message-2', run: next },
  { name: '24-sms-feedback-incorrect', run: answer('suspicious') },
  {
    name: '25-sms-done',
    run: async (p) => {
      for (let i = 2; i < 10; i++) { await next(p); await answer('legit')(p); }
      await next(p);
      await p.waitForSelector('.save--saved');
    },
  },
  { name: '30-calls', run: hash('#/calls') },
  { name: '31-call-incoming', run: async (p) => { await p.click('[data-call="call-02"]'); } },
  { name: '32-call-decision', run: async (p) => { await p.click('#answer-call'); await p.waitForTimeout(200); } },
  { name: '33-call-feedback-risky', run: choose(false) },
  { name: '34-call-decision-2', run: next },
  { name: '35-call-feedback-safe', run: choose(true) },
  {
    name: '36-call-done',
    run: async (p) => {
      for (let i = 2; i < 5; i++) { await next(p); await choose(true)(p); }
      await next(p);
      await p.waitForSelector('.save--saved');
    },
  },
  { name: '40-hub-after-practice', run: hash('#/hub') },
  { name: '41-post-test-list', run: hash('#/test') },
  { name: '50-feedback', run: hash('#/feedback') },
  { name: '51-feedback-done', run: async (p) => { await p.click('#fb-clarity-yes'); await p.click('#fb-navigation-partly'); await p.click('button[type=submit]'); await p.waitForSelector('.save--saved'); } },
  { name: '60-stop', run: hash('#/stop?from=%2Fhub') },
  { name: '61-home-en', run: async (p) => { await hash('')(p); await p.click('[data-lang-toggle]'); } },
  { name: '62-not-found', run: async (p) => { await p.click('[data-lang-toggle]'); await hash('#/nowhere')(p); } },
];
