// Builds the fill-in template for in-person (paper / face-to-face) sessions from the
// content files, with every question, message, call line and option written out.
//   node scripts/make-inperson-template.mjs [out.json]
// Output (default): docs/in-person/yuz-yuze-sablon.json
// The template holds no right answers (the key stays on the server) and no personal data.
// Fill in one copy per session; never commit a filled-in copy (it holds names).
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const out = process.argv[2] ?? join(root, 'docs/in-person/yuz-yuze-sablon.json');
const read = (p) => JSON.parse(readFileSync(join(root, p), 'utf8'));
const tr = (v) => (typeof v === 'string' ? v : v.tr);
const ui = read('content/ui.tr.json');

const tests = readdirSync(join(root, 'content/tests'))
  .filter((f) => f.endsWith('.json'))
  .sort()
  .map((f) => read(`content/tests/${f}`));
const calls = readdirSync(join(root, 'content/calls'))
  .filter((f) => f.endsWith('.json'))
  .sort()
  .map((f) => read(`content/calls/${f}`));
const sms = read('content/sms.json');

const testBlock = (t, phase) => ({
  kind: 'test',
  activityId: t.id,
  phase,
  title: `${phase === 'pre' ? 'Ön test' : 'Son test'}: ${tr(t.title)}`,
  description: tr(t.description),
  questions: t.questions.map((q, i) => ({
    no: i + 1,
    id: q.id,
    text: tr(q.text),
    options: Object.fromEntries(q.options.map((o) => [o.id, tr(o.label)])),
    answer: null,
  })),
});

const smsBlock = {
  kind: 'sms',
  activityId: 'sms',
  title: 'Sahte SMS alıştırması',
  howToAnswer: 'Her mesaj için: true = "Şüpheli" dedi, false = "Güvenilir" dedi.',
  messages: sms.items.map((m, i) => ({ no: i + 1, id: m.id, sender: tr(m.sender), text: tr(m.text), answer: null })),
};

const callBlock = (c) => {
  const decisions = [];
  let id = c.start;
  while (id && c.nodes[id]?.choices?.length) {
    const n = c.nodes[id];
    decisions.push({
      no: decisions.length + 1,
      node: id,
      callerSays: tr(n.text),
      audio: `https://cybersafe.mbicer.com.tr/audio/${c.id}/${id}.tr.mp3`,
      options: n.choices.map((ch, i) => ({ index: i, text: tr(ch.label) })),
      answer: null,
    });
    id = n.choices[0].next;
  }
  return {
    kind: 'call',
    activityId: c.id,
    title: `Telefon araması: ${tr(c.title)}`,
    caller: `${tr(c.persona)} (${c.callerNumber})`,
    howToAnswer: 'Her karar için seçilen seçeneğin "index" değerini yazın (ilk seçenek 0).',
    decisions,
  };
};

const feedbackBlock = {
  kind: 'feedback',
  activityId: 'feedback',
  title: ui['feedback.title'],
  howToAnswer: 'Her soru için "yes" (Evet), "partly" (Kısmen), "no" (Hayır) ya da cevap yoksa null. Yorum isteğe bağlı; kişisel bilgi yazmayın.',
  questions: ['clarity', 'navigation', 'readability', 'audio'].map((q) => ({ id: q, text: ui[`feedback.q.${q}`], answer: null })),
  comment: '',
};

const template = {
  format: 'cybersafe-in-person-v1',
  howToUse: [
    'Her yüz yüze görüşme için bu dosyanın bir kopyasını doldurun. Birden fazla kişi için "participants" listesine aynı yapıda yeni kişi ekleyin.',
    'Yapılmayan bir etkinliğin bloğunu "results" listesinden silin. Cevabı alınamayan tek bir soruda "answer" null kalabilir.',
    'gender: "female" (kadın), "male" (erkek) ya da "na" (belirtmek istemiyor). age: tam sayı. consent: imzalı rıza formu alındıysa true. date: görüşme tarihi, YYYY-MM-DD.',
    'Sıra sitedeki akışla aynıdır: ön testler, SMS alıştırması, telefon aramaları, son testler, görüş formu.',
    'Doldurulmuş dosyada gerçek isimler vardır: depoya koymayın, sohbete yapıştırmayın; panelin "İçe aktar" bölümünden yükleyin.',
  ],
  participants: [
    {
      firstName: '',
      lastName: '',
      gender: null,
      age: null,
      consent: false,
      date: '',
      results: [
        ...tests.map((t) => testBlock(t, 'pre')),
        smsBlock,
        ...calls.map(callBlock),
        ...tests.map((t) => testBlock(t, 'post')),
        feedbackBlock,
      ],
    },
  ],
};

mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(template, null, 2) + '\n');
const r = template.participants[0].results;
console.log(
  `${out}: ${r.filter((b) => b.kind === 'test').length} test blocks, ` +
    `${smsBlock.messages.length} SMS, ${r.filter((b) => b.kind === 'call').reduce((a, b) => a + b.decisions.length, 0)} call decisions, ` +
    `${feedbackBlock.questions.length} feedback questions`,
);
