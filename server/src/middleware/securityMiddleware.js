import { sendError } from '../utils/apiResponse.js';

/**
 * Set baseline HTTP security response headers on all API responses.
 */
export function securityHeaders(_req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '0');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(self), geolocation=()');
  next();
}

function stripUnsafeKeys(value) {
  if (Array.isArray(value)) {
    return value.map(stripUnsafeKeys);
  }
  if (value && typeof value === 'object' && !(value instanceof Date)) {
    const clean = {};
    for (const [k, v] of Object.entries(value)) {
      if (k.startsWith('$') || k.includes('.')) {
        continue;
      }
      clean[k] = stripUnsafeKeys(v);
    }
    return clean;
  }
  return value;
}

/**
 * Strip MongoDB query operator keys (`$gt`, `$ne`, dotted paths) from payloads
 * to defend against NoSQL injection attacks.
 */
export function sanitizeInputs(req, _res, next) {
  if (req.body && typeof req.body === 'object') {
    req.body = stripUnsafeKeys(req.body);
  }
  if (req.params && typeof req.params === 'object') {
    for (const key of Object.keys(req.params)) {
      if (key.startsWith('$')) {
        delete req.params[key];
      }
    }
  }
  if (req.query && typeof req.query === 'object') {
    for (const [key, val] of Object.entries(req.query)) {
      if (key.startsWith('$') || (typeof val === 'object' && val !== null)) {
        delete req.query[key];
      }
    }
  }
  next();
}

/**
 * Lightweight in-memory sliding-window IP rate limiter for sensitive endpoints.
 * Scaling note: Stores counters in local Node.js process memory; suitable for a
 * single-instance deployment. Multi-replica deployments must replace this with a
 * shared store (e.g., Redis rate-limit store) and configure app.set('trust proxy', 1).
 */
export function createRateLimiter({
  name = 'default',
  windowMs = 60_000,
  max = 60,
  message = 'Too many requests. Please slow down and try again shortly.',
} = {}) {
  const hitsByKey = new Map();

  // Periodic cleanup of expired buckets
  const cleanup = setInterval(() => {
    const now = Date.now();
    for (const [key, timestamps] of hitsByKey.entries()) {
      const fresh = timestamps.filter((t) => now - t < windowMs);
      if (fresh.length === 0) {
        hitsByKey.delete(key);
      } else {
        hitsByKey.set(key, fresh);
      }
    }
  }, Math.max(30_000, windowMs));
  if (typeof cleanup.unref === 'function') cleanup.unref();

  return (req, res, next) => {
    // Allow automated functional suites to run unimpeded unless explicitly testing rate limiting
    if (
      process.env.NODE_ENV === 'test' &&
      req.headers['x-test-rate-limit'] !== 'enforce'
    ) {
      return next();
    }

    const clientIp = req.ip || req.socket?.remoteAddress || 'unknown';
    const bucketKey = `${name}:${clientIp}`;
    const now = Date.now();
    const recent = (hitsByKey.get(bucketKey) || []).filter(
      (t) => now - t < windowMs
    );

    if (recent.length >= max) {
      const retrySeconds = Math.max(
        1,
        Math.ceil((windowMs - (now - recent[0])) / 1000)
      );
      res.setHeader('Retry-After', String(retrySeconds));
      res.setHeader('X-RateLimit-Remaining', '0');
      return sendError(res, { status: 429, message });
    }

    recent.push(now);
    hitsByKey.set(bucketKey, recent);
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, max - recent.length)));
    return next();
  };
}
