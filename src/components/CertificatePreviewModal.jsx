import {
  Award,
  Ban,
  Download,
  ExternalLink,
  Loader2,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { downloadCertificatePdfBlob } from '../services/eventService';
import QrCodeDisplay from './QrCodeDisplay';

export default function CertificatePreviewModal({ certificate, onClose }) {
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!certificate) return undefined;
    function handleEsc(e) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', handleEsc);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleEsc);
      document.body.style.overflow = '';
    };
  }, [certificate, onClose]);

  if (!certificate) return null;

  const isRevoked = certificate.status === 'revoked';
  const eventDoc =
    certificate.eventId && typeof certificate.eventId === 'object'
      ? certificate.eventId
      : certificate.event || null;

  const verifyPath = `/verify-certificate/${encodeURIComponent(certificate.certificateCode)}`;
  const verifyUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${verifyPath}`
      : verifyPath;

  async function handleDownloadPdf() {
    if (downloading || isRevoked) return;
    setError('');
    setDownloading(true);
    try {
      await downloadCertificatePdfBlob(
        certificate.id || certificate._id || certificate.certificateCode,
        certificate.certificateCode
      );
    } catch (err) {
      setError(err.message || 'Unable to download PDF.');
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 backdrop-blur-xs sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="certificate-preview-title"
    >
      <div className="animate-modal-enter flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <Award className="h-5 w-5 text-indigo-600" />
            <div>
              <h2
                id="certificate-preview-title"
                className="text-sm font-bold text-slate-900 sm:text-base"
              >
                Certificate Preview
              </h2>
              <p className="font-mono text-xs text-slate-500">
                {certificate.certificateCode}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              to={verifyPath}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Verify Link
            </Link>
            <button
              type="button"
              disabled={isRevoked || downloading}
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-2xs transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {downloading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              {downloading ? 'Generating PDF...' : 'Download A4 PDF'}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close preview"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto bg-slate-100 p-4 sm:p-8">
          {error && (
            <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
              {error}
            </div>
          )}

          {isRevoked && (
            <div className="mb-4 flex items-center gap-2 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-xs font-semibold text-red-800">
              <Ban className="h-4 w-4 shrink-0" />
              This certificate was revoked
              {certificate.revokedReason
                ? `: ${certificate.revokedReason}`
                : '.'}{' '}
              PDF downloads are disabled.
            </div>
          )}

          {/* Landscape A4 Certificate Canvas Preview */}
          <div className="relative mx-auto max-w-3xl overflow-hidden rounded-xl border-4 border-indigo-700 bg-[#fafbff] p-3 shadow-lg">
            <div className="border border-indigo-200 bg-white">
              <div className="h-2.5 w-full bg-gradient-to-r from-indigo-600 via-violet-600 to-indigo-700" />

              <div className="px-6 py-7 text-center sm:px-10 sm:py-9">
                <p className="text-[11px] font-bold tracking-[0.2em] text-indigo-700 uppercase">
                  Eventify • Campus Event Management
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {certificate.institutionName ||
                    'Eventify Institute of Technology'}
                </p>

                <h3 className="mt-5 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                  {certificate.title}
                </h3>

                <p className="mt-5 text-xs font-medium tracking-widest text-slate-500 uppercase">
                  This certificate is proudly presented to
                </p>

                <p className="mt-2.5 text-2xl font-bold text-indigo-950 sm:text-4xl">
                  {certificate.recipientName}
                </p>
                <div className="mx-auto mt-2.5 h-0.5 w-56 bg-gradient-to-r from-transparent via-indigo-400 to-transparent" />

                <p className="mx-auto mt-5 max-w-xl text-sm leading-relaxed text-slate-700">
                  {certificate.certificateCategory === 'volunteer' ? (
                    <>
                      for dedicated service as{' '}
                      <strong className="text-indigo-700">
                        Volunteer ({certificate.volunteerRole || 'Event Volunteer'})
                      </strong>{' '}
                      at{' '}
                    </>
                  ) : (
                    'for active participation and verified attendance in '
                  )}
                  <strong className="text-slate-900">
                    &ldquo;{eventDoc?.title || 'Campus Event'}&rdquo;
                  </strong>
                  .
                </p>
                <p className="mt-1.5 text-xs text-slate-500">
                  Held on {eventDoc?.date || 'Campus Schedule'} • Organized by{' '}
                  {certificate.organizerName ||
                    eventDoc?.organizer ||
                    'Eventify Organizing Committee'}
                </p>
                {certificate.teamName && (
                  <p className="mt-1.5 text-xs font-bold text-indigo-700">
                    Team: {certificate.teamName}
                  </p>
                )}

                {/* Footer: ID/Date, Signatory, QR Verification */}
                <div className="mt-9 grid grid-cols-1 items-end gap-6 border-t border-slate-100 pt-6 sm:grid-cols-3">
                  <div className="text-left text-xs">
                    <p className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                      Certificate ID
                    </p>
                    <p className="mt-0.5 font-mono font-bold text-slate-900">
                      {certificate.certificateCode}
                    </p>
                    <p className="mt-3 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                      Issue Date
                    </p>
                    <p className="mt-0.5 font-medium text-slate-800">
                      {certificate.issuedAt
                        ? new Date(certificate.issuedAt).toLocaleDateString(
                            undefined,
                            { dateStyle: 'long' }
                          )
                        : '—'}
                    </p>
                  </div>

                  <div className="text-center">
                    <p className="font-serif text-lg font-bold italic text-indigo-950">
                      {certificate.signatoryName || 'Dr. Meera Nair'}
                    </p>
                    <div className="mx-auto my-1.5 h-px w-40 bg-slate-300" />
                    <p className="text-xs font-bold text-slate-900">
                      Authorized Signatory
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {certificate.signatoryTitle ||
                        'Dean of Student Affairs & Events'}
                    </p>
                  </div>

                  <div className="flex flex-col items-center sm:items-end">
                    <QrCodeDisplay
                      value={verifyUrl}
                      size={96}
                      alt={`Verify ${certificate.certificateCode}`}
                    />
                    <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                      <ShieldCheck className="h-3 w-3 text-indigo-600" />
                      Scan to Verify
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
