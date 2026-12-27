import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distDir = path.resolve(__dirname, '../../dist');
const distIndexPath = path.join(distDir, 'index.html');

// Isolated test DB & baseline env before importing app/modules
process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/eventify_test_production_readiness';
process.env.JWT_SECRET = 'eventify_prod_readiness_test_secret_32_chars_min';
process.env.SEED_DEMO_DATA = 'false';
process.env.EMAIL_ENABLED = 'false';
process.env.LLM_ENABLED = 'false';
process.env.CLIENT_ORIGIN = 'https://eventify.college.edu';
process.env.APP_URL = 'https://eventify.college.edu';

const { getEnv, validateRuntimeEnvironment } = await import('../src/config/env.js');
const { validateEmailConfig } = await import('../src/services/emailService.js');
const { default: createApp } = await import('../src/app.js');
const { connectDatabase } = await import('../src/config/db.js');
const { User } = await import('../src/models/User.js');
const { AuditLog } = await import('../src/models/AuditLog.js');
const bcrypt = (await import('bcryptjs')).default;

let createdTempDist = false;

function withEnv(overrides, fn) {
  const previous = {};
  for (const key of Object.keys(overrides)) {
    previous[key] = process.env[key];
    if (overrides[key] === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = overrides[key];
    }
  }
  try {
    return fn();
  } finally {
    for (const key of Object.keys(overrides)) {
      if (previous[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = previous[key];
      }
    }
  }
}

async function withEnvAsync(overrides, fn) {
  const previous = {};
  for (const key of Object.keys(overrides)) {
    previous[key] = process.env[key];
    if (overrides[key] === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = overrides[key];
    }
  }
  try {
    return await fn();
  } finally {
    for (const key of Object.keys(overrides)) {
      if (previous[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = previous[key];
      }
    }
  }
}

before(async () => {
  await connectDatabase(process.env.MONGODB_URI);
  await mongoose.connection.dropDatabase();

  // Seed demo-credential users in test DB to verify production guard blocks them specifically
  const studentHash = await bcrypt.hash('student123', 10);
  const adminHash = await bcrypt.hash('admin123', 10);
  await User.create([
    {
      name: 'Demo Student',
      email: 'student@eventify.com',
      passwordHash: studentHash,
      role: 'student',
    },
    {
      name: 'Demo Admin',
      email: 'admin@eventify.com',
      passwordHash: adminHash,
      role: 'admin',
    },
  ]);

  if (!fs.existsSync(distIndexPath)) {
    fs.mkdirSync(distDir, { recursive: true });
    fs.writeFileSync(distIndexPath, '<!doctype html><html><body>Eventify Test Dist</body></html>');
    createdTempDist = true;
  }
});

after(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  if (createdTempDist) {
    fs.rmSync(distIndexPath, { force: true });
  }
});

test('Production getEnv rejects weak/placeholder JWT_SECRET and SEED_DEMO_DATA=true', () => {
  withEnv(
    {
      NODE_ENV: 'production',
      JWT_SECRET: 'short',
      SEED_DEMO_DATA: 'false',
    },
    () => {
      assert.throws(() => getEnv(), /JWT_SECRET must be at least 32 characters/i);
    }
  );

  withEnv(
    {
      NODE_ENV: 'production',
      JWT_SECRET: 'eventify_dev_local_jwt_secret_2026_change_in_prod',
      SEED_DEMO_DATA: 'false',
    },
    () => {
      assert.throws(() => getEnv(), /JWT_SECRET must be at least 32 characters/i);
    }
  );

  withEnv(
    {
      NODE_ENV: 'production',
      JWT_SECRET: 'a_very_strong_random_production_secret_over_32_chars',
      SEED_DEMO_DATA: 'true',
    },
    () => {
      assert.throws(() => getEnv(), /SEED_DEMO_DATA=true is forbidden in NODE_ENV=production/i);
    }
  );
});

test('validateRuntimeEnvironment rejects wildcard CLIENT_ORIGIN in production', () => {
  withEnv(
    {
      NODE_ENV: 'production',
      JWT_SECRET: 'a_very_strong_random_production_secret_over_32_chars',
      SEED_DEMO_DATA: 'false',
      CLIENT_ORIGIN: '*',
      APP_URL: 'https://eventify.college.edu',
    },
    () => {
      assert.throws(() => validateRuntimeEnvironment(), /CLIENT_ORIGIN wildcard \(\*\) is forbidden/i);
    }
  );
});

test('validateEmailConfig succeeds when disabled and rejects missing SMTP fields when enabled', () => {
  withEnv({ EMAIL_ENABLED: 'false', SMTP_HOST: '', SMTP_PASS: '' }, () => {
    const res = validateEmailConfig();
    assert.equal(res.enabled, false);
    assert.equal(res.valid, true);
  });

  withEnv({ EMAIL_ENABLED: 'true', SMTP_HOST: '', SMTP_PASS: '' }, () => {
    assert.throws(() => validateEmailConfig(), /SMTP_HOST is required/i);
  });

  withEnv(
    { EMAIL_ENABLED: 'true', SMTP_HOST: 'smtp.college.edu', SMTP_USER: 'mailer', SMTP_PASS: '' },
    () => {
      assert.throws(() => validateEmailConfig(), /SMTP_PASS is required/i);
    }
  );
});

test('POST /api/auth/login blocks default demo credentials when NODE_ENV=production', async () => {
  await withEnvAsync(
    {
      NODE_ENV: 'production',
      JWT_SECRET: 'a_very_strong_random_production_secret_over_32_chars',
      SEED_DEMO_DATA: 'false',
      SERVE_CLIENT_DIST: 'false',
      CLIENT_ORIGIN: 'https://eventify.college.edu',
      APP_URL: 'https://eventify.college.edu',
    },
    async () => {
      const app = createApp();
      const server = await new Promise((resolve) => {
        const s = app.listen(0, () => resolve(s));
      });
      try {
        const { port } = server.address();
        for (const creds of [
          { email: 'student@eventify.com', password: 'student123' },
          { email: 'admin@eventify.com', password: 'admin123' },
        ]) {
          const res = await fetch(`http://127.0.0.1:${port}/api/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(creds),
          });
          const body = await res.json();
          assert.equal(res.status, 403);
          assert.equal(body.success, false);
          assert.match(body.message, /Demo accounts are disabled in production/i);
        }

        const logs = await AuditLog.find({ actionType: 'SECURITY_LOGIN_FAILED' });
        assert.ok(logs.length >= 2);
      } finally {
        await new Promise((resolve) => server.close(resolve));
      }
    }
  );
});

test('createApp serves SPA fallback for client routes while keeping API 404 JSON when SERVE_CLIENT_DIST=true', async () => {
  await withEnvAsync(
    {
      NODE_ENV: 'test',
      SERVE_CLIENT_DIST: 'true',
      CLIENT_ORIGIN: 'https://eventify.college.edu',
    },
    async () => {
      const app = createApp();
      const server = await new Promise((resolve) => {
        const s = app.listen(0, () => resolve(s));
      });
      try {
        const { port } = server.address();
        const spaRes = await fetch(`http://127.0.0.1:${port}/login`);
        const spaHtml = await spaRes.text();
        assert.equal(spaRes.status, 200);
        assert.match(spaRes.headers.get('content-type') || '', /text\/html/i);
        assert.match(spaHtml, /<!doctype html>/i);

        const apiRes = await fetch(`http://127.0.0.1:${port}/api/does-not-exist`);
        const apiJson = await apiRes.json();
        assert.equal(apiRes.status, 404);
        assert.equal(apiJson.success, false);
      } finally {
        await new Promise((resolve) => server.close(resolve));
      }
    }
  );
});
