import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

export function getEnv() {
  const nodeEnv = process.env.NODE_ENV || 'development';
  const isProduction = nodeEnv === 'production';
  const jwtSecret = process.env.JWT_SECRET;
  const mongoUri = process.env.MONGODB_URI;

  if (!jwtSecret) {
    throw new Error('JWT_SECRET environment variable is required.');
  }
  if (!mongoUri) {
    throw new Error('MONGODB_URI environment variable is required.');
  }

  if (isProduction) {
    if (
      jwtSecret.length < 32 ||
      /replace-with|secret-key|eventify_.*_secret/i.test(jwtSecret)
    ) {
      throw new Error(
        'Production Security Error: JWT_SECRET must be at least 32 characters and not a default placeholder.'
      );
    }
    if (process.env.SEED_DEMO_DATA === 'true') {
      throw new Error(
        'Production Security Error: SEED_DEMO_DATA=true is forbidden in NODE_ENV=production.'
      );
    }
  }

  const reminderWindows = String(
    process.env.REMINDER_WINDOWS_HOURS || '24,1'
  )
    .split(',')
    .map((n) => Number(n.trim()))
    .filter((n) => Number.isFinite(n) && n > 0);

  return {
    nodeEnv,
    isProduction,
    port: Number(process.env.PORT) || 5001,
    mongoUri,
    jwtSecret,
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
    clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
    appUrl: process.env.APP_URL || 'http://localhost:5173',
    appTimezone: process.env.APP_TIMEZONE || 'Asia/Kolkata',
    seedDemoData: isProduction ? false : process.env.SEED_DEMO_DATA !== 'false',
    serveClientDist: process.env.SERVE_CLIENT_DIST === 'true',
    emailEnabled: process.env.EMAIL_ENABLED === 'true',
    emailFrom:
      process.env.EMAIL_FROM || 'Eventify Campus <noreply@eventify.local>',
    smtpHost: process.env.SMTP_HOST || '',
    smtpPort: Number(process.env.SMTP_PORT) || 587,
    smtpSecure: process.env.SMTP_SECURE === 'true',
    smtpUser: process.env.SMTP_USER || '',
    smtpPass: process.env.SMTP_PASS || '',
    reminderPollIntervalMs:
      Number(process.env.REMINDER_POLL_INTERVAL_MS) || 60000,
    reminderWindowsHours:
      reminderWindows.length > 0 ? reminderWindows : [24, 1],
    llmEnabled: process.env.LLM_ENABLED === 'true',
    llmApiUrl:
      process.env.LLM_API_URL || 'https://api.openai.com/v1/chat/completions',
    llmApiKey: process.env.LLM_API_KEY || '',
    llmModel: process.env.LLM_MODEL || 'gpt-4o-mini',
    aiDailyUserLimit: Number(process.env.AI_DAILY_USER_LIMIT) || 100,
    recommendationCacheTtlMs:
      Number(process.env.RECOMMENDATION_CACHE_TTL_MS) || 900000,
  };
}

export function validateRuntimeEnvironment() {
  const env = getEnv();
  if (env.isProduction) {
    if (env.clientOrigin.includes('*')) {
      throw new Error(
        'Production Security Error: CLIENT_ORIGIN wildcard (*) is forbidden in production.'
      );
    }
    if (!env.appUrl.startsWith('https://')) {
      console.warn(
        '[Eventify Warning] APP_URL should use https:// in production deployments.'
      );
    }
    if (
      env.clientOrigin
        .split(',')
        .some((origin) => origin.trim() && !origin.trim().startsWith('https://'))
    ) {
      console.warn(
        '[Eventify Warning] CLIENT_ORIGIN contains a non-HTTPS origin in production.'
      );
    }
  }
  return env;
}
