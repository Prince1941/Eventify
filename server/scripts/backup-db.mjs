import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { getEnv } from '../src/config/env.js';

/**
 * Safe timestamped MongoDB backup using compressed mongodump archive + retention pruning.
 * Env configuration:
 *   MONGODB_URI (required)
 *   BACKUP_DIR (default: ./server/backups)
 *   BACKUP_RETENTION_DAYS (default: 14)
 */
function main() {
  const { mongoUri } = getEnv();
  const backupDir = path.resolve(
    process.cwd(),
    process.env.BACKUP_DIR || './backups'
  );
  const retentionDays = Math.max(
    1,
    Number(process.env.BACKUP_RETENTION_DAYS) || 14
  );

  fs.mkdirSync(backupDir, { recursive: true });

  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const archiveFile = path.join(backupDir, `eventify-${stamp}.archive.gz`);

  const dump = spawnSync(
    'mongodump',
    [`--uri=${mongoUri}`, `--archive=${archiveFile}`, '--gzip'],
    { stdio: 'inherit' }
  );

  if (dump.error) {
    throw new Error(
      `Failed to invoke mongodump (${dump.error.message}). Install MongoDB Database Tools.`
    );
  }
  if (dump.status !== 0) {
    throw new Error(`mongodump exited with code ${dump.status}.`);
  }

  // Prune archives older than BACKUP_RETENTION_DAYS
  const cutoffMs = Date.now() - retentionDays * 86400_000;
  let pruned = 0;
  for (const name of fs.readdirSync(backupDir)) {
    if (!name.startsWith('eventify-') || !name.endsWith('.archive.gz')) continue;
    const fullPath = path.join(backupDir, name);
    const stat = fs.statSync(fullPath);
    if (stat.mtimeMs < cutoffMs) {
      fs.unlinkSync(fullPath);
      pruned += 1;
    }
  }

  console.log(
    `[db:backup] Created backup: ${archiveFile} (retention: ${retentionDays}d, pruned old files: ${pruned})`
  );
}

try {
  main();
} catch (err) {
  console.error('[db:backup] Error:', err.message);
  process.exit(1);
}
