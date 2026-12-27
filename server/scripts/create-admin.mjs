import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDatabase } from '../src/config/db.js';
import { getEnv } from '../src/config/env.js';
import { User } from '../src/models/User.js';
import { recordAuditLog } from '../src/services/auditLogService.js';

/**
 * Safe non-demo Admin bootstrap script.
 * Usage:
 *   ADMIN_NAME="Dr. Priya Nair" ADMIN_EMAIL="priya@college.edu" ADMIN_PASSWORD="StrongPassword123!" node scripts/create-admin.mjs
 */
async function main() {
  const name = String(process.env.ADMIN_NAME || '').trim();
  const email = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = String(process.env.ADMIN_PASSWORD || '');
  const department = String(process.env.ADMIN_DEPARTMENT || 'Student Affairs').trim();
  const title = String(process.env.ADMIN_TITLE || 'Campus Administrator').trim();

  if (name.length < 2) {
    throw new Error('ADMIN_NAME env variable (min 2 chars) is required.');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Valid ADMIN_EMAIL env variable is required.');
  }
  if (password.length < 10) {
    throw new Error('ADMIN_PASSWORD must be at least 10 characters in production.');
  }
  if (
    (email === 'admin@eventify.com' && password === 'admin123') ||
    (email === 'student@eventify.com' && password === 'student123')
  ) {
    throw new Error('Refusing to create demo credentials via admin bootstrap.');
  }

  const { mongoUri } = getEnv();
  await connectDatabase(mongoUri);

  try {
    const passwordHash = await bcrypt.hash(password, 12);
    const existing = await User.findOne({ email });

    if (existing) {
      const prevRole = existing.role;
      existing.name = name;
      existing.role = 'admin';
      existing.passwordHash = passwordHash;
      existing.department = department;
      existing.title = title;
      await existing.save();

      await recordAuditLog({
        actorRole: 'system',
        actionType: 'ADMIN_PERMISSION_CHANGED',
        targetType: 'user',
        targetId: existing._id.toString(),
        outcome: 'success',
        reason: 'Bootstrapped/promoted institutional administrator via CLI',
        before: { role: prevRole },
        after: { role: 'admin', email },
      });

      console.log(`Updated existing user "${email}" to Admin role.`);
    } else {
      const created = await User.create({
        name,
        email,
        passwordHash,
        role: 'admin',
        department,
        title,
      });

      await recordAuditLog({
        actorRole: 'system',
        actionType: 'ADMIN_PERMISSION_CHANGED',
        targetType: 'user',
        targetId: created._id.toString(),
        outcome: 'success',
        reason: 'Created institutional administrator via CLI bootstrap',
        after: { role: 'admin', email },
      });

      console.log(`Created Admin account "${email}" (${created._id}).`);
    }
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((err) => {
  console.error('[create-admin] Failed:', err.message);
  process.exit(1);
});
