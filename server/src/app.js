import cors from 'cors';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getEnv } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorMiddleware.js';
import {
  createRateLimiter,
  sanitizeInputs,
  securityHeaders,
} from './middleware/securityMiddleware.js';
import adminEnterpriseRoutes from './routes/adminEnterpriseRoutes.js';
import aiRoutes from './routes/aiRoutes.js';
import analyticsRoutes from './routes/analyticsRoutes.js';
import announcementRoutes from './routes/announcementRoutes.js';
import attendanceRoutes from './routes/attendanceRoutes.js';
import authRoutes from './routes/authRoutes.js';
import calendarRoutes from './routes/calendarRoutes.js';
import certificateRoutes from './routes/certificateRoutes.js';
import collegeRoutes from './routes/collegeRoutes.js';
import eventRoutes from './routes/eventRoutes.js';
import feedbackRoutes from './routes/feedbackRoutes.js';
import gamificationRoutes from './routes/gamificationRoutes.js';
import migrationRoutes from './routes/migrationRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import passRoutes from './routes/passRoutes.js';
import recommendationRoutes from './routes/recommendationRoutes.js';
import registrationRoutes from './routes/registrationRoutes.js';
import teamMatchingRoutes from './routes/teamMatchingRoutes.js';
import teamRequestRoutes from './routes/teamRequestRoutes.js';
import venueRoutes from './routes/venueRoutes.js';
import volunteerRoutes from './routes/volunteerRoutes.js';
import waitlistRoutes from './routes/waitlistRoutes.js';
import wishlistRoutes from './routes/wishlistRoutes.js';
import { sendSuccess } from './utils/apiResponse.js';

export function createApp() {
  const app = express();
  const { clientOrigin, isProduction, serveClientDist } = getEnv();

  const allowedOrigins = clientOrigin
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.use(securityHeaders);
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin) || allowedOrigins.includes('*')) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'x-test-rate-limit'],
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(sanitizeInputs);

  const authLimiter = createRateLimiter({
    name: 'auth',
    windowMs: 15 * 60 * 1000,
    max: 30,
    message: 'Too many authentication attempts. Please try again in a few minutes.',
  });

  const publicVerifyLimiter = createRateLimiter({
    name: 'verify',
    windowMs: 60 * 1000,
    max: 60,
    message: 'Verification rate limit exceeded. Please wait a minute.',
  });

  const recommendationLimiter = createRateLimiter({
    name: 'recommendations',
    windowMs: 60 * 1000,
    max: 40,
    message: 'Recommendation requests throttled. Please retry shortly.',
  });

  const aiLimiter = createRateLimiter({
    name: 'ai_modules',
    windowMs: 60 * 1000,
    max: 30,
    message: 'AI rate limit exceeded. Please wait a minute before sending more AI requests.',
  });

  app.get('/api/health', (_req, res) => {
    return sendSuccess(res, {
      status: 200,
      message: 'Eventify API is healthy.',
      data: {
        service: 'eventify-api',
        timestamp: new Date().toISOString(),
      },
    });
  });

  app.use('/api/auth/login', authLimiter);
  app.use('/api/auth/register', authLimiter);
  app.use('/api/auth/forgot-password', authLimiter);
  app.use('/api/auth/reset-password', authLimiter);
  app.use('/api/auth/change-password', authLimiter);
  app.use('/api/auth', authRoutes);
  app.use('/api/colleges', collegeRoutes);
  app.use('/api/events', eventRoutes);
  app.use('/api/registrations', registrationRoutes);
  app.use('/api/analytics', analyticsRoutes);
  app.use('/api/admin', adminEnterpriseRoutes);
  app.use('/api/migrate', migrationRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/attendance', attendanceRoutes);
  app.use('/api/certificates/verify', publicVerifyLimiter);
  app.use('/api/certificates', certificateRoutes);
  app.use('/api/passes/verify', publicVerifyLimiter);
  app.use('/api/passes', passRoutes);
  app.use('/api/recommendations', recommendationLimiter, recommendationRoutes);
  app.use('/api/ai', aiLimiter, aiRoutes);
  app.use('/api/team-matching', teamMatchingRoutes);
  app.use('/api/team-requests', teamRequestRoutes);
  app.use('/api/venues', venueRoutes);
  app.use('/api/waitlist', waitlistRoutes);
  app.use('/api/calendar', calendarRoutes);
  app.use('/api/announcements', announcementRoutes);
  app.use('/api/wishlist', wishlistRoutes);
  app.use('/api/feedback', feedbackRoutes);
  app.use('/api/gamification', gamificationRoutes);
  app.use('/api/volunteers', volunteerRoutes);

  // Preserve JSON 404 responses for unknown /api routes even when SPA fallback is active
  app.use('/api', notFoundHandler);

  // Serve built Vite SPA static assets in unified production container when dist/ exists
  if (isProduction || serveClientDist) {
    const __dirname = path.dirname(fileURLToPath(import.meta.url));
    const clientDistPath = path.resolve(__dirname, '../../dist');
    const indexHtmlPath = path.join(clientDistPath, 'index.html');
    if (fs.existsSync(indexHtmlPath)) {
      app.use(express.static(clientDistPath, { index: false }));
      app.use((req, res, next) => {
        if (
          (req.method === 'GET' || req.method === 'HEAD') &&
          !req.path.startsWith('/api')
        ) {
          return res.sendFile(indexHtmlPath);
        }
        return next();
      });
    }
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

export default createApp;
