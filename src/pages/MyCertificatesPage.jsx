import {
  Award,
  Ban,
  Calendar,
  Compass,
  Download,
  ExternalLink,
  Eye,
  Loader2,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import CertificatePreviewModal from '../components/CertificatePreviewModal';
import Toast from '../components/Toast';
import {
  downloadCertificatePdfBlob,
  getMyCertificates,
} from '../services/eventService';

export default function MyCertificatesPage() {
  const [certificates, setCertificates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [previewTarget, setPreviewTarget] = useState(null);
  const [downloadingId, setDownloadingId] = useState('');
  const [toast, setToast] = useState(null);

  const loadCertificates = useCallback(async () => {
    try {
      setLoadError('');
      const list = await getMyCertificates();
      setCertificates(Array.isArray(list) ? list : []);
    } catch (err) {
      setLoadError(err.message || 'Unable to load your certificates.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(loadCertificates, 0);
    return () => clearTimeout(id);
  }, [loadCertificates]);

  // Group certificates by Event
  const groupedByEvent = useMemo(() => {
    const map = new Map();
    for (const cert of certificates) {
      const eventObj =
        cert.eventId && typeof cert.eventId === 'object' ? cert.eventId : null;
      const key = eventObj?._id || eventObj?.id || String(cert.eventId);

      if (!map.has(key)) {
        map.set(key, {
          eventKey: key,
          eventTitle: eventObj?.title || 'Campus Event',
          eventDate: eventObj?.date || '',
          eventVenue: eventObj?.venue || '',
          organizer: cert.organizerName || eventObj?.organizer || '',
          items: [],
        });
      }
      map.get(key).items.push(cert);
    }
    return Array.from(map.values());
  }, [certificates]);

  async function handleDownloadPdf(cert) {
    const certKey = cert.id || cert._id;
    if (downloadingId || cert.status === 'revoked') return;
    setDownloadingId(certKey);
    try {
      await downloadCertificatePdfBlob(certKey, cert.certificateCode);
      setToast({
        type: 'success',
        title: 'PDF Downloaded',
        message: `Downloaded official certificate ${cert.certificateCode}.pdf`,
      });
    } catch (err) {
      setToast({
        type: 'error',
        title: 'Download Failed',
        message: err.message || 'Unable to download PDF.',
      });
    } finally {
      setDownloadingId('');
    }
  }

  const activeCount = certificates.filter((c) => c.status !== 'revoked').length;

  return (
    <div className="animate-page-enter space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 ring-1 ring-indigo-100">
            <Award className="h-3.5 w-3.5" />
            Verified Credentials
          </div>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900">
            My Certificates
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {activeCount} verified certificate(s) across {groupedByEvent.length}{' '}
            event(s). Certificates are awarded after approved registration and verified attendance.
          </p>
        </div>

        <Link
          to="/student/registrations"
          className="inline-flex items-center gap-2 self-start rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          <Compass className="h-4 w-4" />
          My Registrations
        </Link>
      </div>

      {loadError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {loadError}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-14 text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-indigo-600" />
          Loading your certificates...
        </div>
      ) : groupedByEvent.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <Award className="mx-auto mb-3 h-10 w-10 text-slate-300" />
          <h2 className="text-base font-semibold text-slate-800">
            No Certificates Issued Yet
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
            Certificates become available after you have an approved registration, verified event attendance, and issuance by an administrator.
          </p>
          <Link
            to="/events"
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Explore Events
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {groupedByEvent.map((group) => (
            <section
              key={group.eventKey}
              className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/80 px-5 py-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    {group.eventTitle}
                  </h2>
                  <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                    {group.eventDate && (
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5 text-indigo-500" />
                        {group.eventDate}
                      </span>
                    )}
                    {group.eventVenue && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-indigo-500" />
                        {group.eventVenue}
                      </span>
                    )}
                    {group.organizer && <span>By {group.organizer}</span>}
                  </div>
                </div>
                <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
                  {group.items.length} certificate(s)
                </span>
              </div>

              <div className="divide-y divide-slate-100">
                {group.items.map((cert) => {
                  const isRevoked = cert.status === 'revoked';
                  const certKey = cert.id || cert._id;

                  return (
                    <div
                      key={certKey}
                      className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"
                    >
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <code className="rounded bg-indigo-50 px-2.5 py-0.5 font-mono text-xs font-bold text-indigo-700 ring-1 ring-indigo-200">
                            {cert.certificateCode}
                          </code>
                          {isRevoked ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 text-[11px] font-semibold text-red-700 ring-1 ring-red-200">
                              <Ban className="h-3 w-3" />
                              Revoked
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                              <ShieldCheck className="h-3 w-3" />
                              Verified
                            </span>
                          )}
                          {cert.teamName && (
                            <span className="rounded-full bg-violet-50 px-2.5 py-0.5 text-[11px] font-semibold text-violet-700">
                              Team: {cert.teamName}
                            </span>
                          )}
                          {cert.certificateCategory === 'volunteer' && (
                            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                              Volunteer
                              {cert.volunteerRole ? `: ${cert.volunteerRole}` : ''}
                            </span>
                          )}
                        </div>

                        <p className="text-sm font-bold text-slate-900">
                          {cert.title}
                        </p>
                        <p className="text-xs text-slate-600">
                          Recipient: <strong>{cert.recipientName}</strong> •
                          Issued{' '}
                          {cert.issuedAt
                            ? new Date(cert.issuedAt).toLocaleDateString(
                                undefined,
                                { dateStyle: 'medium' }
                              )
                            : '—'}
                        </p>
                        {isRevoked && cert.revokedReason && (
                          <p className="text-xs font-medium text-red-600">
                            Revocation reason: {cert.revokedReason}
                          </p>
                        )}
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        <Link
                          to={`/verify-certificate/${encodeURIComponent(cert.certificateCode)}`}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          Verify
                        </Link>
                        <button
                          type="button"
                          onClick={() => setPreviewTarget(cert)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Preview
                        </button>
                        <button
                          type="button"
                          disabled={isRevoked || downloadingId === certKey}
                          onClick={() => handleDownloadPdf(cert)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-2xs transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {downloadingId === certKey ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Download className="h-3.5 w-3.5" />
                          )}
                          Download PDF
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      <CertificatePreviewModal
        certificate={previewTarget}
        onClose={() => setPreviewTarget(null)}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
