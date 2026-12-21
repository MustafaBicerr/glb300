import './admin.css';
import { clear, h } from '../dom';
import { icon } from '../icons';
import { applyFilters, buildInsights, fmt, groupPeople, noFilters, TARGET_GAIN, type Filters, type Gender, type Person, type Row } from './analysis';

/* ---------- question texts (public content, used to explain the analysis) ---------- */
type FormFile = { id: string; questions: { id: string; text: { tr: string } }[] };
const formFiles = Object.values(import.meta.glob('../../content/tests/*.json', { eager: true, import: 'default' })) as FormFile[];
function questionLabel(formId: string, qid: string): string | undefined {
  return formFiles.find((f) => f.id === formId)?.questions.find((q) => q.id === qid)?.text.tr;
}

/* ---------- state ---------- */
interface Meta {
  keyKind: 'configured' | 'example';
  forms: { id: string; phase: 'pre' | 'post'; total: number }[];
}
type Tab = 'people' | 'records';
interface Sort {
  key: string;
  dir: 1 | -1;
}

let rows: Row[] = [];
let meta: Meta | null = null;
let filters: Filters = { ...noFilters };
let tab: Tab = 'people';
const sorts: Record<Tab, Sort> = { people: { key: 'name', dir: 1 }, records: { key: 'createdAt', dir: -1 } };

const root = document.getElementById('root')!;
const GENDER = { female: 'Kadın', male: 'Erkek', na: 'Belirtmemiş' } as const;
const when = (iso: string) => new Date(iso).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' });
const pts = (r: Row | null) => (r && r.score !== null && r.total ? `${r.score}/${r.total}` : '–');
const pct = (n: number | null, d: number | null) => (n !== null && d ? Math.round((n / d) * 100) : null);

/* ---------- network ---------- */
async function api(path: string, init?: RequestInit): Promise<Response> {
  return fetch(path, { credentials: 'same-origin', ...init });
}

async function load(): Promise<boolean> {
  const res = await api('/api/admin/submissions');
  if (res.status === 401) return false;
  if (!res.ok) throw new Error(String(res.status));
  const data = await res.json();
  meta = { keyKind: data.keyKind, forms: data.forms };
  rows = data.submissions;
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

/* ---------- sorting ---------- */
type Cell = string | number | null;
function sortRows<T>(items: T[], get: (x: T, key: string) => Cell, s: Sort): T[] {
  return [...items].sort((a, b) => {
    const x = get(a, s.key);
    const y = get(b, s.key);
    if (x === null && y === null) return 0;
    if (x === null) return 1; // empty values always last
    if (y === null) return -1;
    const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'tr');
    return c * s.dir;
  });
}

function headerCell(label: string, key: string, which: Tab, rerender: () => void): HTMLElement {
  const s = sorts[which];
  const active = s.key === key;
  return h(
    'th',
    { scope: 'col', 'aria-sort': active ? (s.dir === 1 ? 'ascending' : 'descending') : 'none' },
    h(
      'button',
      {
        type: 'button',
        onclick: () => {
          sorts[which] = { key, dir: active ? (s.dir === 1 ? -1 : 1) : 1 };
          rerender();
        },
      },
      label,
      h('span', { 'aria-hidden': 'true' }, active ? (s.dir === 1 ? '▲' : '▼') : '↕'),
    ),
  );
}

/* ---------- results area ---------- */
const results = h('div', { id: 'results' });

function kpi(label: string, value: string, note = ''): HTMLElement {
  return h('div', { class: 'kpi' }, h('p', { class: 'kpi__label' }, label), h('p', { class: 'kpi__value' }, value), note ? h('p', { class: 'kpi__note' }, note) : null);
}

function renderResults(): void {
  const filtered = applyFilters(rows, filters);
  const people = groupPeople(filtered);
  const matched = people.filter((p) => p.gain !== null);
  const preScores = people.filter((p) => p.pre?.score != null).map((p) => p.pre!.score!);
  const postScores = people.filter((p) => p.post?.score != null).map((p) => p.post!.score!);
  const avg = (xs: number[]) => (xs.length ? fmt(xs.reduce((a, b) => a + b, 0) / xs.length) : '–');
  const gainAvg = matched.length ? matched.reduce((a, p) => a + p.gain!, 0) / matched.length : null;

  const kpis = h(
    'section',
    { class: 'kpis', 'aria-label': 'Özet sayılar' },
    kpi('Kişi', String(people.length), `${filtered.length} kayıt`),
    kpi('Ön test ortalaması', avg(preScores), `${preScores.length} kişi`),
    kpi('Son test ortalaması', avg(postScores), `${postScores.length} kişi`),
    kpi('Ortalama gelişim', gainAvg === null ? '–' : `${gainAvg >= 0 ? '+' : ''}${fmt(gainAvg)}`, gainAvg === null ? 'Hem ön hem son testi bitiren yok' : `Hedef +${TARGET_GAIN} · ${matched.length} kişi`),
  );

  const insights = buildInsights(filtered, filters, { questionLabel });
  const icons = { good: 'check', warn: 'warning', note: 'info' } as const;
  const insightCard = h(
    'section',
    { class: 'insights', 'aria-labelledby': 'insights-title' },
    h('div', { class: 'insights__head' }, icon('info', 26), h('h2', { id: 'insights-title' }, 'Otomatik analiz özeti')),
    h('p', { class: 'insights__sub' }, 'İstatistik kurallarıyla üretilir; hiçbir veri bir yapay zekâ servisine gönderilmez. Seçili filtrelere göre değişir.'),
    h('ul', null, insights.map((i) => h('li', { class: i.tone }, icon(icons[i.tone], 22), h('span', null, i.text)))),
  );

  const tabs = h(
    'div',
    { class: 'tabs', role: 'group', 'aria-label': 'Görünüm' },
    ...(['people', 'records'] as Tab[]).map((t) =>
      h('button', { type: 'button', class: 'btn btn--secondary', 'aria-pressed': String(tab === t), onclick: () => { tab = t; renderResults(); } }, t === 'people' ? `Katılımcılar (${people.length})` : `Tüm kayıtlar (${filtered.length})`),
    ),
  );

  clear(results);
  results.append(kpis, insightCard, tabs, tab === 'people' ? peopleTable(people) : recordsTable(filtered));
}

function peopleTable(people: Person[]): HTMLElement {
  const get = (p: Person, k: string): Cell =>
    ({
      name: p.name,
      gender: GENDER[p.gender],
      age: p.age,
      pre: p.pre?.score ?? null,
      post: p.post?.score ?? null,
      gain: p.gain,
      sms: pct(p.post?.smsCorrect ?? p.pre?.smsCorrect ?? null, p.post?.smsTotal ?? p.pre?.smsTotal ?? null),
      call: pct(p.post?.callSafe ?? p.pre?.callSafe ?? null, p.post?.callTotal ?? p.pre?.callTotal ?? null),
    })[k] ?? null;
  const sorted = sortRows(people, get, sorts.people);
  const re = renderResults;
  return h(
    'div',
    { class: 'table-wrap' },
    sorted.length
      ? h(
          'table',
          null,
          h('caption', null, 'Katılımcılar: isim, cinsiyet ve yaşa göre. Başlığa basarak sıralayın.'),
          h('thead', null, h('tr', null, headerCell('Ad soyad', 'name', 'people', re), headerCell('Cinsiyet', 'gender', 'people', re), headerCell('Yaş', 'age', 'people', re), headerCell('Ön test', 'pre', 'people', re), headerCell('Son test', 'post', 'people', re), headerCell('Gelişim', 'gain', 'people', re), headerCell('SMS %', 'sms', 'people', re), headerCell('Arama %', 'call', 'people', re))),
          h(
            'tbody',
            null,
            sorted.map((p) => {
              const sms = get(p, 'sms');
              const call = get(p, 'call');
              return h(
                'tr',
                null,
                h('th', { scope: 'row' }, p.name),
                h('td', null, GENDER[p.gender]),
                h('td', { class: 'num' }, String(p.age)),
                h('td', { class: 'num' }, pts(p.pre)),
                h('td', { class: 'num' }, pts(p.post)),
                h('td', { class: `num ${p.gain === null ? '' : p.gain > 0 ? 'gain-up' : p.gain < 0 ? 'gain-down' : ''}` }, p.gain === null ? '–' : `${p.gain > 0 ? '+' : ''}${p.gain}`),
                h('td', { class: 'num' }, sms === null ? '–' : `%${sms}`),
                h('td', { class: 'num' }, call === null ? '–' : `%${call}`),
              );
            }),
          ),
        )
      : h('p', { class: 'empty' }, 'Bu filtrelerle katılımcı yok.'),
  );
}

function recordsTable(list: Row[]): HTMLElement {
  const get = (r: Row, k: string): Cell =>
    ({
      createdAt: r.createdAt,
      name: `${r.firstName} ${r.lastName}`,
      gender: GENDER[r.gender],
      age: r.age,
      form: `${r.phase === 'pre' ? 'Ön' : r.phase === 'post' ? 'Son' : ''} ${r.formId}`,
      score: r.score,
      sms: pct(r.smsCorrect, r.smsTotal),
      call: pct(r.callSafe, r.callTotal),
    })[k] ?? null;
  const sorted = sortRows(list, get, sorts.records);
  const re = renderResults;
  return h(
    'div',
    { class: 'table-wrap' },
    sorted.length
      ? h(
          'table',
          null,
          h('caption', null, 'Tüm kayıtlar: her bitirilen test formu bir satırdır.'),
          h('thead', null, h('tr', null, headerCell('Tarih', 'createdAt', 'records', re), headerCell('Ad soyad', 'name', 'records', re), headerCell('Cinsiyet', 'gender', 'records', re), headerCell('Yaş', 'age', 'records', re), headerCell('Form', 'form', 'records', re), headerCell('Puan', 'score', 'records', re), headerCell('SMS %', 'sms', 'records', re), headerCell('Arama %', 'call', 'records', re), h('th', { scope: 'col' }, h('span', { class: 'visually-hidden' }, 'İşlem')))),
          h(
            'tbody',
            null,
            sorted.map((r) => {
              const sms = pct(r.smsCorrect, r.smsTotal);
              const call = pct(r.callSafe, r.callTotal);
              return h(
                'tr',
                null,
                h('td', null, when(r.createdAt)),
                h('th', { scope: 'row' }, `${r.firstName} ${r.lastName}`),
                h('td', null, GENDER[r.gender]),
                h('td', { class: 'num' }, String(r.age)),
                h('td', null, `${r.phase === 'pre' ? 'Ön test' : r.phase === 'post' ? 'Son test' : ''} (${r.formId})`),
                h('td', { class: 'num' }, pts(r)),
                h('td', { class: 'num' }, sms === null ? '–' : `%${sms}`),
                h('td', { class: 'num' }, call === null ? '–' : `%${call}`),
                h(
                  'td',
                  null,
                  h(
                    'button',
                    {
                      type: 'button',
                      class: 'btn btn--danger btn--small',
                      'aria-label': `${r.firstName} ${r.lastName} kaydını sil`,
                      onclick: async () => {
                        if (!window.confirm(`${r.firstName} ${r.lastName} kaydı kalıcı olarak silinsin mi?`)) return;
                        const res = await api(`/api/admin/submissions/${r.id}`, { method: 'DELETE' });
                        if (res.ok) {
                          rows = rows.filter((x) => x.id !== r.id);
                          renderResults();
                        }
                      },
                    },
                    'Sil',
                  ),
                ),
              );
            }),
          ),
        )
      : h('p', { class: 'empty' }, 'Bu filtrelerle kayıt yok.'),
  );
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
  const phase = h(
    'select',
    { id: 'f-phase', onchange: (e: Event) => { filters.phase = (e.target as HTMLSelectElement).value as Filters['phase']; renderResults(); } },
    h('option', { value: 'all' }, 'Ön ve son test'),
    h('option', { value: 'pre' }, 'Yalnızca ön test'),
    h('option', { value: 'post' }, 'Yalnızca son test'),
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
    h('label', null, 'Test', phase),
    h('label', null, 'Ara', search),
    h(
      'button',
      {
        type: 'button',
        class: 'btn btn--secondary',
        onclick: () => {
          filters = { ...noFilters };
          gender.value = 'all';
          phase.value = 'all';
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
  const refresh = async () => {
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
          h('button', { type: 'button', class: 'btn btn--secondary', onclick: () => void refresh() }, 'Yenile'),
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
        meta?.keyKind === 'example'
          ? h('div', { class: 'banner', role: 'note' }, h('strong', null, 'Cevap anahtarı örnektir. '), 'Puanlar yer tutucu sorulara göre hesaplanıyor, gerçek değildir. PSY’nin anahtarı sunucuda data/answer-keys.json dosyasına konunca düzelir.')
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
