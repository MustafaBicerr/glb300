// Starts the real server (server/index.mjs) on the built site with a throw-away
// database, so the end-to-end checks exercise the same code as production.
import { spawn } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export async function startServer(port = 4173, { extraDist } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'cs-e2e-'));
  let distDir = join(process.cwd(), 'dist');
  if (extraDist) {
    // A copy of dist/ plus extra files (for example a test audio file).
    distDir = join(dir, 'dist');
    cpSync(join(process.cwd(), 'dist'), distDir, { recursive: true });
    extraDist(distDir);
  }
  const env = {
    ...process.env,
    PORT: String(port),
    HOST: '127.0.0.1',
    DATA_DIR: join(dir, 'data'),
    DIST_DIR: distDir,
    ADMIN_PASSWORD: 'e2e-password',
    SESSION_SECRET: 'e2e-secret',
    ANSWER_KEYS_FILE: join(process.cwd(), 'tests', 'fixtures', 'answer-keys.json'),
  };
  const child = spawn(process.execPath, ['server/index.mjs'], { env, stdio: ['ignore', 'pipe', 'pipe'] });
  const url = `http://127.0.0.1:${port}/`;
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('server did not start')), 8000);
    child.stdout.on('data', (d) => {
      if (String(d).includes('listening')) {
        clearTimeout(timer);
        resolve();
      }
    });
    child.on('exit', (code) => reject(new Error(`server exited early (${code})`)));
  });
  return {
    url,
    adminPassword: env.ADMIN_PASSWORD,
    close: async () => {
      child.kill('SIGTERM');
      await new Promise((r) => child.once('exit', r));
      rmSync(dir, { recursive: true, force: true });
    },
  };
}
