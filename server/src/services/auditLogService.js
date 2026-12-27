import { AuditLog } from '../models/AuditLog.js';

const SENSITIVE_KEY_PATTERN =
  /^(password|passwordhash|passwordresettokenhash|resettoken|newpassword|currentpassword|token|tokenhash|encryptedtoken|qrtoken|jwt|secret|apikey|smtp_pass|refreshtoken|authorization)$/i;

export function sanitizeAuditPayload(value, depth = 0) {
  if (value === null || value === undefined) return value;
  if (depth > 4) return '[Truncated]';
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) {
    return value.slice(0, 25).map((item) => sanitizeAuditPayload(item, depth + 1));
  }
  if (typeof value === 'object') {
    const clean = {};
    for (const [k, v] of Object.entries(value)) {
      if (SENSITIVE_KEY_PATTERN.test(k)) continue;
      if (k.startsWith('$') || k === '__v') continue;
      clean[k] = sanitizeAuditPayload(v, depth + 1);
    }
    return clean;
  }
  if (typeof value === 'string' && value.length > 400) {
    return `${value.slice(0, 400)}...`;
  }
  return value;
}

/**
 * Append an immutable audit log record cleanly without exposing secrets.
 */
export async function recordAuditLog({
  actor = null,
  actorId = null,
  actorRole = 'system',
  actorName = '',
  actorEmail = '',
  actionType,
  targetType,
  targetId = '',
  outcome = 'success',
  reason = '',
  before = null,
  after = null,
  metadata = {},
} = {}) {
  try {
    if (!actionType || !targetType) return null;

    const resolvedActorId = actor?._id || actor?.id || actorId || null;
    const resolvedRole = actor?.role || actorRole || 'system';
    const resolvedName = actor?.name || actorName || '';
    const resolvedEmail = actor?.email || actorEmail || '';

    return await AuditLog.create({
      actorId: resolvedActorId,
      actorRole: resolvedRole,
      actorName: resolvedName,
      actorEmail: resolvedEmail,
      actionType: String(actionType).trim(),
      targetType: String(targetType).trim(),
      targetId: targetId ? String(targetId) : '',
      outcome,
      reason: String(reason || '').trim().slice(0, 500),
      changes: {
        before: before !== null && before !== undefined ? sanitizeAuditPayload(before) : null,
        after: after !== null && after !== undefined ? sanitizeAuditPayload(after) : null,
      },
      metadata: sanitizeAuditPayload(metadata) || {},
      timestamp: new Date(),
    });
  } catch {
    // Audit logging must not mask core business errors when DB is disconnecting in tests
    return null;
  }
}

export async function listAuditLogsAdmin(filters = {}) {
  const query = {};
  if (filters.actionType && filters.actionType !== 'All') {
    query.actionType = filters.actionType;
  }
  if (filters.actorRole && filters.actorRole !== 'All') {
    query.actorRole = filters.actorRole;
  }
  if (filters.targetType && filters.targetType !== 'All') {
    query.targetType = filters.targetType;
  }
  if (filters.outcome && filters.outcome !== 'All') {
    query.outcome = filters.outcome;
  }
  if (filters.startDate || filters.endDate) {
    query.timestamp = {};
    if (filters.startDate) {
      query.timestamp.$gte = new Date(`${filters.startDate}T00:00:00.000Z`);
    }
    if (filters.endDate) {
      query.timestamp.$lte = new Date(`${filters.endDate}T23:59:59.999Z`);
    }
  }
  if (filters.search) {
    const q = String(filters.search).trim();
    query.$or = [
      { actionType: { $regex: q, $options: 'i' } },
      { targetId: { $regex: q, $options: 'i' } },
      { actorName: { $regex: q, $options: 'i' } },
      { actorEmail: { $regex: q, $options: 'i' } },
      { reason: { $regex: q, $options: 'i' } },
    ];
  }

  const page = Math.max(1, Number(filters.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(filters.limit) || 25));
  const skip = (page - 1) * limit;

  const [logs, totalCount, distinctActions] = await Promise.all([
    AuditLog.find(query).sort({ timestamp: -1 }).skip(skip).limit(limit),
    AuditLog.countDocuments(query),
    AuditLog.distinct('actionType'),
  ]);

  return {
    logs,
    totalCount,
    page,
    totalPages: Math.max(1, Math.ceil(totalCount / limit)),
    availableActionTypes: distinctActions.sort(),
  };
}
