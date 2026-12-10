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

const errors: string[] = [];

errors.push(...validateUi({ tr: file('ui.tr.json') as Record<string, unknown>, en: file('ui.en.json') as Record<string, unknown> }));

const smsRaw = file('sms.json');
if (smsRaw !== undefined) errors.push(...validateSms(smsRaw));

const callRaw = file('call.json');
if (callRaw !== undefined) errors.push(...validateCall(callRaw));

const tests: TestForm[] = [];
for (const [path, data] of Object.entries(files).sort(([a], [b]) => a.localeCompare(b))) {
  if (!path.startsWith('../content/tests/')) continue;
  const name = path.replace('../content/', '');
  const e = validateTestForm(data, name);
  errors.push(...e);
  if (e.length === 0) tests.push(data as TestForm);
}

export const contentErrors: readonly string[] = errors;

export const sms: SmsModule | undefined = smsRaw as SmsModule | undefined;
export const call: CallScenario | undefined = callRaw as CallScenario | undefined;
export const testForms: readonly TestForm[] = tests;

/** True when any scenario text is still an unreviewed draft (shown as a notice on screen). */
export function hasDraftContent(): boolean {
  return (
    sms?.status === 'draft' ||
    sms?.items.some((i) => i.status === 'draft') === true ||
    call?.status === 'draft' ||
    tests.some((t) => t.status === 'draft')
  );
}
