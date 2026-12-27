import nodemailer from 'nodemailer';
import { getEnv } from '../config/env.js';
import { Notification } from '../models/Notification.js';

let customTestTransporter = null;
let cachedSmtpTransporter = null;
let cachedSmtpKey = '';

export function setEmailTransporterForTesting(transporter) {
  customTestTransporter = transporter;
}

export function resetEmailTransporter() {
  customTestTransporter = null;
  cachedSmtpTransporter = null;
  cachedSmtpKey = '';
}

export function validateEmailConfig() {
  const env = getEnv();
  if (!env.emailEnabled) {
    return { enabled: false, valid: true, message: 'Email delivery disabled (EMAIL_ENABLED=false).' };
  }
  if (!env.smtpHost) {
    throw new Error('Email Configuration Error: SMTP_HOST is required when EMAIL_ENABLED=true.');
  }
  if (!Number.isFinite(env.smtpPort) || env.smtpPort < 1 || env.smtpPort > 65535) {
    throw new Error('Email Configuration Error: SMTP_PORT must be a valid TCP port.');
  }
  if (!env.emailFrom) {
    throw new Error('Email Configuration Error: EMAIL_FROM is required when EMAIL_ENABLED=true.');
  }
  if (env.smtpUser && !env.smtpPass) {
    throw new Error('Email Configuration Error: SMTP_PASS is required when SMTP_USER is provided.');
  }
  return { enabled: true, valid: true, message: `SMTP ready (${env.smtpHost}:${env.smtpPort}).` };
}

export async function sendTestEmail(toEmail) {
  validateEmailConfig();
  const env = getEnv();
  if (!env.emailEnabled) {
    throw new Error('EMAIL_ENABLED is false. Set EMAIL_ENABLED=true and SMTP_* vars in server/.env to test SMTP.');
  }
  const transporter = getActiveTransporter();
  await transporter.verify();
  const info = await transporter.sendMail({
    from: env.emailFrom,
    to: String(toEmail).trim(),
    subject: '[Eventify] SMTP Configuration Verification Test',
    text: `Eventify SMTP test succeeded at ${new Date().toISOString()} for ${env.appUrl}.`,
    html: renderEventifyEmailHtml({
      recipientName: 'Administrator',
      title: 'Eventify SMTP Verification Succeeded',
      message: 'This test confirms your Eventify backend can deliver registration, QR pass, waitlist, reminder, and certificate emails via SMTP.',
      actionUrl: '/',
      actionLabel: 'Open Eventify',
      isCritical: true,
    }),
  });
  return { messageId: info?.messageId || null, to: toEmail };
}

function getActiveTransporter() {
  if (customTestTransporter) {
    return customTestTransporter;
  }

  const env = getEnv();
  if (!env.emailEnabled || !env.smtpHost) {
    return null;
  }

  const key = `${env.smtpHost}:${env.smtpPort}:${env.smtpSecure}:${env.smtpUser}`;
  if (!cachedSmtpTransporter || cachedSmtpKey !== key) {
    cachedSmtpTransporter = nodemailer.createTransport({
      host: env.smtpHost,
      port: env.smtpPort,
      secure: env.smtpSecure,
      auth: env.smtpUser
        ? {
            user: env.smtpUser,
            pass: env.smtpPass,
          }
        : undefined,
    });
    cachedSmtpKey = key;
  }

  return cachedSmtpTransporter;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function renderEventifyEmailHtml({
  recipientName,
  title,
  message,
  eventDoc = null,
  actionUrl = '/',
  actionLabel = 'Open Eventify',
  isCritical = false,
}) {
  const env = getEnv();
  const safeBase = env.appUrl.replace(/\/+$/, '');
  const fullLink = actionUrl.startsWith('http')
    ? actionUrl
    : `${safeBase}${actionUrl.startsWith('/') ? '' : '/'}${actionUrl}`;

  const eventBlock = eventDoc
    ? `
      <div style="margin: 20px 0; padding: 16px; background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px;">
        <p style="margin: 0 0 6px 0; font-size: 11px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: #4f46e5;">Event Details</p>
        <p style="margin: 0 0 6px 0; font-size: 15px; font-weight: 700; color: #0f172a;">${escapeHtml(eventDoc.title)}</p>
        <p style="margin: 0; font-size: 13px; color: #475569;">
          <strong>Date &amp; Time:</strong> ${escapeHtml(eventDoc.date)} at ${escapeHtml(eventDoc.time)} (${escapeHtml(eventDoc.timezone || env.appTimezone)})<br />
          <strong>Venue:</strong> ${escapeHtml(eventDoc.venue)}
        </p>
      </div>
    `
    : '';

  return `
    <!DOCTYPE html>
    <html lang="en">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>${escapeHtml(title)}</title>
      </head>
      <body style="margin: 0; padding: 24px; background-color: #f1f5f9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #0f172a;">
        <div style="max-width: 580px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden;">
          <div style="background: linear-gradient(135deg, #4338ca 0%, #6d28d9 100%); padding: 24px 28px; color: #ffffff;">
            <p style="margin: 0; font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #e0e7ff;">Eventify Campus Events</p>
            <h1 style="margin: 8px 0 0 0; font-size: 20px; font-weight: 700; line-height: 1.3;">${escapeHtml(title)}</h1>
          </div>
          <div style="padding: 26px 28px;">
            <p style="margin: 0 0 14px 0; font-size: 14px; color: #334155;">Hi ${escapeHtml(recipientName || 'there')},</p>
            <p style="margin: 0 0 16px 0; font-size: 14px; line-height: 1.6; color: #334155;">${escapeHtml(message)}</p>
            ${eventBlock}
            <div style="margin-top: 22px;">
              <a href="${escapeHtml(fullLink)}" style="display: inline-block; padding: 12px 20px; background-color: #4f46e5; color: #ffffff; text-decoration: none; font-size: 14px; font-weight: 600; border-radius: 10px;">
                ${escapeHtml(actionLabel || 'Open Eventify')}
              </a>
            </div>
          </div>
          <div style="padding: 16px 28px; background-color: #f8fafc; border-top: 1px solid #e2e8f0; font-size: 12px; color: #64748b;">
            ${
              isCritical
                ? 'This is an essential Eventify account, registration, pass, or event alert.'
                : 'You can manage optional reminder and event email preferences in your Eventify Notification Center.'
            }
          </div>
        </div>
      </body>
    </html>
  `;
}

/**
 * Send email for a notification once only, recording exact provider delivery status.
 * Never claims email delivery succeeded unless the provider confirms a messageId.
 */
export async function deliverNotificationEmail({
  notification,
  user,
  eventDoc = null,
}) {
  if (!notification || !user?.email) {
    return { status: 'skipped', delivered: false, reason: 'Missing recipient' };
  }

  // Atomic check-and-lock prevents duplicate emails for the same notification
  const locked = await Notification.findOneAndUpdate(
    {
      _id: notification._id,
      'emailDelivery.status': { $ne: 'sent' },
    },
    {
      $set: {
        'emailDelivery.status': 'pending',
        'emailDelivery.to': user.email,
      },
      $inc: {
        'emailDelivery.attempts': 1,
      },
    },
    { new: true }
  );

  if (!locked) {
    return { status: 'already_sent', delivered: true };
  }

  const transporter = getActiveTransporter();
  if (!transporter) {
    await Notification.findByIdAndUpdate(notification._id, {
      $set: {
        'emailDelivery.status': 'skipped',
        'emailDelivery.error':
          'Email provider not configured or disabled via environment variables.',
      },
    });
    return { status: 'skipped', delivered: false };
  }

  const env = getEnv();
  const html = renderEventifyEmailHtml({
    recipientName: user.name,
    title: notification.title,
    message: notification.message,
    eventDoc,
    actionUrl: notification.actionUrl || '/',
    actionLabel: notification.actionLabel || 'View in Eventify',
    isCritical: Boolean(notification.isCritical),
  });

  try {
    const info = await transporter.sendMail({
      from: env.emailFrom,
      to: user.email,
      subject: `[Eventify] ${notification.title}`,
      text: `${notification.title}\n\n${notification.message}\n\nOpen: ${env.appUrl}${notification.actionUrl || '/'}`,
      html,
    });

    if (!info || !info.messageId) {
      throw new Error('Email provider did not return a delivery messageId.');
    }

    await Notification.findByIdAndUpdate(notification._id, {
      $set: {
        'emailDelivery.status': 'sent',
        'emailDelivery.providerMessageId': String(info.messageId),
        'emailDelivery.sentAt': new Date(),
        'emailDelivery.error': '',
      },
    });

    return {
      status: 'sent',
      delivered: true,
      messageId: String(info.messageId),
    };
  } catch (err) {
    const errorMessage = err?.message || 'SMTP delivery failed.';
    await Notification.findByIdAndUpdate(notification._id, {
      $set: {
        'emailDelivery.status': 'failed',
        'emailDelivery.error': errorMessage,
      },
    });
    return { status: 'failed', delivered: false, error: errorMessage };
  }
}

export async function sendPasswordResetEmail(user, resetToken) {
  const transporter = getActiveTransporter();
  if (!transporter || !user?.email) {
    return { status: 'skipped', delivered: false };
  }

  const env = getEnv();
  const resetUrl = `${env.appUrl}/login?resetToken=${encodeURIComponent(resetToken)}`;
  const html = renderEventifyEmailHtml({
    recipientName: user.name || 'Student',
    title: 'Eventify Password Reset Request',
    message: `Use this one-time password reset token within 15 minutes: ${resetToken}`,
    actionUrl: `/login?resetToken=${encodeURIComponent(resetToken)}`,
    actionLabel: 'Reset Password',
    isCritical: true,
  });

  try {
    const info = await transporter.sendMail({
      from: env.emailFrom,
      to: user.email,
      subject: '[Eventify] Password Reset Verification',
      text: `Hello ${user.name || 'User'},\n\nUse this token within 15 minutes to reset your password: ${resetToken}\n\nOpen: ${resetUrl}`,
      html,
    });
    return {
      status: info?.messageId ? 'sent' : 'failed',
      delivered: Boolean(info?.messageId),
    };
  } catch (err) {
    return { status: 'failed', delivered: false, error: err?.message || 'SMTP error' };
  }
}
