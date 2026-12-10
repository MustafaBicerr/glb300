// Screens to capture, in order. Each `run` drives the page from the URL.
export const steps = [
  { name: '01-welcome', run: (p, url) => p.goto(url) },
  { name: '01b-welcome-en', run: async (p) => { await p.click('[data-lang-toggle]'); } },
  { name: '02-modules', run: async (p, url) => { await p.click('[data-lang-toggle]'); await p.goto(url + '#/modules'); } },
  { name: '03-stop', run: (p, url) => p.goto(url + '#/stop?from=%2Fmodules') },
];
