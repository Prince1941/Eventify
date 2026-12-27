import { getEnv } from '../config/env.js';
import { ApiError } from '../middleware/errorMiddleware.js';
import { AiUsageLog } from '../models/AiUsageLog.js';

let customAiClient = null;
let testDailyLimitOverride = null;

export function setAiClientForTesting(fn) {
  customAiClient = fn;
}

export function resetAiClientForTesting() {
  customAiClient = null;
  testDailyLimitOverride = null;
}

export function setAiDailyLimitForTesting(limit) {
  testDailyLimitOverride = limit;
}

export function isAiProviderAvailable() {
  if (customAiClient) return true;
  const env = getEnv();
  return Boolean(env.llmEnabled && env.llmApiKey);
}

/**
 * Enforce per-user daily AI usage quota in MongoDB.
 */
export async function consumeAiQuota(userId, moduleName = 'general') {
  if (!userId) return { remaining: 0, limit: 0 };
  const env = getEnv();
  const limit =
    testDailyLimitOverride !== null
      ? Number(testDailyLimitOverride)
      : env.aiDailyUserLimit;

  const dateKey = new Date().toISOString().slice(0, 10);
  const existing = await AiUsageLog.findOne({ userId, dateKey });
  if (existing && existing.count >= limit) {
    throw new ApiError(
      429,
      `Daily AI usage limit (${limit} requests/day) reached. Please try again tomorrow.`
    );
  }

  const updated = await AiUsageLog.findOneAndUpdate(
    { userId, dateKey },
    {
      $inc: {
        count: 1,
        [`byModule.${moduleName}`]: 1,
      },
      $set: { lastModule: moduleName },
    },
    { upsert: true, new: true }
  );

  return {
    used: updated.count,
    limit,
    remaining: Math.max(0, limit - updated.count),
  };
}

function parseJsonFromLlmContent(raw) {
  if (raw && typeof raw === 'object') return raw;
  const cleaned = String(raw || '')
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```$/i, '')
    .trim();
  if (!cleaned) return null;
  return JSON.parse(cleaned);
}

/**
 * Call configured backend LLM provider (or test mock) with strict timeout
 * and structured JSON parsing. Never exposes API keys to clients.
 */
export async function invokeStructuredAi({
  moduleName,
  systemPrompt,
  userPayload,
  timeoutMs = 8000,
}) {
  const env = getEnv();

  if (customAiClient) {
    const raw = await customAiClient({
      moduleName,
      systemPrompt,
      userPayload,
    });
    if (raw === null || raw === undefined) return null;
    return parseJsonFromLlmContent(raw);
  }

  if (!env.llmEnabled || !env.llmApiKey) {
    return null;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(env.llmApiUrl, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.llmApiKey}`,
      },
      body: JSON.stringify({
        model: env.llmModel,
        temperature: 0.2,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: JSON.stringify(userPayload) },
        ],
      }),
    });

    if (!response.ok) {
      throw new Error(`LLM HTTP ${response.status}`);
    }

    const payload = await response.json();
    const content = payload?.choices?.[0]?.message?.content;
    if (!content) return null;

    return parseJsonFromLlmContent(content);
  } finally {
    clearTimeout(timeout);
  }
}
