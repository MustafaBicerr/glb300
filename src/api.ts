/**
 * The only network calls the site makes, all to its own server:
 * sign-up (name, gender, age, consent) and one call per finished activity.
 */
import type { Gender } from './state';

export interface SignUp {
  firstName: string;
  lastName: string;
  gender: Gender;
  age: number;
  consent: true;
  lang: string;
}

export type ResultKind = 'test' | 'sms' | 'call' | 'feedback';

async function postJson(path: string, body: unknown): Promise<Response | null> {
  try {
    return await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  } catch {
    return null;
  }
}

/** Returns the participant id, or null when the server could not be reached. */
export async function signUp(details: SignUp): Promise<string | null> {
  const res = await postJson('/api/participants', details);
  if (!res?.ok) return null;
  const data = (await res.json()) as { id?: string };
  return typeof data.id === 'string' ? data.id : null;
}

export async function sendResult(participantId: string, kind: ResultKind, activityId: string, answers: unknown): Promise<boolean> {
  const res = await postJson('/api/results', { participantId, kind, activityId, answers });
  return Boolean(res?.ok);
}
