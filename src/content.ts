/**
 * Content loader. Every JSON file under /content is bundled at build time
 * (no runtime requests). Files are validated; problems are listed on screen
 * in development and fail `npm test` / `npm run build`.
 */
import type { CallScenario, SmsModule, TestForm } from './types';
import { validateCall, validateSms, validateTestForm, validateUi } from './validate';

const files = import.meta.glob('../content/**/*.json', { eager: true, import: 'default' }) as Record<string, unknown>;

function file(name: string): unknown {
  return files[`../content/${name}`];
}

function folder(prefix: string): [string, unknown][] {
  return Object.entries(files)
    .filter(([path]) => path.startsWith(`../content/${prefix}/`))
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([path, data]) => [path.replace('../content/', ''), data]);
}

const errors: string[] = [];

errors.push(...validateUi({ tr: file('ui.tr.json') as Record<string, unknown>, en: file('ui.en.json') as Record<string, unknown> }));

const smsRaw = file('sms.json');
if (smsRaw !== undefined) errors.push(...validateSms(smsRaw));

const callList: CallScenario[] = [];
for (const [name, data] of folder('calls')) {
  const e = validateCall(data, name);
  errors.push(...e);
  if (e.length === 0) callList.push(data as CallScenario);
}

const tests: TestForm[] = [];
for (const [name, data] of folder('tests')) {
  const e = validateTestForm(data, name);
  errors.push(...e);
  if (e.length === 0) tests.push(data as TestForm);
}

export const contentErrors: readonly string[] = errors;

export const sms: SmsModule | undefined = smsRaw as SmsModule | undefined;
export const calls: readonly CallScenario[] = callList;
export const testForms: readonly TestForm[] = tests;

export function findCall(id: string | undefined): CallScenario | undefined {
  return calls.find((c) => c.id === id);
}
