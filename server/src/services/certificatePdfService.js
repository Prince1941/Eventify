import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';
import { getEnv } from '../config/env.js';

/**
 * Render an A4 landscape Eventify certificate PDF buffer containing
 * branding, holder & event details, signatory block, and verification QR code.
 */
export async function generateCertificatePdfBuffer(certDoc, eventDoc) {
  const { appUrl } = getEnv();
  const baseUrl = appUrl.replace(/\/+$/, '');
  const verifyUrl = `${baseUrl}/verify-certificate/${encodeURIComponent(certDoc.certificateCode)}`;

  const qrBuffer = await QRCode.toBuffer(verifyUrl, {
    type: 'png',
    width: 180,
    margin: 1,
    color: {
      dark: '#1e1b4b',
      light: '#ffffff',
    },
  });

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      layout: 'landscape',
      margins: { top: 36, bottom: 36, left: 48, right: 48 },
      info: {
        Title: `${certDoc.title} — ${certDoc.recipientName}`,
        Author: 'Eventify Campus Event Management',
        Subject: `Certificate ${certDoc.certificateCode}`,
      },
    });

    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const pageWidth = doc.page.width; // 841.89 pt
    const pageHeight = doc.page.height; // 595.28 pt

    // Subtle background tint
    doc.rect(0, 0, pageWidth, pageHeight).fill('#fafbff');

    // Outer Indigo frame & inner violet accent border
    doc
      .lineWidth(3)
      .strokeColor('#4338ca')
      .rect(22, 22, pageWidth - 44, pageHeight - 44)
      .stroke();

    doc
      .lineWidth(1)
      .strokeColor('#c7d2fe')
      .rect(32, 32, pageWidth - 64, pageHeight - 64)
      .stroke();

    // Top accent bar
    doc.rect(32, 32, pageWidth - 64, 12).fill('#4f46e5');

    // Brand header
    doc
      .fillColor('#4338ca')
      .font('Helvetica-Bold')
      .fontSize(13)
      .text('EVENTIFY  •  CAMPUS EVENT MANAGEMENT', 0, 68, {
        align: 'center',
        width: pageWidth,
      });

    // Institution name
    doc
      .fillColor('#64748b')
      .font('Helvetica')
      .fontSize(10.5)
      .text(
        certDoc.institutionName || 'Eventify Institute of Technology',
        0,
        88,
        { align: 'center', width: pageWidth }
      );

    // Certificate main title
    doc
      .fillColor('#0f172a')
      .font('Helvetica-Bold')
      .fontSize(26)
      .text(certDoc.title || 'Certificate of Participation', 64, 122, {
        align: 'center',
        width: pageWidth - 128,
      });

    doc
      .fillColor('#475569')
      .font('Helvetica')
      .fontSize(12)
      .text('THIS CERTIFICATE IS PROUDLY PRESENTED TO', 0, 178, {
        align: 'center',
        width: pageWidth,
      });

    // Student full name
    doc
      .fillColor('#312e81')
      .font('Helvetica-Bold')
      .fontSize(32)
      .text(certDoc.recipientName, 64, 206, {
        align: 'center',
        width: pageWidth - 128,
      });

    // Divider line under recipient name
    doc
      .lineWidth(1.2)
      .strokeColor('#818cf8')
      .moveTo(pageWidth / 2 - 170, 250)
      .lineTo(pageWidth / 2 + 170, 250)
      .stroke();

    const eventTitle = eventDoc?.title || 'Campus Event';
    const eventDate = eventDoc?.date || '';
    const organizerName =
      certDoc.organizerName || eventDoc?.organizer || 'Eventify Organizing Committee';

    // Achievement statement
    const achievementText =
      certDoc.certificateCategory === 'volunteer'
        ? `for dedicated service as Volunteer (${certDoc.volunteerRole || 'Event Volunteer'}) at "${eventTitle}"`
        : `for active participation and verified attendance in "${eventTitle}"`;

    doc
      .fillColor('#334155')
      .font('Helvetica')
      .fontSize(13)
      .text(achievementText, 72, 270, {
        align: 'center',
        width: pageWidth - 144,
      });

    doc
      .fillColor('#475569')
      .font('Helvetica')
      .fontSize(11.5)
      .text(
        `Held on ${eventDate || 'Campus Schedule'}  •  Organized by ${organizerName}`,
        72,
        296,
        { align: 'center', width: pageWidth - 144 }
      );

    if (certDoc.teamName) {
      doc
        .fillColor('#4f46e5')
        .font('Helvetica-Bold')
        .fontSize(11)
        .text(`Team: ${certDoc.teamName}`, 72, 318, {
          align: 'center',
          width: pageWidth - 144,
        });
    }

    // Bottom footer columns: Left = Metadata, Center = Signatory, Right = Verification QR
    const footerY = 395;

    // Left: Certificate ID & Issue Date
    doc
      .fillColor('#64748b')
      .font('Helvetica-Bold')
      .fontSize(9)
      .text('CERTIFICATE ID', 64, footerY);
    doc
      .fillColor('#0f172a')
      .font('Helvetica-Bold')
      .fontSize(11)
      .text(certDoc.certificateCode, 64, footerY + 14);

    doc
      .fillColor('#64748b')
      .font('Helvetica-Bold')
      .fontSize(9)
      .text('ISSUE DATE', 64, footerY + 42);
    const issuedDateFormatted = new Date(
      certDoc.issuedAt || Date.now()
    ).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
    doc
      .fillColor('#0f172a')
      .font('Helvetica')
      .fontSize(11)
      .text(issuedDateFormatted, 64, footerY + 56);

    // Center: Authorized Signatory
    const sigX = pageWidth / 2 - 110;
    doc
      .fillColor('#312e81')
      .font('Helvetica-BoldOblique')
      .fontSize(14)
      .text(certDoc.signatoryName || 'Dr. Meera Nair', sigX, footerY + 10, {
        width: 220,
        align: 'center',
      });

    doc
      .lineWidth(1)
      .strokeColor('#94a3b8')
      .moveTo(sigX + 20, footerY + 34)
      .lineTo(sigX + 200, footerY + 34)
      .stroke();

    doc
      .fillColor('#0f172a')
      .font('Helvetica-Bold')
      .fontSize(10)
      .text('Authorized Signatory', sigX, footerY + 42, {
        width: 220,
        align: 'center',
      });
    doc
      .fillColor('#64748b')
      .font('Helvetica')
      .fontSize(9.5)
      .text(
        certDoc.signatoryTitle || 'Dean of Student Affairs & Events',
        sigX,
        footerY + 56,
        { width: 220, align: 'center' }
      );

    // Right: QR Code & Verify caption
    const qrX = pageWidth - 166;
    doc.image(qrBuffer, qrX, footerY - 12, { width: 92, height: 92 });
    doc
      .fillColor('#475569')
      .font('Helvetica-Bold')
      .fontSize(8)
      .text('SCAN TO VERIFY', qrX - 8, footerY + 84, {
        width: 108,
        align: 'center',
      });

    doc.end();
  });
}
