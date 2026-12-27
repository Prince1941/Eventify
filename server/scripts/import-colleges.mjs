import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
import mongoose from 'mongoose';
import { connectDatabase } from '../src/config/db.js';
import { getEnv } from '../src/config/env.js';
import { College } from '../src/models/College.js';
import { CollegeAuditLog } from '../src/models/CollegeAuditLog.js';
import {
  generateUniqueCollegeCode,
  normalizeCollegeLocation,
  normalizeCollegeText,
} from '../src/utils/collegeNormalization.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_DATASET_PATH = path.resolve(
  __dirname,
  '../data/aishe-colleges.ndjson.gz'
);

const DEFAULT_SOURCE_LABEL =
  'AISHE Directory (dashboard.aishe.gov.in via arpitagarwala/indian-institutions-data)';
const DEFAULT_DATASET_VERSION = 'AISHE-2026-snapshot';

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith('--')) continue;
    const [key, val] = token.slice(2).split('=');
    if (val !== undefined) {
      args[key] = val;
    } else if (argv[i + 1] && !argv[i + 1].startsWith('--')) {
      args[key] = argv[i + 1];
      i += 1;
    } else {
      args[key] = 'true';
    }
  }
  return args;
}

function parseCsvLine(line) {
  const fields = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      fields.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  fields.push(current);
  return fields;
}

async function* iterateInputRecords({ filePath, url }) {
  let stream;
  let isCsv = false;

  if (url) {
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`Failed to fetch dataset URL (${res.status} ${res.statusText})`);
    }
    const text = await res.text();
    const lines = text.split(/\r?\n/);
    isCsv = url.toLowerCase().endsWith('.csv') || lines[0]?.includes(',');
    if (isCsv) {
      const headers = parseCsvLine(lines[0] || '');
      for (let i = 1; i < lines.length; i += 1) {
        if (!lines[i]?.trim()) continue;
        const cols = parseCsvLine(lines[i]);
        const row = {};
        headers.forEach((h, idx) => {
          row[h.trim()] = cols[idx] ?? '';
        });
        yield {
          aisheCode: row.aisheCode || '',
          name: row.name || '',
          state: row.stateName || row.state || '',
          city: row.districtName || row.city || '',
          category: row.institutionCategory || row.category || 'colleges',
          institutionType: row.institutionType || '',
          management: row.manegement || row.management || '',
          website: row.webSite || row.website || '',
        };
      }
      return;
    }
    for (const line of lines) {
      if (!line.trim()) continue;
      yield JSON.parse(line);
    }
    return;
  }

  const resolved = path.resolve(process.cwd(), filePath);
  if (!fs.existsSync(resolved)) {
    throw new Error(`Dataset file not found: ${resolved}`);
  }

  const rawStream = fs.createReadStream(resolved);
  stream = resolved.endsWith('.gz')
    ? rawStream.pipe(zlib.createGunzip())
    : rawStream;
  isCsv = resolved.toLowerCase().endsWith('.csv');

  const rl = readline.createInterface({ input: stream, crlfDelay: Infinity });
  let csvHeaders = null;

  for await (const line of rl) {
    if (!line.trim()) continue;
    if (isCsv) {
      if (!csvHeaders) {
        csvHeaders = parseCsvLine(line).map((h) => h.trim());
        continue;
      }
      const cols = parseCsvLine(line);
      const row = {};
      csvHeaders.forEach((h, idx) => {
        row[h] = cols[idx] ?? '';
      });
      yield {
        aisheCode: row.aisheCode || '',
        name: row.name || '',
        state: row.stateName || row.state || '',
        city: row.districtName || row.city || '',
        category: row.institutionCategory || row.category || 'colleges',
        institutionType: row.institutionType || '',
        management: row.manegement || row.management || '',
        website: row.webSite || row.website || '',
      };
    } else {
      yield JSON.parse(line);
    }
  }
}

async function flushBatch(ops) {
  if (ops.length === 0) return { upserted: 0, modified: 0, matched: 0 };
  const result = await College.bulkWrite(ops, { ordered: false });
  return {
    upserted: result.upsertedCount || 0,
    modified: result.modifiedCount || 0,
    matched: result.matchedCount || 0,
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const filePath = args.file || DEFAULT_DATASET_PATH;
  const url = args.url || '';
  const source = args.source || DEFAULT_SOURCE_LABEL;
  const datasetVersion = args.version || DEFAULT_DATASET_VERSION;
  const importedAt = new Date();

  const { mongoUri } = getEnv();
  await connectDatabase(mongoUri);

  let processed = 0;
  let skippedInvalid = 0;
  let skippedDuplicates = 0;
  let upsertedCount = 0;
  let modifiedCount = 0;

  const seenKeys = new Set();
  const seenCodes = new Set();
  let batch = [];

  try {
    await College.init();

    for await (const raw of iterateInputRecords({ filePath, url })) {
      processed += 1;
      const name = String(raw.name || '').replace(/\s+/g, ' ').trim();
      const loc = normalizeCollegeLocation(raw.state, raw.city);
      const normalizedName = normalizeCollegeText(name);

      if (!name || !normalizedName || !loc.state || !loc.city) {
        skippedInvalid += 1;
        continue;
      }

      const dedupeKey = `${normalizedName}::${loc.normalizedState}::${loc.normalizedCity}`;
      if (seenKeys.has(dedupeKey)) {
        skippedDuplicates += 1;
        continue;
      }
      seenKeys.add(dedupeKey);

      let collegeCode = generateUniqueCollegeCode(raw.aisheCode);
      if (seenCodes.has(collegeCode)) {
        collegeCode = generateUniqueCollegeCode('');
      }
      seenCodes.add(collegeCode);

      batch.push({
        updateOne: {
          filter: {
            normalizedName,
            normalizedState: loc.normalizedState,
            normalizedCity: loc.normalizedCity,
          },
          update: {
            $set: {
              name,
              state: loc.state,
              city: loc.city,
              aisheCode: String(raw.aisheCode || '').trim(),
              category: String(raw.category || 'colleges').trim(),
              institutionType: String(raw.institutionType || '').trim(),
              management: String(raw.management || '').trim(),
              website: String(raw.website || '').trim(),
              source,
              datasetVersion,
              lastImportedAt: importedAt,
            },
            $setOnInsert: {
              collegeCode,
              verificationStatus: 'verified',
              isActive: true,
              verifiedAt: importedAt,
            },
          },
          upsert: true,
        },
      });

      if (batch.length >= 2000) {
        const res = await flushBatch(batch);
        upsertedCount += res.upserted;
        modifiedCount += res.modified;
        batch = [];
      }
    }

    if (batch.length > 0) {
      const res = await flushBatch(batch);
      upsertedCount += res.upserted;
      modifiedCount += res.modified;
    }

    await CollegeAuditLog.create({
      action: 'COLLEGE_IMPORTED',
      actorRole: 'system',
      actorName: 'College Directory Importer',
      reason: `Imported directory from ${url || path.basename(filePath)}`,
      details: {
        processed,
        upsertedCount,
        modifiedCount,
        skippedInvalid,
        skippedDuplicates,
        source,
        datasetVersion,
      },
    });

    const totalInDb = await College.countDocuments();
    console.log(
      `[colleges:import] Done. Processed: ${processed}, Upserted: ${upsertedCount}, Updated: ${modifiedCount}, Skipped invalid: ${skippedInvalid}, Skipped dup: ${skippedDuplicates}, Total colleges in DB: ${totalInDb}`
    );
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((err) => {
  console.error('[colleges:import] Failed:', err.message);
  process.exit(1);
});
