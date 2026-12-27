import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { getEnv } from '../src/config/env.js';

/**
 * Safe guarded MongoDB restore script.
 * Refuses to run without explicit confirmation flags and extra safeguard in production.
 *
 * Staging drill usage:
 *   npm --prefix server run db:restore -- --file ./backups/<file>.archive.gz --uri mongodb://127.0.0.1:27017/eventify_staging --confirm-restore=YES
 */
function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith('--')) continue;
    const [rawKey, inlineVal] = token.slice(2).split('=');
    if (inlineVal !== undefined) {
      args[rawKey] = inlineVal;
    } else if (argv[i + 1] && !argv[i + 1].startsWith('--')) {
      args[rawKey] = argv[i + 1];
      i += 1;
    } else {
      args[rawKey] = 'true';
    }
  }
  return args;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const archivePath = args.file ? path.resolve(process.cwd(), args.file) : '';

  if (!archivePath || !fs.existsSync(archivePath)) {
    throw new Error(
      'Valid backup archive path required (--file ./backups/<file>.archive.gz).'
    );
  }
  if (args['confirm-restore'] !== 'YES') {
    throw new Error(
      'Restore aborted: pass --confirm-restore=YES to explicitly authorize overwriting the target database.'
    );
  }

  const { mongoUri, isProduction } = getEnv();
  const targetUri = args.uri || mongoUri;

  if (
    isProduction &&
    !args.uri &&
    args['target-production'] !== 'CONFIRM'
  ) {
    throw new Error(
      'Production Restore Safeguard: restoring over production MONGODB_URI also requires --target-production=CONFIRM (or supply a staging --uri).'
    );
  }

  const restoreArgs = [
    `--uri=${targetUri}`,
    `--archive=${archivePath}`,
    '--gzip',
    '--drop',
  ];

  const res = spawnSync('mongorestore', restoreArgs, { stdio: 'inherit' });
  if (res.error) {
    throw new Error(
      `Failed to invoke mongorestore (${res.error.message}). Install MongoDB Database Tools.`
    );
  }
  if (res.status !== 0) {
    throw new Error(`mongorestore exited with code ${res.status}.`);
  }

  console.log(`[db:restore] Successfully restored archive ${path.basename(archivePath)}.`);
}

try {
  main();
} catch (err) {
  console.error('[db:restore] Error:', err.message);
  process.exit(1);
}
