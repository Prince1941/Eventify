import { validateRuntimeEnvironment } from '../src/config/env.js';
import { sendTestEmail } from '../src/services/emailService.js';

/**
 * Verifies SMTP settings and delivers one HTML test email.
 * Usage:
 *   npm --prefix server run email:test -- recipient@college.edu
 */
async function main() {
  validateRuntimeEnvironment();
  const recipient = process.argv[2] || process.env.TEST_EMAIL_TO;
  if (!recipient || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
    throw new Error(
      'Recipient email is required. Usage: npm --prefix server run email:test -- admin@college.edu'
    );
  }

  const res = await sendTestEmail(recipient);
  console.log(
    `[email:test] Delivered SMTP verification email to ${res.to} (messageId: ${res.messageId}).`
  );
}

main().catch((err) => {
  console.error('[email:test] Failed:', err.message);
  process.exit(1);
});
