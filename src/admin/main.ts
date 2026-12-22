import './admin.css';
import { clear, h } from '../dom';
import { icon } from '../icons';
import {
  applyFilters,
  buildInsights,
  callStats,
  feedbackStats,
  fmt,
  formStats,
  groupPeople,
  noFilters,
  signed,
  sumScores,
  FEEDBACK_QUESTIONS,
  TARGET_GAIN,
  type Filters,
  type Gender,
  type Participant,
  type Person,
  type Result,
} from './analysis';

/* ---------- public content (question texts and titles, to label the numbers) ---------- */
type FormFile = { id: string; title: { tr: string }; questions: { id: string; text: { tr: string }; options: { id: string; label: { tr: string } }[] }[] };
type CallFile = { id: string; title: { tr: string }; nodes: Record<string, { text: { tr: string }; choices?: { label: { tr: string }; safe: boolean }[] }> };
const formFiles = (Object.values(import.meta.glob('../../content/tests/*.json', { eager: true, import: 'default' })) as FormFile[]).sort((a, b) => a.id.localeCompare(b.id));
const order = ['messages', 'calls', 'codes', 'money'];
formFiles.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
const callFiles = (Object.values(import.meta.glob('../../content/calls/*.json', { eager: true, import: 'default' })) as CallFile[]).sort((a, b) => a.id.localeCompare(b.id));
const formTitle = (id: string) => formFiles.find((f) => f.id === id)?.title.tr ?? id;
const callTitle = (id: string) => callFiles.find((c) => c.id === id)?.title.tr ?? id;
const questionLabel = (formId: string, qid: string) => formFiles.find((f) => f.id === formId)?.questions.find((q) => q.id === qid)?.text.tr;

/* ---------- state ---------- */
type Tab = 'summary' | 'people' | 'tests' | 'calls' | 'feedback';
interface Sort {
  key: string;
  dir: 1 | -1;
}

let participants: Participant[] = [];
let keys: Record<string, Record<string, string>> = {};
let keyKind = 'configured';
let filters: Filters = { ...noFilters };
let tab: Tab = 'summary';
let openPerson: string | null = null;
let peopleSort: Sort = { key: 'firstSeen', dir: -1 };

const root = document.getElementById('root')!;
const GENDER = { female: 'Kadın', male: 'Erkek', na: 'Belirtmemiş' } as const;
const FB = { yes: 'Evet', partly: 'Kısmen', no: 'Hayır' } as const;
const FBQ = { clarity: 'Anlaşılır mıydı?', navigation: 'Yolunu bulmak kolay mıydı?', readability: 'Yazılar yeterince büyük müydü?', audio: 'Ses anlaşılır mıydı?' } as const;
const when = (iso: string) => new Date(iso).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' });
const pctText = (x: number | null) => (x === null ? '–' : `%${fmt(x * 100, 0)}`);

/* ---------- network ---------- */
const api = (path: string, init?: RequestInit) => fetch(path, { credentials: 'same-origin', ...init });

async function load(): Promise<boolean> {
  const res = await api('/api/admin/data');
  if (res.status === 401) return false;
  if (!res.ok) throw new Error(String(res.status));
  const data = await res.json();
  participants = data.participants;
  keys = data.keys ?? {};
  keyKind = data.keyKind;
  return true;
}

/* ---------- login ---------- */
function loginView(message = ''): void {
  clear(root);
  const input = h('input', { type: 'password', id: 'pw', name: 'password', autocomplete: 'current-password', required: true });
  const form = h(
    'form',
    {
      class: 'login',
      onsubmit: async (e: Event) => {
        e.preventDefault();
        const res = await api('/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: input.value }) });
        if (res.ok) return void start();
        loginView(res.status === 429 ? 'Çok fazla deneme. Biraz bekleyip tekrar deneyin.' : res.status === 503 ? 'Panel kapalı: sunucuda ADMIN_PASSWORD ayarlanmamış.' : 'Şifre yanlış.');
      },
    },
    h('h1', null, 'Sonuç paneli'),
    h('p', null, 'CyberSafe Seniors araştırma ekibi için.'),
    h('label', { for: 'pw' }, 'Şifre'),
    input,
    message ? h('p', { class: 'error', role: 'alert' }, message) : null,
    h('button', { class: 'btn', type: 'submit' }, 'Giriş yap'),
  );
  root.append(h('main', { id: 'main' }, form));
  input.focus();
}

/* ---------- small pieces ---------- */
function kpi(label: string, value: string, note = '', tone = ''): HTMLElement {
  return h('div', { class: `kpi ${tone}` }, h('p', { class: 'kpi__label' }, label), h('p', { class: 'kpi__value' }, value), note ? h('p', { class: 'kpi__note' }, note) : null);
}

/** A horizontal bar for a share (0..1), with the number written next to it. */
function bar(share: number | null, tone: 'good' | 'bad' | 'plain' = 'plain'): HTMLElement {
  return h(
    'span',
    { class: 'bar' },
    h('span', { class: `bar__track` }, h('span', { class: `bar__fill bar__fill--${tone}`, style: `width:${share === null ? 0 : Math.round(share * 100)}%` })),
    h('span', { class: 'bar__num' }, pctText(share)),
  );
}

function empty(text: string): HTMLElement {
  return h('p', { class: 'empty' }, text);
}

async function remove(path: string, question: string): Promise<boolean> {
  if (!window.confirm(question)) return false;
  const res = await api(path, { method: 'DELETE' });
  if (!res.ok) {
    window.alert('Silinemedi. Sayfayı yenileyip tekrar deneyin.');
    return false;
  }
  await load();
  return true;
}

/* ---------- tabs ---------- */
const results = h('div', { id: 'results' });

function summaryTab(people: Person[]): Node[] {
  const matched = people.filter((p) => p.gain !== null);
  const gain = matched.length ? matched.reduce((a, p) => a + p.gain!, 0) / matched.length : null;
  const preDone = people.filter((p) => Object.keys(p.pre).length === formFiles.length).length;
  const postDone = people.filter((p) => Object.keys(p.post).length === formFiles.length).length;
  const practiced = people.filter((p) => p.sms || Object.keys(p.calls).length).length;

  const kpis = h(
    'section',
    { class: 'kpis', 'aria-label': 'Özet sayılar' },
    kpi('Katılımcı', String(people.length), `${people.reduce((a, p) => a + p.results.length, 0)} kayıt`),
    kpi('Ön testi bitiren', String(preDone), `${formFiles.length} formun hepsi`),
    kpi('Alıştırma yapan', String(practiced), 'SMS veya arama'),
    kpi('Son testi bitiren', String(postDone), `${formFiles.length} formun hepsi`),
    kpi('Ortalama gelişim', gain === null ? '–' : signed(gain), gain === null ? 'Aynı formu iki kez çözen yok' : `Form başına, hedef +${TARGET_GAIN} (${matched.length} kişi)`, gain === null ? '' : gain >= TARGET_GAIN ? 'kpi--good' : 'kpi--warn'),
  );

  const insights = buildInsights(people, filters, { formTitle, questionLabel, callTitle });
  const icons = { good: 'check', warn: 'warning', note: 'info' } as const;
  const insightCard = h(
    'section',
    { class: 'insights', 'aria-labelledby': 'insights-title' },
    h('div', { class: 'insights__head' }, icon('info', 26), h('h2', { id: 'insights-title' }, 'Analiz özeti')),
    h('p', { class: 'insights__sub' }, 'İstatistik kurallarıyla üretilir; hiçbir veri bir yapay zekâ servisine gönderilmez. Seçili filtrelere göre değişir.'),
    h('ul', null, insights.map((i) => h('li', { class: i.tone }, icon(icons[i.tone], 22), h('span', null, i.text)))),
  );

  const perForm = h(
    'section',
    { 'aria-labelledby': 'forms-title' },
    h('h2', { id: 'forms-title' }, 'Formlara göre ön ve son test'),
    h(
      'div',
      { class: 'table-wrap' },
      h(
        'table',
        null,
        h('caption', null, 'Ortalama doğru sayısı (10 üzerinden). Gelişim yalnızca aynı formu iki kez çözenler üzerinden hesaplanır.'),
        h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Form'), h('th', { scope: 'col' }, 'Ön test'), h('th', { scope: 'col' }, 'Son test'), h('th', { scope: 'col' }, 'Gelişim'))),
        h(
          'tbody',
          null,
          formFiles.map((f) => {
            const s = formStats(people, f.id, f.questions.map((q) => q.id));
            return h(
              'tr',
              null,
              h('th', { scope: 'row' }, f.title.tr),
              h('td', { class: 'num' }, s.preMean === null ? '–' : `${fmt(s.preMean)} (${s.preN} kişi)`),
              h('td', { class: 'num' }, s.postMean === null ? '–' : `${fmt(s.postMean)} (${s.postN} kişi)`),
              h('td', { class: `num ${s.gain === null ? '' : s.gain >= TARGET_GAIN ? 'gain-up' : s.gain < 0 ? 'gain-down' : ''}` }, s.gain === null ? '–' : `${signed(s.gain)} (${s.pairs} kişi)`),
            );
          }),
        ),
      ),
    ),
  );
  return [kpis, insightCard, perForm];
}

function personScores(p: Person, phase: 'pre' | 'post'): string {
  const s = sumScores(phase === 'pre' ? p.pre : p.post);
  if (!s) return '–';
  const n = Object.keys(phase === 'pre' ? p.pre : p.post).length;
  return `${s.score}/${s.total}${n < formFiles.length ? ` (${n} form)` : ''}`;
}

function resultLabel(r: Result): string {
  if (r.kind === 'test') return `${r.phase === 'post' ? 'Son test' : 'Ön test'}: ${formTitle(r.activityId)}`;
  if (r.kind === 'call') return `Arama: ${callTitle(r.activityId)}`;
  if (r.kind === 'sms') return 'SMS alıştırması';
  return 'Görüş formu';
}

function resultValue(r: Result): string {
  if (r.kind === 'feedback') {
    const a = r.answers as Record<string, string>;
    const parts = FEEDBACK_QUESTIONS.filter((q) => a[q]).map((q) => `${FBQ[q]} ${FB[a[q] as keyof typeof FB]}`);
    return [...parts, a.comment ? `“${a.comment}”` : ''].filter(Boolean).join(' · ');
  }
  if (r.score === null || !r.total) return '–';
  return r.kind === 'call' ? `${r.score}/${r.total} güvenli seçim` : `${r.score}/${r.total} doğru`;
}

/** A valid element id for a person's detail (names contain spaces). */
const detailId = (p: Person) => `detail-${encodeURIComponent(p.key).replace(/%/g, '_')}`;

function personDetail(p: Person): HTMLElement {
  return h(
    'div',
    { class: 'detail', id: detailId(p) },
    h(
      'div',
      { class: 'detail__head' },
      h('p', null, `İlk kayıt: ${when(p.firstSeen)} · ${p.participants.length > 1 ? `${p.participants.length} kez giriş yaptı` : 'Bir kez giriş yaptı'}`),
      h(
        'button',
        {
          type: 'button',
          class: 'btn btn--danger btn--small',
          onclick: async () => {
            const ok = await remove(`/api/admin/participants/${encodeURIComponent(p.participants[p.participants.length - 1].id)}`, `${p.name} ve bu girişe ait tüm cevaplar kalıcı olarak silinsin mi?`);
            if (ok) {
              if (p.participants.length === 1) openPerson = null;
              renderResults();
            }
          },
        },
        p.participants.length > 1 ? 'Son girişi sil' : 'Kişiyi sil',
      ),
    ),
    p.results.length
      ? h(
          'table',
          { class: 'detail__table' },
          h('caption', { class: 'visually-hidden' }, `${p.name}: tüm cevaplar`),
          h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Tarih'), h('th', { scope: 'col' }, 'Etkinlik'), h('th', { scope: 'col' }, 'Sonuç'), h('th', { scope: 'col' }, h('span', { class: 'visually-hidden' }, 'İşlem')))),
          h(
            'tbody',
            null,
            [...p.results].reverse().map((r) =>
              h(
                'tr',
                null,
                h('td', null, when(r.createdAt)),
                h('th', { scope: 'row' }, resultLabel(r)),
                h('td', null, resultValue(r)),
                h(
                  'td',
                  null,
                  h(
                    'button',
                    {
                      type: 'button',
                      class: 'btn btn--danger btn--small',
                      'aria-label': `${resultLabel(r)} kaydını sil`,
                      onclick: async () => {
                        if (await remove(`/api/admin/results/${r.id}`, `${p.name}: “${resultLabel(r)}” kaydı kalıcı olarak silinsin mi?`)) renderResults();
                      },
                    },
                    'Sil',
                  ),
                ),
              ),
            ),
          ),
        )
      : empty('Bu kişi henüz bir etkinlik bitirmedi.'),
  );
}

function peopleTab(people: Person[]): Node[] {
  type Cell = string | number | null;
  const get = (p: Person, k: string): Cell =>
    ({
      name: p.name,
      gender: GENDER[p.gender],
      age: p.age,
      firstSeen: p.firstSeen,
      pre: sumScores(p.pre)?.score ?? null,
      post: sumScores(p.post)?.score ?? null,
      gain: p.gain,
      sms: p.sms?.score ?? null,
      calls: Object.keys(p.calls).length,
    })[k] ?? null;
  const sorted = [...people].sort((a, b) => {
    const x = get(a, peopleSort.key);
    const y = get(b, peopleSort.key);
    if (x === null && y === null) return 0;
    if (x === null) return 1;
    if (y === null) return -1;
    const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'tr');
    return c * peopleSort.dir;
  });
  const head = (label: string, key: string) => {
    const active = peopleSort.key === key;
    return h(
      'th',
      { scope: 'col', 'aria-sort': active ? (peopleSort.dir === 1 ? 'ascending' : 'descending') : 'none' },
      h('button', { type: 'button', onclick: () => { peopleSort = { key, dir: active ? (peopleSort.dir === 1 ? -1 : 1) : 1 }; renderResults(); } }, label, h('span', { 'aria-hidden': 'true' }, active ? (peopleSort.dir === 1 ? '▲' : '▼') : '↕')),
    );
  };
  if (!sorted.length) return [empty('Bu filtrelerle katılımcı yok.')];
  return [
    h(
      'div',
      { class: 'table-wrap' },
      h(
        'table',
        null,
        h('caption', null, 'Bir kişinin tüm cevaplarını görmek için adına basın. Başlığa basarak sıralayın.'),
        h('thead', null, h('tr', null, head('Ad soyad', 'name'), head('Cinsiyet', 'gender'), head('Yaş', 'age'), head('Kayıt', 'firstSeen'), head('Ön test', 'pre'), head('Son test', 'post'), head('Gelişim', 'gain'), head('SMS', 'sms'), head('Arama', 'calls'))),
        h(
          'tbody',
          null,
          sorted.flatMap((p) => {
            const open = openPerson === p.key;
            const row = h(
              'tr',
              { class: open ? 'is-open' : '' },
              h(
                'th',
                { scope: 'row' },
                h('button', { type: 'button', class: 'linkish', 'aria-expanded': String(open), 'aria-controls': detailId(p), onclick: () => { openPerson = open ? null : p.key; renderResults(); } }, icon('chevronRight', 20), p.name),
              ),
              h('td', null, GENDER[p.gender]),
              h('td', { class: 'num' }, String(p.age)),
              h('td', null, when(p.firstSeen)),
              h('td', { class: 'num' }, personScores(p, 'pre')),
              h('td', { class: 'num' }, personScores(p, 'post')),
              h('td', { class: `num ${p.gain === null ? '' : p.gain >= TARGET_GAIN ? 'gain-up' : p.gain < 0 ? 'gain-down' : ''}` }, p.gain === null ? '–' : signed(p.gain)),
              h('td', { class: 'num' }, p.sms ? `${p.sms.score}/${p.sms.total}` : '–'),
              h('td', { class: 'num' }, `${Object.keys(p.calls).length}/${callFiles.length}`),
            );
            return open ? [row, h('tr', { class: 'detail-row' }, h('td', { colspan: 9 }, personDetail(p)))] : [row];
          }),
        ),
      ),
    ),
  ];
}

function testsTab(people: Person[]): Node[] {
  return formFiles.map((f) => {
    const s = formStats(people, f.id, f.questions.map((q) => q.id));
    const key = keys[f.id] ?? {};
    return h(
      'section',
      { class: 'block', 'aria-labelledby': `t-${f.id}` },
      h('h2', { id: `t-${f.id}` }, f.title.tr),
      h('p', { class: 'block__sub' }, `Ön test: ${s.preN} kişi${s.preMean === null ? '' : `, ortalama ${fmt(s.preMean)}/10`}. Son test: ${s.postN} kişi${s.postMean === null ? '' : `, ortalama ${fmt(s.postMean)}/10`}.${s.gain === null ? '' : ` Gelişim ${signed(s.gain)} (${s.pairs} kişi).`}`),
      h(
        'div',
        { class: 'table-wrap' },
        h(
          'table',
          null,
          h('caption', { class: 'visually-hidden' }, `${f.title.tr}: soru başına yanlış oranı`),
          h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Soru'), h('th', { scope: 'col' }, 'Doğru cevap'), h('th', { scope: 'col' }, 'Ön testte yanlış'), h('th', { scope: 'col' }, 'Son testte yanlış'))),
          h(
            'tbody',
            null,
            f.questions.map((q, i) => {
              const st = s.questions[i];
              const right = q.options.find((o) => o.id === key[q.id]);
              return h(
                'tr',
                null,
                h('th', { scope: 'row', class: 'qtext' }, `${i + 1}. ${q.text.tr}`),
                h('td', null, right ? `${right.id.toUpperCase()}) ${right.label.tr}` : '–'),
                h('td', null, bar(st.preWrong, 'bad'), h('span', { class: 'bar__n' }, `${st.preN} cevap`)),
                h('td', null, bar(st.postWrong, 'bad'), h('span', { class: 'bar__n' }, `${st.postN} cevap`)),
              );
            }),
          ),
        ),
      ),
    );
  });
}

function callsTab(people: Person[]): Node[] {
  return callFiles.map((c) => {
    const s = callStats(people, c.id);
    const decisionIds = Object.keys(c.nodes).filter((id) => c.nodes[id].choices);
    return h(
      'section',
      { class: 'block', 'aria-labelledby': `c-${c.id}` },
      h('h2', { id: `c-${c.id}` }, c.title.tr),
      h('p', { class: 'block__sub' }, s.n ? `${s.n} kişi bitirdi. Ortalama ${fmt(s.meanSafe!)} / ${s.total} güvenli seçim.` : 'Henüz bitiren yok.'),
      s.n
        ? h(
            'ol',
            { class: 'decisions' },
            decisionIds.map((id) => {
              const node = c.nodes[id];
              const counts = s.nodes[id] ?? [];
              const n = counts.reduce((a, b) => a + (b ?? 0), 0);
              return h(
                'li',
                null,
                h('p', { class: 'decisions__q' }, node.text.tr),
                h(
                  'ul',
                  null,
                  node.choices!.map((ch, i) =>
                    h(
                      'li',
                      { class: ch.safe ? 'is-safe' : 'is-risky' },
                      h('span', { class: 'decisions__tag' }, ch.safe ? 'Güvenli' : 'Riskli'),
                      h('span', { class: 'decisions__label' }, ch.label.tr),
                      bar(n ? (counts[i] ?? 0) / n : null, ch.safe ? 'good' : 'bad'),
                    ),
                  ),
                ),
              );
            }),
          )
        : null,
    );
  });
}

function feedbackTab(people: Person[]): Node[] {
  const s = feedbackStats(people);
  if (!s.n) return [empty('Henüz görüş formu dolduran yok.')];
  return [
    h('p', { class: 'block__sub' }, `${s.n} kişi görüş formunu doldurdu.`),
    h(
      'div',
      { class: 'table-wrap' },
      h(
        'table',
        null,
        h('caption', { class: 'visually-hidden' }, 'Görüş formu cevapları'),
        h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Soru'), h('th', { scope: 'col' }, 'Evet'), h('th', { scope: 'col' }, 'Kısmen'), h('th', { scope: 'col' }, 'Hayır'))),
        h(
          'tbody',
          null,
          FEEDBACK_QUESTIONS.map((q) => {
            const c = s.counts[q];
            const n = c.yes + c.partly + c.no;
            return h('tr', null, h('th', { scope: 'row' }, FBQ[q]), h('td', null, bar(n ? c.yes / n : null, 'good')), h('td', null, bar(n ? c.partly / n : null)), h('td', null, bar(n ? c.no / n : null, 'bad')));
          }),
        ),
      ),
    ),
    h('h2', null, 'Yorumlar'),
    s.comments.length ? h('ul', { class: 'comments' }, s.comments.map((c) => h('li', null, h('p', null, c.text), h('p', { class: 'comments__meta' }, `${c.name} · ${when(c.at)}`)))) : empty('Yorum yazan yok.'),
  ];
}

function renderResults(): void {
  const people = groupPeople(applyFilters(participants, filters));
  const tabs: [Tab, string][] = [
    ['summary', 'Özet'],
    ['people', `Katılımcılar (${people.length})`],
    ['tests', 'Testler'],
    ['calls', 'Aramalar'],
    ['feedback', 'Görüşler'],
  ];
  const bar = h(
    'div',
    { class: 'tabs', role: 'group', 'aria-label': 'Görünüm' },
    tabs.map(([t, label]) => h('button', { type: 'button', class: 'btn btn--secondary', 'aria-pressed': String(tab === t), onclick: () => { tab = t; renderResults(); } }, label)),
  );
  const body = tab === 'summary' ? summaryTab(people) : tab === 'people' ? peopleTab(people) : tab === 'tests' ? testsTab(people) : tab === 'calls' ? callsTab(people) : feedbackTab(people);
  clear(results);
  results.append(bar, ...body);
}

/* ---------- filters ---------- */
function filterBar(): HTMLElement {
  const num = (v: string) => (v.trim() === '' ? null : Number.isFinite(Number(v)) ? Number(v) : null);
  const ageMin = h('input', { type: 'number', id: 'f-min', min: 18, max: 110, inputmode: 'numeric', oninput: (e: Event) => { filters.ageMin = num((e.target as HTMLInputElement).value); renderResults(); } });
  const ageMax = h('input', { type: 'number', id: 'f-max', min: 18, max: 110, inputmode: 'numeric', oninput: (e: Event) => { filters.ageMax = num((e.target as HTMLInputElement).value); renderResults(); } });
  const gender = h(
    'select',
    { id: 'f-gender', onchange: (e: Event) => { filters.gender = (e.target as HTMLSelectElement).value as Filters['gender']; renderResults(); } },
    h('option', { value: 'all' }, 'Hepsi'),
    ...(['female', 'male', 'na'] as Gender[]).map((g) => h('option', { value: g }, GENDER[g])),
  );
  const search = h('input', { type: 'search', id: 'f-q', placeholder: 'Ad veya soyad', oninput: (e: Event) => { filters.q = (e.target as HTMLInputElement).value; renderResults(); } });
  const setAge = (min: number | null, max: number | null) => {
    filters.ageMin = min;
    filters.ageMax = max;
    ageMin.value = min === null ? '' : String(min);
    ageMax.value = max === null ? '' : String(max);
    renderResults();
  };
  const chip = (label: string, min: number | null, max: number | null) => h('button', { type: 'button', class: 'btn btn--secondary btn--small', onclick: () => setAge(min, max) }, label);
  return h(
    'form',
    { class: 'filters', role: 'search', 'aria-label': 'Filtreler', onsubmit: (e: Event) => e.preventDefault() },
    h('label', null, 'Cinsiyet', gender),
    h('label', null, 'En az yaş', ageMin),
    h('label', null, 'En çok yaş', ageMax),
    h('div', { class: 'chips', role: 'group', 'aria-label': 'Hızlı yaş seçimi' }, chip('65–69', 65, 69), chip('70+', 70, null), chip('Tüm yaşlar', null, null)),
    h('label', null, 'Ara', search),
    h(
      'button',
      {
        type: 'button',
        class: 'btn btn--secondary',
        onclick: () => {
          filters = { ...noFilters };
          gender.value = 'all';
          search.value = '';
          setAge(null, null);
        },
      },
      'Filtreleri temizle',
    ),
  );
}

/* ---------- main view ---------- */
function mainView(): void {
  clear(root);
  const reload = async () => {
    if (await load()) renderResults();
    else loginView();
  };
  root.append(
    h(
      'div',
      { class: 'wrap' },
      h(
        'header',
        { class: 'topbar' },
        h('h1', null, 'CyberSafe Seniors · Sonuç paneli'),
        h(
          'div',
          { class: 'topbar__actions' },
          h('button', { type: 'button', class: 'btn btn--secondary', onclick: () => void reload() }, 'Yenile'),
          h('a', { class: 'btn btn--secondary', href: '/api/admin/export.csv', download: 'cybersafe-sonuclar.csv' }, 'CSV indir'),
          h(
            'button',
            {
              type: 'button',
              class: 'btn btn--secondary',
              onclick: async () => {
                await api('/api/admin/logout', { method: 'POST' });
                loginView();
              },
            },
            'Çıkış',
          ),
        ),
      ),
      h(
        'main',
        { id: 'main' },
        keyKind === 'missing'
          ? h('div', { class: 'banner', role: 'alert' }, h('strong', null, 'Cevap anahtarı bulunamadı. '), 'Testler kaydediliyor ama puanlanmıyor. Sunucuda data/answer-keys.json dosyasını yerine koyup uygulamayı yeniden başlatın.')
          : null,
        h('div', { class: 'banner banner--info', role: 'note' }, 'Bu sayfada katılımcıların adı, yaşı ve cinsiyeti görünür. Ekran görüntüsünü veya dışa aktarılan dosyayı araştırma ekibi dışında paylaşmayın.'),
        filterBar(),
        results,
      ),
    ),
  );
  renderResults();
}

async function start(): Promise<void> {
  try {
    if (await load()) mainView();
    else loginView();
  } catch {
    clear(root);
    root.append(h('main', { id: 'main', class: 'wrap' }, h('p', { class: 'error', role: 'alert' }, 'Sunucuya ulaşılamadı. Sayfayı yenileyin.')));
  }
}

void start();
