// Screens to capture, in order. Each `run` drives the page from the URL.
const answer = (kind) => async (p) => { await p.click(`[data-answer="${kind}"]`); };
const next = async (p) => { await p.click('nav .btn:last-child'); };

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
];
