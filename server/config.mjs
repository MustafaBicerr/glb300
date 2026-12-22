// Server settings. Everything comes from environment variables, so no secret
// ever lives in the (public) repository.
import { resolve } from 'node:path';

export function loadConfig(env = process.env) {
  return {
    port: Number(env.PORT ?? 3000),
    host: env.HOST ?? '0.0.0.0',
    /** Folder for the SQLite file and the (private) answer key. Mount it as a volume. */
    dataDir: resolve(env.DATA_DIR ?? './data'),
    /** The public content files (scenarios, test forms), used to check and score results. */
    contentDir: resolve(env.CONTENT_DIR ?? './content'),
    /** The built website (output of `npm run build`). */
    distDir: resolve(env.DIST_DIR ?? './dist'),
    /** Password for the monitoring panel. Empty = panel disabled. */
    adminPassword: env.ADMIN_PASSWORD ?? '',
    /** Signs panel sessions. If empty, a random one is made at start (sessions end on restart). */
    sessionSecret: env.SESSION_SECRET ?? '',
    /** Optional explicit path of the private answer key file. */
    keysFile: env.ANSWER_KEYS_FILE ?? '',
    /** Set to 1 when running behind a reverse proxy (Caddy/nginx) that sets X-Forwarded-*. */
    trustProxy: env.TRUST_PROXY === '1',
  };
}
