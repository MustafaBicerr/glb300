// SQLite storage (Node's built-in driver, no native add-ons to install).
//
// participants: one row per sign-up on the start screen (name, gender, age, consent).
// results:      one row per finished activity: a test form, the SMS module,
//               a phone-call scenario or the feedback form.
// The older `submissions` table (before 2026-12-22) is left as it is and no
// longer used; it was empty when the new tables were added.
import { randomBytes } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { CONSENT_VERSION } from './validate.mjs';

export function openDb(dataDir) {
  mkdirSync(dataDir, { recursive: true });
  const db = new DatabaseSync(join(dataDir, 'cybersafe.sqlite'));
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS participants (
      id              TEXT PRIMARY KEY,
      created_at      TEXT NOT NULL,
      first_name      TEXT NOT NULL,
      last_name       TEXT NOT NULL,
      person_key      TEXT NOT NULL,
      gender          TEXT NOT NULL CHECK (gender IN ('female','male','na')),
      age             INTEGER NOT NULL,
      lang            TEXT NOT NULL,
      consent_version TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS participants_person ON participants (person_key);
    CREATE TABLE IF NOT EXISTS results (
      id             INTEGER PRIMARY KEY AUTOINCREMENT,
      participant_id TEXT NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
      created_at     TEXT NOT NULL,
      kind           TEXT NOT NULL CHECK (kind IN ('test','sms','call','feedback')),
      activity_id    TEXT NOT NULL,
      phase          TEXT CHECK (phase IN ('pre','post')),
      answers        TEXT NOT NULL,
      score          INTEGER,
      total          INTEGER
    );
    CREATE INDEX IF NOT EXISTS results_participant ON results (participant_id);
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

export function insertParticipant(db, v, now = new Date()) {
  const id = randomBytes(16).toString('base64url');
  db.prepare(
    `INSERT INTO participants (id, created_at, first_name, last_name, person_key, gender, age, lang, consent_version)
     VALUES (?,?,?,?,?,?,?,?,?)`,
  ).run(id, now.toISOString(), v.firstName, v.lastName, v.personKey, v.gender, v.age, v.lang, CONSENT_VERSION);
  return id;
}

export function getParticipant(db, id) {
  return db.prepare('SELECT id, person_key AS personKey FROM participants WHERE id = ?').get(id) ?? null;
}

/**
 * A test is a pre-test when the same person (matched by name, so a reload or a
 * second visit counts) has not finished any learning module yet; otherwise it
 * is a post-test.
 */
export function phaseFor(db, personKey) {
  const row = db
    .prepare(
      `SELECT 1 FROM results r JOIN participants p ON p.id = r.participant_id
       WHERE p.person_key = ? AND r.kind IN ('sms','call') LIMIT 1`,
    )
    .get(personKey);
  return row ? 'post' : 'pre';
}

export function insertResult(db, v, phase, now = new Date()) {
  const r = db
    .prepare(
      `INSERT INTO results (participant_id, created_at, kind, activity_id, phase, answers, score, total)
       VALUES (?,?,?,?,?,?,?,?)`,
    )
    .run(v.participantId, now.toISOString(), v.kind, v.activityId, phase, JSON.stringify(v.answers), v.score, v.total);
  return Number(r.lastInsertRowid);
}

export function listParticipants(db) {
  const results = db.prepare('SELECT * FROM results ORDER BY id').all();
  const byParticipant = new Map();
  for (const r of results) {
    const list = byParticipant.get(r.participant_id) ?? [];
    list.push({
      id: r.id,
      createdAt: r.created_at,
      kind: r.kind,
      activityId: r.activity_id,
      phase: r.phase,
      answers: JSON.parse(r.answers),
      score: r.score,
      total: r.total,
    });
    byParticipant.set(r.participant_id, list);
  }
  return db
    .prepare('SELECT * FROM participants ORDER BY created_at DESC')
    .all()
    .map((p) => ({
      id: p.id,
      createdAt: p.created_at,
      firstName: p.first_name,
      lastName: p.last_name,
      personKey: p.person_key,
      gender: p.gender,
      age: p.age,
      lang: p.lang,
      consentVersion: p.consent_version,
      results: byParticipant.get(p.id) ?? [],
    }));
}

export function deleteParticipant(db, id) {
  return Number(db.prepare('DELETE FROM participants WHERE id = ?').run(id).changes) > 0;
}

export function deleteResult(db, id) {
  return Number(db.prepare('DELETE FROM results WHERE id = ?').run(id).changes) > 0;
}
