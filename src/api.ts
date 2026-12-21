/** The only network calls the site makes: same-origin, only when a test form is finished. */
export type Gender = 'female' | 'male' | 'na';

export interface Participant {
  firstName: string;
  lastName: string;
  gender: Gender;
  age: number;
}

export interface ModuleSummary {
  smsCorrect: number;
  smsTotal: number;
  callSafe: number;
  callTotal: number;
}

export interface SubmissionPayload extends Participant {
  formId: string;
  consent: true;
  answers: Record<string, string>;
  modules: ModuleSummary | null;
  lang: string;
}

export async function submitResult(payload: SubmissionPayload): Promise<boolean> {
  try {
    const res = await fetch('/api/submissions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return res.ok;
  } catch {
    return false;
  }
}
