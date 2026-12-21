// SQLite storage (Node's built-in driver, no native add-ons to install).
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { CONSENT_VERSION } from './validate.mjs';

export function openDb(dataDir) {
  mkdirSync(dataDir, { recursive: true });
  const db = new DatabaseSync(join(dataDir, 'cybersafe.sqlite'));
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS submissions (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      created_at   TEXT NOT NULL,
      form_id      TEXT NOT NULL,
      first_name   TEXT NOT NULL,
      last_name    TEXT NOT NULL,
      person_key   TEXT NOT NULL,
      gender       TEXT NOT NULL CHECK (gender IN ('female','male','na')),
      age          INTEGER NOT NULL,
      answers      TEXT NOT NULL,
      sms_correct  INTEGER,
      sms_total    INTEGER,
      call_safe    INTEGER,
      call_total   INTEGER,
      lang         TEXT NOT NULL,
      consent_version TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS submissions_person ON submissions (person_key);
    CREATE TABLE IF NOT EXISTS revoked_sessions (
      sid TEXT PRIMARY KEY,
      exp INTEGER NOT NULL
    );
  `);
  return db;
}

/** Logged-out panel sessions, kept until they would have expired anyway. */
export function dbRevocations(db) {
  const has = db.prepare('SELECT 1 FROM revoked_sessions WHERE sid = ?');
  const add = db.prepare('INSERT OR REPLACE INTO revoked_sessions (sid, exp) VALUES (?, ?)');
  const prune = db.prepare('DELETE FROM revoked_sessions WHERE exp <= ?');
  return {
    has: (sid) => Boolean(has.get(sid)),
    add(sid, exp, now = Date.now()) {
      prune.run(Math.floor(now / 1000));
      add.run(sid, exp);
    },
  };
}

export function insertSubmission(db, v) {
  const r = db
    .prepare(
      `INSERT INTO submissions (created_at, form_id, first_name, last_name, person_key, gender, age, answers,
         sms_correct, sms_total, call_safe, call_total, lang, consent_version)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    )
    .run(
      new Date().toISOString(),
      v.formId,
      v.firstName,
      v.lastName,
      v.personKey,
      v.gender,
      v.age,
      JSON.stringify(v.answers),
      v.modules?.smsCorrect ?? null,
      v.modules?.smsTotal ?? null,
      v.modules?.callSafe ?? null,
      v.modules?.callTotal ?? null,
      v.lang,
      CONSENT_VERSION,
    );
  return Number(r.lastInsertRowid);
}

export function listSubmissions(db) {
  return db.prepare('SELECT * FROM submissions ORDER BY id DESC').all().map((r) => ({
    id: r.id,
    createdAt: r.created_at,
    formId: r.form_id,
    firstName: r.first_name,
    lastName: r.last_name,
    personKey: r.person_key,
    gender: r.gender,
    age: r.age,
    answers: JSON.parse(r.answers),
    smsCorrect: r.sms_correct,
    smsTotal: r.sms_total,
    callSafe: r.call_safe,
    callTotal: r.call_total,
    lang: r.lang,
  }));
}

export function deleteSubmission(db, id) {
  return Number(db.prepare('DELETE FROM submissions WHERE id = ?').run(id).changes) > 0;
}
